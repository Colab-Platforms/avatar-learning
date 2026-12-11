/**
 * Which "Financial Year" folder an investor document is shown under. Nothing is stored: the folder is derived from the
 * document name every time the list is rendered, so changing this function re-files existing documents too.
 *
 * Indian financial year (1 April – 31 March), named after the year it ENDS in:
 *   01.01.2026 – 31.03.2026 -> 2026,   01.04.2026 – 31.12.2026 -> 2027.
 *
 * The date is the LAST full date in the name, written as DD.MM.YYYY ("BM_Outcome-UFR-30.09.2026") or DD-Mon-YYYY
 * ("Half Yearly Financials - 30-Sep-2025", "31/March/2026"), with "." "-" "/" or "_" between the parts.
 * A name without a real calendar date (none, only a month and year like "Mar-2023", or an impossible one like
 * "31/Sep/2018") keeps the previous behaviour unchanged: the last 20xx year in the name, else the upload's calendar year.
 */

const NUMERIC_DATE = /(?<!\d)(\d{2})([./_-])(\d{2})\2(\d{4})(?!\d)/g;
const NAMED_DATE = /(?<!\d)(\d{1,2})([./_-])([A-Za-z]{3,9})\2(\d{4})(?!\d)/g;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const FULL_MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** "Sep", "Sept" or "September" (any case) -> 9; anything else -> 0. */
const monthNumber = (text: string): number => {
  const t = text.toLowerCase();
  const i = FULL_MONTHS.indexOf(t);
  if (i >= 0) return i + 1;
  if (t === "sept") return 9;
  return MONTHS.indexOf(t) + 1;
};

/** The last full date in the name, or null when it is not a real calendar date (31.02, 31/Sep, 00.05, month 13). */
export function dateFromDocumentName(name: string): { day: number; month: number; year: number } | null {
  const found = [...name.matchAll(NUMERIC_DATE)].map((m) => ({ at: m.index ?? 0, day: Number(m[1]), month: Number(m[3]), year: Number(m[4]) }))
    .concat([...name.matchAll(NAMED_DATE)].map((m) => ({ at: m.index ?? 0, day: Number(m[1]), month: monthNumber(m[3]), year: Number(m[4]) })))
    .sort((a, b) => a.at - b.at);
  const last = found[found.length - 1];
  if (!last) return null;
  const { day, month, year } = last;
  if (month < 1 || month > 12 || day < 1) return null;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day > daysInMonth) return null;
  return { day, month, year };
}

/** Financial year (ending year) for a valid date: January–March stay in that year, April–December move to the next. */
export const financialYearOf = (month: number, year: number): number => (month >= 4 ? year + 1 : year);

/** The previous behaviour, kept for names without a valid date. */
const legacyYear = (doc: { name: string; createdAt: string }): string => {
  const matches = doc.name.match(/20\d{2}/g);
  return matches ? matches[matches.length - 1] : String(new Date(doc.createdAt).getFullYear());
};

/** Folder (year) the public investor page groups this document under. */
export function investorDocumentYear(doc: { name: string; createdAt: string }): string {
  const d = dateFromDocumentName(doc.name);
  return d ? String(financialYearOf(d.month, d.year)) : legacyYear(doc);
}
