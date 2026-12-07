import assert from "node:assert/strict";
import { test } from "node:test";
import { listBookedDemoLeads } from "../../src/modules/business-admin/booked-demo-leads.controller.js";

for (const [requestedPage, total, currentPage, skip] of [
  ["2", 120, 2, 50],
  ["99", 55, 2, 50],
  ["99", 0, 1, 0],
] as const) {
  test(`booked demo page ${requestedPage} with ${total} requests`, async () => {
    const rows = total ? [{ id: "demo" }] : [];
    const db = {
      adoptionDemoRequest: {
        count: async () => total,
        findMany: async (options: { skip: number; take: number; orderBy: unknown }) => {
          assert.equal(options.skip, skip);
          assert.equal(options.take, 50);
          assert.deepEqual(options.orderBy, [{ createdAt: "desc" }, { id: "desc" }]);
          return rows;
        },
      },
    } as unknown as Parameters<typeof listBookedDemoLeads>[0];
    let body: unknown;
    const res = { status: () => ({ json: (value: unknown) => { body = value; } }) };
    const handler = listBookedDemoLeads(db);
    await handler({ query: { page: requestedPage } } as Parameters<typeof handler>[0], res as unknown as Parameters<typeof handler>[1], (error) => { throw error; });
    assert.deepEqual(body, {
      status: true,
      message: "OK",
      data: {
        currentPage, pageSize: 50, totalRecords: total, totalPages: Math.ceil(total / 50),
        hasNextPage: currentPage < Math.ceil(total / 50), hasPreviousPage: currentPage > 1, data: rows,
      },
    });
  });
}
