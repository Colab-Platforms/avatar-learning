import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { dateFromDocumentName, investorDocumentYear } from "./investorFinancialYear.js";

const year = (name: string, createdAt = "2024-05-10T00:00:00.000Z") => investorDocumentYear({ name, createdAt });

describe("investor documents: Indian financial-year folder", () => {
  it("matches the agreed examples", () => {
    const cases: Array<[string, string]> = [
      ["BM_Outcome-UFR-31.03.2020", "2020"],
      ["BM_Outcome-UFR-01.04.2020", "2021"],
      ["BM_Outcome-UFR-29.06.2020", "2021"],
      ["BM_Outcome-UFR-30.09.2026", "2027"],
      ["BM_Outcome-UFR-31.03.2027", "2027"],
      ["BM_Outcome-UFR-01.04.2027", "2028"],
    ];
    for (const [name, expected] of cases) assert.equal(year(name), expected, name);
  });
  it("before 1 April stays in the same year; 1 April and later move to the next", () => {
    assert.equal(year("BM_Outcome-15.01.2025"), "2025");
    assert.equal(year("BM_Outcome-28.02.2025"), "2025");
    assert.equal(year("BM_Outcome-01.04.2025"), "2026");
    assert.equal(year("BM_Outcome-02.04.2025"), "2026");
  });
  it("December belongs to the financial year ending next March", () => {
    assert.equal(year("BM_Outcome-31.12.2025"), "2026");
    assert.equal(year("BM_Outcome-01.01.2026"), "2026");
  });
  it("accepts the separators used in real names and takes the last date", () => {
    assert.equal(year("35th AGM Notice_05.09.2026"), "2027");
    assert.equal(year("BM_Outcome_UFR_30.09.2018"), "2019");
    assert.equal(year("BM-30-09-2018"), "2019");
    assert.equal(year("Notice 01.02.2025 revised 10.04.2025"), "2026");
  });
  it("reads dates written with a month name, as in the existing documents", () => {
    assert.equal(year("Half Yearly Financials - 30-Sep-2025"), "2026");
    assert.equal(year("Half Yearly Financials - 31-Mar-2026"), "2026");
    assert.equal(year("Shareholding Pattern - 31/Dec/2024"), "2025");
    assert.equal(year("Investor Grievance Report - 30/June/2025"), "2026");
    assert.equal(year("Investor Grievance Report - 31/March/2026"), "2026");
    assert.equal(year("Report - 01-Apr-2026"), "2027");
    assert.equal(year("Report - 30-Sept-2025"), "2026");
  });
  it("a month and year without a day is not a full date (previous behaviour kept)", () => {
    assert.equal(dateFromDocumentName("Certificate Under Regulation 7(3) - Mar-2024"), null);
    assert.equal(dateFromDocumentName("2026_Apr_337989_9484_ASLIND_Acknowledgment"), null);
    assert.equal(year("Certificate Under Regulation 7(3) - Mar-2024"), "2024");
  });
  it("leap days are valid only in leap years", () => {
    assert.deepEqual(dateFromDocumentName("X-29.02.2024"), { day: 29, month: 2, year: 2024 });
    assert.equal(dateFromDocumentName("X-29.02.2025"), null);
  });
  it("invalid dates are never turned into a financial year (previous behaviour is kept)", () => {
    for (const bad of ["Shareholding Pattern - 31/Sep/2018", "X-30-Foo-2026", "X-31.02.2026", "X-00.05.2026", "X-15.13.2026", "X-31.04.2026", "X-30.09.26", "X-30.09-2026", "X-130.09.2026"]) {
      assert.equal(dateFromDocumentName(bad), null, bad);
    }
    assert.equal(year("BM_Outcome-31.02.2026"), "2026", "falls back to the year in the name, unchanged");
  });
  it("names without a date keep the previous behaviour", () => {
    assert.equal(year("FY 2026"), "2026");
    assert.equal(year("Annual Report 2023-2024"), "2024");
    assert.equal(year("Policy on Related Parties", "2023-11-02T00:00:00.000Z"), "2023");
  });
  it("is a pure function of the name, so re-grouping existing documents is repeatable", () => {
    const docs = ["BM_Outcome-UFR-30.09.2026", "FY 2026", "BM_Outcome-AFR-31.03.2026"].map((name) => ({ name, createdAt: "2026-10-01T00:00:00.000Z" }));
    const first = docs.map(investorDocumentYear);
    assert.deepEqual(docs.map(investorDocumentYear), first);
    assert.deepEqual(first, ["2027", "2026", "2026"]);
  });
});
