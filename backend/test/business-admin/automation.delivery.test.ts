import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { WhatsappApiError, type TemplateDefinition } from "../../src/modules/whatsapp/whatsapp.client.js";
import { PrismaWhatsappStore } from "../../src/modules/whatsapp/whatsapp.store.js";
import { WhatsappWebhookService } from "../../src/modules/whatsapp/whatsapp.service.js";
import { PrismaInboxStore } from "../../src/modules/business-admin/inbox.store.js";
import { InboxService } from "../../src/modules/business-admin/inbox.service.js";
import { TemplatesService } from "../../src/modules/business-admin/templates.service.js";
import { AutomationService } from "../../src/modules/business-admin/automation.service.js";
import { MemoryAutomationStore, PrismaAutomationStore, type AutomationDb } from "../../src/modules/business-admin/automation.store.js";
import { FakeInboxDb, FakeSender, readyConfig } from "./fakes.js";
import { PHONE_NUMBER_ID, failedStatusPayload, statusPayload } from "../whatsapp/helpers.js";

// Everything is in memory: a fake sender (no network, no real number). Webhook payloads go through the real parser,
// webhook service and message state machine, over the same message rows the automation engine reads.

const template: TemplateDefinition = {
  id: "1", name: "demo_confirmed", language: "en", status: "APPROVED", category: "UTILITY", parameterFormat: "POSITIONAL",
  components: [{ type: "BODY", text: "Hi {{1}}, your demo is confirmed for {{2}} at {{3}}. See you." }],
};

async function world(mapping?: Record<string, unknown>) {
  const db = new FakeInboxDb();
  const inboxStore = new PrismaInboxStore(db, { BUSINESS_ADMIN_EMAILS: "" });
  const sender = new FakeSender();
  const templates = new TemplatesService({ fetchTemplates: async () => [template], ttlMs: 0 });
  const inbox = new InboxService({ store: inboxStore, sender, getConfig: () => readyConfig(), templates, consent: { check: async () => "granted" } });
  const store = new MemoryAutomationStore();
  let clock = new Date();
  const svc = new AutomationService({ store, templates, inbox, inboxStore, isEnabled: () => true, now: () => clock });
  const webhook = new WhatsappWebhookService(new PrismaWhatsappStore(db as never));
  const rule = await svc.createRule(
    {
      name: "Demo", triggerEvent: "demo.requested", templateName: template.name, templateLanguage: "en",
      variableMapping: mapping ?? { "1": { source: "field", key: "name" }, "2": { source: "static", value: "Monday" }, "3": { source: "static", value: "4 PM" } },
    },
    "u1",
  );
  await svc.setActive(rule.id, true, "u1");
  const queue = (eventId = "req-1") => svc.trigger({ event: "demo.requested", eventId, phone: "919876543210", fields: { name: "Asha", email: "asha@example.com", company: "", tools: "CRM" } });
  const deliver = (payload: unknown) => webhook.handlePayload(payload, PHONE_NUMBER_ID);
  return { db, inboxStore, sender, store, svc, queue, deliver, exec: () => store.execs[0], advance: (ms: number) => (clock = new Date(clock.getTime() + ms)) };
}

async function sentWorld() {
  const w = await world();
  await w.queue();
  await w.svc.processDue();
  return w;
}

describe("automation: the WhatsApp message id is saved with the send", () => {
  it("persists Meta's id as soon as the send is accepted, keeping the internal messageId, with no webhook needed", async () => {
    const w = await sentWorld();
    const msg = w.db.messages[0];
    assert.equal(w.exec().status, "SENT");
    assert.equal(w.exec().waMessageId, "wamid.TPL1");
    assert.equal(w.exec().messageId, msg.id);
    assert.notEqual(w.exec().messageId, w.exec().waMessageId);
    assert.equal(msg.deliveredAt, null, "acceptance is not delivery");
    const [item] = (await w.svc.executions({ page: 1, pageSize: 10 })).items;
    assert.deepEqual([item.status, item.waMessageId], ["SENT", "wamid.TPL1"]);
  });

  it("accepted by WhatsApp but the id cannot be recorded: not SENT, never resent", async () => {
    const w = await world();
    await w.queue();
    w.db.failOn = { table: "msg", op: "update", error: new Error("database outage") };
    await w.svc.processDue();
    w.db.failOn = null;
    assert.equal(w.exec().status, "FAILED");
    assert.equal(w.exec().waMessageId, null);
    assert.equal(w.exec().messageId, w.db.messages[0].id);
    assert.ok(w.exec().history.some((h) => h.event === "unconfirmed"));
    w.advance(60 * 60_000);
    await w.svc.processDue();
    await assert.rejects(() => w.svc.requeue(w.exec().id), /may already have been delivered/);
    assert.equal(w.sender.templateCalls.length, 1);
  });

  it("a repeated request whose earlier send is still 'sending' is not reported as SENT", async () => {
    const w = await world();
    await w.queue();
    await w.inboxStore.createPendingOutbound({ contactWaId: "919876543210", text: "x", clientRequestId: `auto:${w.exec().id}:1`, userId: "automation" });
    await w.svc.processDue();
    assert.deepEqual([w.exec().status, w.exec().waMessageId], ["FAILED", null]);
    assert.equal(w.sender.templateCalls.length, 0);
  });

  it("a retried send saves only the successful attempt's id", async () => {
    const w = await world();
    let n = 0;
    w.sender.sendTemplate = async () => {
      if (++n === 1) throw new WhatsappApiError("rate", 429, 130429);
      return { waMessageId: "wamid.SECOND" };
    };
    await w.queue();
    await w.svc.processDue();
    assert.deepEqual([w.exec().status, w.exec().waMessageId], ["QUEUED", null]);
    w.advance(61_000);
    await w.svc.processDue();
    assert.deepEqual([w.exec().status, w.exec().attempts, w.exec().waMessageId], ["SENT", 2, "wamid.SECOND"]);
  });

  it("a failed send does not overwrite an id the execution already has", async () => {
    const w = await sentWorld();
    await w.deliver(failedStatusPayload("wamid.TPL1"));
    await w.svc.syncDelivery();
    assert.equal(w.exec().status, "FAILED");
    await w.svc.requeue(w.exec().id);
    w.sender.sendTemplate = async () => { throw new WhatsappApiError("bad", 400, 131026); };
    await w.svc.processDue();
    assert.deepEqual([w.exec().status, w.exec().waMessageId], ["FAILED", "wamid.TPL1"]);
  });
});

describe("automation: webhook receipts update the matching execution", () => {
  it("sent, delivered and read progress in order; duplicate deliveries change nothing", async () => {
    const w = await sentWorld();
    await w.deliver(statusPayload("wamid.TPL1", "sent"));
    assert.deepEqual(await w.svc.syncDelivery(), { updated: 0 });
    assert.equal(w.exec().status, "SENT");
    for (const [status, expected] of [["delivered", "DELIVERED"], ["read", "READ"]] as const) {
      assert.equal((await w.deliver(statusPayload("wamid.TPL1", status))).statuses.applied, 1);
      assert.deepEqual(await w.svc.syncDelivery(), { updated: 1 });
      assert.equal((await w.deliver(statusPayload("wamid.TPL1", status))).statuses.duplicate, 1);
      assert.deepEqual(await w.svc.syncDelivery(), { updated: 0 });
      assert.equal(w.exec().status, expected);
    }
    assert.deepEqual(w.exec().history.map((h) => h.event), ["queued", "sent", "delivered", "read"]);
    assert.equal(w.exec().waMessageId, "wamid.TPL1");
  });

  it("late or out-of-order receipts never move an execution backwards", async () => {
    const w = await sentWorld();
    await w.deliver(statusPayload("wamid.TPL1", "read"));
    await w.svc.syncDelivery();
    await w.deliver(statusPayload("wamid.TPL1", "delivered"));
    await w.deliver(statusPayload("wamid.TPL1", "sent"));
    await w.deliver(failedStatusPayload("wamid.TPL1"));
    await w.svc.syncDelivery();
    assert.equal(w.exec().status, "READ");
  });

  it("a receipt for another message id leaves the execution alone", async () => {
    const w = await sentWorld();
    await w.deliver(statusPayload("wamid.SOMEONE_ELSE", "read"));
    await w.svc.syncDelivery();
    assert.equal(w.exec().status, "SENT");
    // Even if the linked row were wrong, the persisted id decides.
    Object.assign(w.db.messages[0], { waMessageId: "wamid.OTHER", status: "READ" });
    await w.svc.syncDelivery();
    assert.deepEqual([w.exec().status, w.exec().waMessageId], ["SENT", "wamid.TPL1"]);
  });

  it("an execution saved before this fix (no id) still syncs and picks up the id", async () => {
    const w = await sentWorld();
    w.exec().waMessageId = null;
    await w.deliver(statusPayload("wamid.TPL1", "delivered"));
    await w.svc.syncDelivery();
    assert.deepEqual([w.exec().status, w.exec().waMessageId], ["DELIVERED", "wamid.TPL1"]);
  });

  it("two overlapping syncs apply a receipt once", async () => {
    const w = await sentWorld();
    await w.deliver(statusPayload("wamid.TPL1", "delivered"));
    const [a, b] = await Promise.all([w.svc.syncDelivery(), w.svc.syncDelivery()]);
    assert.equal(a.updated + b.updated, 1);
    assert.equal(w.exec().history.filter((h) => h.event === "delivered").length, 1);
  });

  it("a slow sync holding an old 'delivered' snapshot cannot overwrite READ", async () => {
    const w = await sentWorld();
    await w.deliver(statusPayload("wamid.TPL1", "delivered"));
    const real = w.inboxStore.getMessage.bind(w.inboxStore);
    w.inboxStore.getMessage = async (id: string) => {
      const snapshot = await real(id); // says DELIVERED
      w.exec().status = "READ"; // another run gets there first
      return snapshot;
    };
    assert.deepEqual(await w.svc.syncDelivery(), { updated: 0 });
    assert.equal(w.exec().status, "READ");
  });

  it("the database store updates only while the status is unchanged", async () => {
    const calls: any[] = [];
    let count = 1;
    const prisma = new PrismaAutomationStore({ automationExecution: { updateMany: async (a: any) => (calls.push(a), { count }) } } as unknown as AutomationDb);
    assert.equal(await prisma.transition("e1", "SENT", { status: "DELIVERED", history: [] }), true);
    assert.deepEqual(calls[0], { where: { id: "e1", status: "SENT" }, data: { status: "DELIVERED", history: [] } });
    count = 0;
    assert.equal(await prisma.transition("e1", "SENT", { status: "DELIVERED" }), false);
  });
});

describe("automation: demo.requested variables", () => {
  it("the demo request supplies no demo date, so {{2}} mapped to it without a fallback is skipped and nothing is sent", async () => {
    // The fields queued above are exactly what POST /api/adoption/demo-requests supplies.
    const w = await world({ "1": { source: "field", key: "name" }, "2": { source: "field", key: "demo_date" }, "3": { source: "field", key: "demo_time" } });
    await w.queue();
    await w.svc.processDue();
    assert.deepEqual([w.exec().status, w.exec().skipReason], ["SKIPPED", "MISSING_VARIABLE"]);
    assert.equal(w.exec().history[0].detail, "No value for {{2}} and no fallback.");
    assert.equal(w.sender.templateCalls.length, 0);
  });
});
