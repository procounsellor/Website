import type { JosaaInstitute, JosaaRow } from "@/data/josaaInstituteCutoffs";
import type { AiimsMccRow } from "@/data/aiimsMccCutoffs";
import type { CampusFaq } from "@/lib/campusAnswers";
import { MEDICAL_HUB_PATH } from "@/lib/engMedCollegeRoutes.mjs";

/**
 * Shared wording and pure helpers for the engineering (NIT/IIT, JoSAA) and
 * medical (AIIMS, MCC) college pages. Every figure these pages show comes from
 * the generated official data; anything we have not verified is shown as
 * NOT_VERIFIED, never estimated.
 */

export const NOT_VERIFIED = "Not verified yet";

/** Same byline as the MBA college pages. */
export const EDITORIAL_AUTHOR = "ProCounsel Editorial Team";
export const REVIEWER = "ProCounsel counselling team";

export const NO_GUARANTEE =
  "Closing ranks change every year with the number of candidates, seats and choices filled. Use them as a guide to your chances, not a promise of a seat.";

/** "13 Dec 2026" from "2026-12-13". */
export function formatDay(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1];
  return `${d} ${month} ${y}`;
}

export const rank = (n: number) => n.toLocaleString("en-IN");

// ------------------------------------------------------------------ JoSAA

export const JOSAA_CATEGORIES = ["OPEN", "EWS", "OBC-NCL", "SC", "ST"] as const;

const QUOTA_LABELS: Record<string, string> = {
  HS: "Home State (HS)",
  OS: "Other State (OS)",
  AI: "All India (AI)",
  GO: "Goa (GO)",
  JK: "Jammu and Kashmir (JK)",
  LA: "Ladakh (LA)",
};
const QUOTA_ORDER = ["HS", "OS", "AI", "GO", "JK", "LA"];

export const quotaLabel = (q: string) => QUOTA_LABELS[q] ?? q;
export const sortQuotas = (qs: string[]) =>
  [...new Set(qs)].sort((a, b) => (QUOTA_ORDER.indexOf(a) + 1 || 99) - (QUOTA_ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b));

/**
 * "Computer Science and Engineering (4 Years, Bachelor of Technology)" →
 * { name: "Computer Science and Engineering", detail: "4 Years, Bachelor of Technology" }.
 */
export function splitProgramme(full: string): { name: string; detail: string | null } {
  const m = /^(.*?)\s*\((\d+\s+Years?,\s*.*)\)\s*$/.exec(full);
  return m ? { name: m[1].trim(), detail: m[2].trim() } : { name: full, detail: null };
}

/**
 * B.Arch and B.Planning seats at NITs are allotted on JEE Main Paper 2 ranks,
 * not the Paper 1 (B.E./B.Tech) ranks every other programme uses, so they are
 * labelled and never compared with the others.
 */
export const isPaper2Programme = (full: string) => /\bBachelor of (Architecture|Planning)\b/i.test(full);

/** "JoSAA 2026, round 5 (final round)" */
export function josaaRoundLabel(year: number, round: number, final: boolean): string {
  return `JoSAA ${year}, round ${round}${final ? " (final round)" : ""}`;
}

/** Closing-rank table for one quota and gender: one row per programme, a cell per category (null when JoSAA lists none). */
export function josaaTable(inst: JosaaInstitute, rows: readonly JosaaRow[], quota: string, gender: "GN" | "F") {
  const byProgramme = new Map<number, Partial<Record<string, number>>>();
  for (const [p, q, cat, g, , closing] of rows) {
    if (q !== quota || g !== gender) continue;
    const cells = byProgramme.get(p) ?? {};
    cells[cat] = closing;
    byProgramme.set(p, cells);
  }
  // Paper 1 programmes by OPEN closing rank; NIT B.Arch/B.Planning (Paper 2 ranks) after them.
  const paper2 = (p: number) => Number(inst.type === "NIT" && isPaper2Programme(inst.programmes[p]));
  return [...byProgramme.entries()]
    .sort((a, b) => paper2(a[0]) - paper2(b[0]) || (a[1].OPEN ?? Infinity) - (b[1].OPEN ?? Infinity) || a[0] - b[0])
    .map(([p, cells]) => ({ programme: inst.programmes[p], cells }));
}

/** Lowest OPEN gender-neutral closing rank in the final round (any quota; NIT B.Arch/B.Planning left out), or null. */
export function lowestOpen(inst: JosaaInstitute) {
  let best: JosaaRow | null = null;
  for (const r of inst.final)
    if (r[2] === "OPEN" && r[3] === "GN" && !(inst.type === "NIT" && isPaper2Programme(inst.programmes[r[0]])) && (!best || r[5] < best[5])) best = r;
  return best ? { programme: inst.programmes[best[0]], quota: best[1], closing: best[5] } : null;
}

/** OPEN gender-neutral closing rank for programmes whose name matches `re`, per quota, in the final round. */
export function openClosingFor(inst: JosaaInstitute, re: RegExp) {
  return inst.final
    .filter((r) => r[2] === "OPEN" && r[3] === "GN" && re.test(splitProgramme(inst.programmes[r[0]]).name))
    .map((r) => ({ programme: inst.programmes[r[0]], quota: r[1], closing: r[5] }));
}

/** The OPEN gender-neutral closing rank of one programme and quota in a round's rows. */
export function openClosing(rows: readonly JosaaRow[], programme: number, quota: string): number | null {
  const r = rows.find((x) => x[0] === programme && x[1] === quota && x[2] === "OPEN" && x[3] === "GN");
  return r ? r[5] : null;
}

export interface EngineeringFaqInput {
  short: string;
  type: "NIT" | "IIT";
  homeStates: string[];
  inst: JosaaInstitute | null;
  finalYear: number;
  finalRound: number;
}

const CSE = /^Computer Science and Engineering$/i;

export function engineeringFaqs({ short, type, homeStates, inst, finalYear, finalRound }: EngineeringFaqInput): CampusFaq[] {
  const exam = type === "IIT" ? "JEE Advanced" : "JEE Main";
  const faqs: CampusFaq[] = [];
  if (inst) {
    const best = lowestOpen(inst);
    const cse = openClosingFor(inst, CSE);
    if (cse.length) {
      faqs.push({
        question: `What was the JoSAA ${finalYear} closing rank for Computer Science and Engineering at ${short}?`,
        answer: `In JoSAA ${finalYear} round ${finalRound} (the final round), the OPEN gender-neutral closing rank for Computer Science and Engineering at ${short} was ${cse
          .map((c) => `${rank(c.closing)} (${quotaLabel(c.quota)} quota)`)
          .join(" and ")}. OPEN ranks are ${exam} common rank list (CRL) ranks.`,
      });
    }
    if (best) {
      faqs.push({
        question: `Which programme at ${short} had the lowest closing rank in JoSAA ${finalYear}?`,
        answer: `${splitProgramme(best.programme).name}: its OPEN gender-neutral closing rank was ${rank(best.closing)} (${quotaLabel(best.quota)} quota) in round ${finalRound}, the final round. ${NO_GUARANTEE}`,
      });
    }
    faqs.push({
      question: `How many programmes did ${short} offer in JoSAA ${finalYear}?`,
      answer: `${new Set(inst.final.map((r) => r[0])).size} programmes had closing ranks in JoSAA ${finalYear}'s final round. The table on this page lists each one, by quota and category.`,
    });
  }
  if (type === "NIT") {
    faqs.push({
      question: `Does ${short} have a home state quota?`,
      answer: homeStates.length
        ? `Yes. JoSAA lists Home State (HS) and Other State (OS) quotas for ${short}. Candidates whose state of eligibility (where they passed Class 12) is ${homeStates.join(" or ")} compete for HS seats; others compete for OS seats, and the two close at different ranks.`
        : `JoSAA lists separate quotas for ${short}; check the quota in each table on this page.`,
    });
  } else {
    faqs.push({
      question: `Is there a home state quota at ${short}?`,
      answer: `No. IIT seats have no home state quota: every candidate competes on the JEE Advanced rank for the same seats, with reservation by category and supernumerary female-only seats.`,
    });
  }
  faqs.push({
    question: `How do I get admission to ${short}?`,
    answer:
      type === "IIT"
        ? `Qualify JEE Main Paper 1 to become eligible for JEE Advanced, take JEE Advanced, then register for JoSAA counselling and fill ${short}'s programmes in your choice list. Seats are allotted round by round on your JEE Advanced rank, category and choices.`
        : `Take JEE Main Paper 1, then register for JoSAA counselling and fill ${short}'s programmes in your choice list. Seats are allotted round by round on your JEE Main rank, category, quota and choices. Seats still vacant after JoSAA go to the CSAB special rounds.`,
  });
  faqs.push({
    question: `What are the fees and placements at ${short}?`,
    answer: `${NOT_VERIFIED}. We publish fees and placement figures only after checking them against ${short}'s own official documents, and we have not done that yet. Check the institute's official website before you decide.`,
  });
  return faqs;
}

// ------------------------------------------------------------------ MCC (AIIMS)

export const MCC_CATEGORY_ORDER = ["OPEN", "EWS", "OBC", "SC", "ST", "OPEN PwD", "EWS PwD", "OBC PwD", "SC PwD", "ST PwD"];
export const MAIN_AIIMS_QUOTA = "Open Seat Quota";

const sortCategories = (cats: string[]) =>
  [...new Set(cats)].sort((a, b) => (MCC_CATEGORY_ORDER.indexOf(a) + 1 || 99) - (MCC_CATEGORY_ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b));

/** One table per quota: rows are categories, cells the closing rank per round (absent when MCC lists no allotment). */
export function mccTables(rows: readonly AiimsMccRow[]) {
  const quotas = [...new Set(rows.map((r) => r[1]))].sort((a, b) => Number(b === MAIN_AIIMS_QUOTA) - Number(a === MAIN_AIIMS_QUOTA) || a.localeCompare(b));
  return quotas.map((quota) => {
    const mine = rows.filter((r) => r[1] === quota);
    const rounds = [...new Set(mine.map((r) => r[0]))].sort((a, b) => a - b);
    const categories = sortCategories(mine.map((r) => r[2])).map((category) => ({
      category,
      closing: Object.fromEntries(mine.filter((r) => r[2] === category).map((r) => [r[0], r[4]])) as Partial<Record<number, number>>,
    }));
    return { quota, rounds, categories };
  });
}

/** Closing rank for a quota, category and round, or null. */
export function mccClosing(rows: readonly AiimsMccRow[], quota: string, category: string, round: number): number | null {
  return rows.find((r) => r[0] === round && r[1] === quota && r[2] === category)?.[4] ?? null;
}

/** "OPEN" → "General (OPEN)"; PwD and others as MCC prints them. */
export function mccCategoryLabel(c: string): string {
  return c === "OPEN" ? "General (OPEN)" : c;
}

export function aiimsFaqs(shortName: string, rows: readonly AiimsMccRow[], year: number, roundLabel: (r: number) => string): CampusFaq[] {
  const faqs: CampusFaq[] = [];
  const otherQuotas = [...new Set(rows.map((r) => r[1]))].filter((q) => q !== MAIN_AIIMS_QUOTA).map((q) => q.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()));
  const r1 = (cat: string) => mccClosing(rows, MAIN_AIIMS_QUOTA, cat, 1);
  const open1 = r1("OPEN");
  if (open1 !== null) {
    faqs.push({
      question: `What was the NEET ${year} cut-off for MBBS at ${shortName}?`,
      answer: `In MCC's NEET UG ${year} Round 1, the General (OPEN) closing rank for MBBS at ${shortName} was NEET All India Rank ${rank(open1)}. ${NO_GUARANTEE}`,
    });
  }
  const cats = ["EWS", "OBC", "SC", "ST"].map((c) => [c, r1(c)] as const).filter(([, v]) => v !== null);
  if (cats.length) {
    faqs.push({
      question: `What were the category-wise MBBS closing ranks at ${shortName} in NEET ${year}?`,
      answer: `Round 1 closing ranks (NEET All India Rank): ${cats.map(([c, v]) => `${c} ${rank(v as number)}`).join(", ")}. Later rounds are in the table on this page.`,
    });
  }
  const lastOpen = [...rows].filter((r) => r[1] === MAIN_AIIMS_QUOTA && r[2] === "OPEN").sort((a, b) => b[0] - a[0])[0];
  if (lastOpen && lastOpen[0] !== 1) {
    faqs.push({
      question: `What was the ${shortName} cut-off in later rounds?`,
      answer: `The last round in which MCC allotted a General (OPEN) MBBS seat at ${shortName} was ${roundLabel(lastOpen[0])}, where the closing rank was ${rank(lastOpen[4])}${
        open1 !== null ? ` (Round 1: ${rank(open1)})` : ""
      }. Every round and category is in the table on this page.`,
    });
  }
  faqs.push({
    question: `How do I get MBBS admission at ${shortName}?`,
    answer: `Qualify NEET UG, register for MCC's UG medical counselling on mcc.nic.in and add ${shortName} to your choices. MCC allots AIIMS MBBS seats round by round on your NEET All India Rank, category and choice order, listed under the Open Seat Quota.`,
  });
  faqs.push({
    question: `Is there a state quota at ${shortName}?`,
    answer: `No. In MCC's ${year} results, ${shortName}'s MBBS seats are allotted under the Open Seat Quota, open to candidates from every state, with reservation by category.${
      otherQuotas.length ? ` The results also list ${otherQuotas.join(" and ")} seats.` : ""
    }`,
  });
  faqs.push({
    question: `What are the MBBS fees and seats at ${shortName}?`,
    answer: `${NOT_VERIFIED}. We show fees and seat numbers only after checking them against an official document, and we have not done that for ${shortName} yet. Check the institute's official website or MCC's seat matrix.`,
  });
  return faqs;
}

// ------------------------------------------------------------------ links

export interface ToolLink {
  to: string;
  label: string;
  detail: string;
}

export const MEDICAL_TOOL_LINKS: ToolLink[] = [
  { to: "/neet-college-predictor", label: "NEET college predictor", detail: "Colleges for your rank, from MCC and state closing ranks" },
  { to: "/neet-rank-predictor", label: "NEET rank predictor", detail: "Your expected All India Rank from your marks" },
  { to: "/neet-cutoffs", label: "NEET cut-offs, round by round", detail: "MCC closing ranks for every college" },
  { to: "/neet-counselling", label: "State NEET counselling", detail: "Every state's counselling authority and link" },
  { to: "/medical-counselling", label: "Medical counselling", detail: "Free help with MCC and state choice filling" },
  { to: MEDICAL_HUB_PATH, label: "All AIIMS cut-offs", detail: "NEET MBBS closing ranks at every AIIMS" },
];

