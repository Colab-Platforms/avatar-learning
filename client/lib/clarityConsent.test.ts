import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ADOPTION_META_PIXEL_ID, adoptionPixelApplies, metaPixelFor } from "./clarityConsent.js";
import { CLARITY_CONSENT_V2_GRANTED, CONSENT_KEY, GTM_ID, META_PIXEL_ID, clarityProjectId, shouldLoadTrackers, isPrivatePath, readConsent, shouldLoadClarity, shouldShowBanner, writeConsent } from "./clarityConsent.js";

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("isPrivatePath", () => {
  it("treats public marketing pages as public", () => {
    for (const p of ["/", "/direct2hire", "/courses", "/privacy-policy", "/webinars/abc"]) assert.equal(isPrivatePath(p), false, p);
  });
  it("blocks admin, auth, payment and account areas (and their children)", () => {
    for (const p of ["/admin", "/admin/users", "/admin-adaption", "/admin-adaption/inbox", "/dev-adaption-login", "/login", "/register", "/reset-password/tok", "/dashboard/c1/counselling", "/profile", "/partner-dashboard", "/checkout/x", "/payment", "/enroll/1", "/onboarded", "/complete-profile"]) {
      assert.equal(isPrivatePath(p), true, p);
    }
  });
  it("matches on a segment boundary and ignores case", () => {
    assert.equal(isPrivatePath("/administer"), false);
    assert.equal(isPrivatePath("/ADMIN-ADAPTION/inbox"), true);
  });
  it("fails closed when the path is unknown", () => {
    assert.equal(isPrivatePath(null), true);
    assert.equal(isPrivatePath(undefined), true);
  });
});

describe("shouldLoadClarity / shouldShowBanner", () => {
  const id = "abcdef1234";
  it("loads only with consent on a public page with a project id", () => {
    assert.equal(shouldLoadClarity({ pathname: "/", consent: "granted", projectId: id }), true);
    assert.equal(shouldLoadClarity({ pathname: "/", consent: null, projectId: id }), false);
    assert.equal(shouldLoadClarity({ pathname: "/", consent: "denied", projectId: id }), false);
    assert.equal(shouldLoadClarity({ pathname: "/", consent: "granted", projectId: null }), false);
    assert.equal(shouldLoadClarity({ pathname: "/admin-adaption", consent: "granted", projectId: id }), false);
    assert.equal(shouldLoadClarity({ pathname: "/checkout", consent: "granted", projectId: id }), false);
  });
  it("asks only while undecided, on public pages, when configured", () => {
    assert.equal(shouldShowBanner({ pathname: "/", consent: null }), true);
    assert.equal(shouldShowBanner({ pathname: "/", consent: "denied" }), false);
    assert.equal(shouldShowBanner({ pathname: "/", consent: "granted" }), false);
    assert.equal(shouldShowBanner({ pathname: "/login", consent: null }), false);
    assert.equal(shouldShowBanner({ pathname: "/admin-adaption", consent: null }), false);
  });
  it("Tag Manager and the Pixel follow the same rule: only after acceptance, never on private paths, no Clarity project id needed", () => {
    assert.equal(shouldLoadTrackers({ pathname: "/", consent: "granted" }), true);
    assert.equal(shouldLoadTrackers({ pathname: "/partners", consent: "granted" }), true);
    assert.equal(shouldLoadTrackers({ pathname: "/", consent: null }), false);
    assert.equal(shouldLoadTrackers({ pathname: "/", consent: "denied" }), false);
    for (const p of ["/admin", "/admin-adaption/inbox", "/login", "/checkout", "/dashboard/x", "/profile"]) assert.equal(shouldLoadTrackers({ pathname: p, consent: "granted" }), false, p);
    assert.equal(shouldLoadTrackers({ pathname: null, consent: "granted" }), false);
  });
  it("sends Clarity's documented consentv2 call with both storages granted", () => {
    assert.deepEqual(CLARITY_CONSENT_V2_GRANTED, ["consentv2", { ad_Storage: "granted", analytics_Storage: "granted" }]);
    assert.match(GTM_ID, /^GTM-[A-Z0-9]+$/);
    assert.match(META_PIXEL_ID, /^[0-9]{10,20}$/);
  });
});

describe("consent storage", () => {
  it("round-trips and ignores junk values", () => {
    const s = mem();
    assert.equal(readConsent(s), null);
    writeConsent(s, "granted");
    assert.equal(readConsent(s), "granted");
    s.setItem(CONSENT_KEY, "yes please");
    assert.equal(readConsent(s), null);
  });
  it("survives blocked storage", () => {
    const blocked = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
    assert.equal(readConsent(blocked), null);
    assert.doesNotThrow(() => writeConsent(blocked, "granted"));
    assert.equal(readConsent(null), null);
  });
});

describe("clarityProjectId", () => {
  it("defaults to the existing project and rejects values that are unsafe in a script URL", () => {
    assert.equal(clarityProjectId(undefined), "xsy8mmymts");
    assert.equal(clarityProjectId("  abc123def4 "), "abc123def4");
    assert.equal(clarityProjectId("x/../evil"), null);
    assert.equal(clarityProjectId("a b"), null);
    assert.equal(clarityProjectId(""), null);
  });
});

describe("AI Adoption Meta Pixel", () => {
  it("uses the AI Adoption pixel ID", () => {
    assert.equal(ADOPTION_META_PIXEL_ID, "1133469496146606");
  });
  it("one pixel per page: the new pixel on AI Adoption pages, the old (Learning) pixel only on Learning pages", () => {
    for (const p of ["/", "/about", "/services", "/blogs/x", "/faq", "/book-demo", "/thank-you"])
      assert.equal(metaPixelFor({ pathname: p, lastSite: "learning" }), "1133469496146606", p);
    for (const p of ["/learning", "/courses", "/direct2hire", "/partners", "/blog/x"])
      assert.equal(metaPixelFor({ pathname: p, lastSite: "adoption" }), META_PIXEL_ID, p);
    assert.equal(metaPixelFor({ pathname: "/investors", lastSite: "adoption" }), "1133469496146606");
    assert.equal(metaPixelFor({ pathname: "/investors", lastSite: "learning" }), META_PIXEL_ID);
  });
  it("applies on AI Adoption pages only", () => {
    for (const p of ["/", "/about", "/services", "/blogs", "/blogs/some-post", "/faq", "/book-demo", "/thank-you", "/adoption/privacy-policy"])
      assert.equal(adoptionPixelApplies({ pathname: p, lastSite: null }), true, p);
    for (const p of ["/learning", "/learning/about", "/courses", "/direct2hire", "/partners", "/blog", "/quiz", "/webinar"])
      assert.equal(adoptionPixelApplies({ pathname: p, lastSite: "adoption" }), false, p);
  });
  it("shared pages follow the site the visitor came from", () => {
    for (const p of ["/investors", "/investors/board-of-directors", "/privacy-policy", "/terms-and-conditions"]) {
      assert.equal(adoptionPixelApplies({ pathname: p, lastSite: "adoption" }), true, p);
      assert.equal(adoptionPixelApplies({ pathname: p, lastSite: "learning" }), false, p);
      assert.equal(adoptionPixelApplies({ pathname: p, lastSite: null }), false, p);
    }
  });
  it("AI Adoption sign-in and account pages are private (no trackers, no banner)", () => {
    for (const p of ["/adoption/login", "/adoption/signup", "/adoption/forgot-password", "/adoption/account"]) {
      assert.equal(isPrivatePath(p), true, p);
      assert.equal(shouldLoadTrackers({ pathname: p, consent: "granted" }), false, p);
    }
    assert.equal(isPrivatePath("/adoption/privacy-policy"), false);
  });
});
