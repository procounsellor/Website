/**
 * Writes the official closing ranks behind /engineering-colleges and
 * /medical-colleges from procounsel-neet-api's imported data (no network):
 *
 *   src/data/josaaInstituteCutoffs.ts  JoSAA ranks per NIT/IIT (profile pages)
 *   src/data/josaaInstituteSummary.ts  one line per institute (hub, links)
 *   src/data/aiimsMccCutoffs.ts        MCC NEET UG ranks per AIIMS
 *
 * Inputs (defaults are the sibling backend checkout):
 *   JOSAA_CSV  data/reference/jee-main/josaa_orcr.csv (parsed from josaa.admissions.nic.in)
 *   MCC_JSON   data/official/normalized/mcc-cutoffs.json (parsed from MCC's round result PDFs)
 *
 * Not part of prebuild (the output is committed). Re-run when either file
 * changes:  node scripts/generate-eng-med-cutoffs.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { AIIMS_INSTITUTES, IIT_INSTITUTES, NIT_INSTITUTES } from "../src/lib/engMedCollegeRoutes.mjs";

const ROOT = process.cwd();
const BACKEND = resolve(ROOT, "..", "procounsel-neet-api");
const JOSAA_CSV = process.env.JOSAA_CSV || join(BACKEND, "data/reference/jee-main/josaa_orcr.csv");
/** JoSAA's IIT and IISc closing ranks (the JEE Advanced predictor's data); josaa_orcr.csv has no IIT rows. */
const JEE_ADV_JSON = process.env.JEE_ADV_JSON || join(BACKEND, "data/reference/exam-cutoffs/jee-advanced.json");
const MCC_JSON = process.env.MCC_JSON || join(BACKEND, "data/official/normalized/mcc-cutoffs.json");
/** The day the backend imported these files (its git history); shown as "last verified". */
const RETRIEVED = process.env.RETRIEVED || "2026-12-13";

/** JoSAA's last round each year (the same table as src/lib/jeeTools.ts). */
const JOSAA_FINAL_ROUND = { 2025: 6, 2026: 5 };
const CATEGORIES = ["OPEN", "EWS", "OBC-NCL", "SC", "ST"];

// ---------------------------------------------------------------- JoSAA

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

const josaaRows = parseCsv(readFileSync(JOSAA_CSV, "utf8"));
const years = [...new Set(josaaRows.map((r) => Number(r.year)))].sort((a, b) => a - b);
const latestYear = years.at(-1);
const previousYear = years.includes(latestYear - 1) ? latestYear - 1 : null;
const roundsOf = (y) => [...new Set(josaaRows.filter((r) => Number(r.year) === y).map((r) => Number(r.round)))].sort((a, b) => a - b);
const latestRound = roundsOf(latestYear).at(-1);
if (JOSAA_FINAL_ROUND[latestYear] !== latestRound) {
  throw new Error(`JoSAA ${latestYear}: data ends at round ${latestRound}, the final round is ${JOSAA_FINAL_ROUND[latestYear]}. Update JOSAA_FINAL_ROUND.`);
}
const previousFinal = previousYear && roundsOf(previousYear).includes(JOSAA_FINAL_ROUND[previousYear]) ? JOSAA_FINAL_ROUND[previousYear] : null;
const firstRound = roundsOf(latestYear).includes(1) ? 1 : null;

const gender = (g) => (g === "Female-only" ? "F" : "GN");

function institute(entry, type) {
  const mine = josaaRows.filter((r) => r.institute === entry.josaa);
  if (!mine.length) return null;
  if (mine.some((r) => r.institute_type !== type)) throw new Error(`${entry.josaa}: expected institute type ${type}`);
  const programmes = [...new Set(mine.map((r) => r.program_name))].sort((a, b) => a.localeCompare(b));
  const idx = new Map(programmes.map((p, i) => [p, i]));
  const pick = (year, round, keep) =>
    mine
      .filter((r) => Number(r.year) === year && Number(r.round) === round && keep(r))
      .map((r) => [idx.get(r.program_name), r.quota, r.seat_type, gender(r.gender), Number(r.opening_rank), Number(r.closing_rank)])
      .filter((t) => Number.isFinite(t[4]) && Number.isFinite(t[5]) && t[5] > 0)
      .sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]) || CATEGORIES.indexOf(a[2]) - CATEGORIES.indexOf(b[2]) || a[3].localeCompare(b[3]));
  const openGn = (r) => r.seat_type === "OPEN" && r.gender === "Gender-Neutral";
  const first = mine[0];
  return {
    slug: entry.slug,
    institute: entry.josaa,
    short: first.institute_short || entry.shortName || entry.josaa,
    type,
    state: first.state,
    homeStates: first.home_states ? first.home_states.split(";").map((s) => s.trim()).filter(Boolean) : [],
    programmes,
    final: pick(latestYear, latestRound, (r) => CATEGORIES.includes(r.seat_type)),
    round1: firstRound && firstRound !== latestRound ? pick(latestYear, firstRound, openGn) : [],
    previousFinal: previousFinal ? pick(previousYear, previousFinal, openGn) : [],
  };
}

// ---------------------------------------------------------------- IITs (JEE Advanced)

const jeeAdv = JSON.parse(readFileSync(JEE_ADV_JSON, "utf8"));
const jeeAdvRound = Number(/^Round (\d+)/.exec(String(jeeAdv.round))?.[1]);
if (Number(jeeAdv.year) !== latestYear || jeeAdvRound !== JOSAA_FINAL_ROUND[latestYear]) {
  throw new Error(`jee-advanced.json is ${jeeAdv.year} ${jeeAdv.round}; the NIT data is ${latestYear} round ${latestRound}. Both must be the same final round.`);
}
const jeeAdvSource = jeeAdv.sources?.[0];
if (!jeeAdvSource?.url || !/^https:\/\/josaa\.admissions\.nic\.in\//.test(jeeAdvSource.url)) throw new Error("jee-advanced.json: the source must be JoSAA's own page");

/**
 * An IIT from the JEE Advanced file: closing ranks only (the file has no
 * opening ranks, so `opening` is null), every seat All India quota (the
 * file's own note). PwD seat types are left out, as for NITs.
 */
function iitInstitute(entry) {
  const mine = jeeAdv.rows.filter((r) => r.college === entry.josaa && r.kind === "closing" && CATEGORIES.includes(r.category));
  if (!mine.length) return null;
  if (mine.some((r) => r.quota !== null)) throw new Error(`${entry.josaa}: expected All India quota only`);
  const programmes = [...new Set(mine.map((r) => r.course))].sort((a, b) => a.localeCompare(b));
  const idx = new Map(programmes.map((p, i) => [p, i]));
  const seen = new Set();
  const final = mine
    .map((r) => [idx.get(r.course), "AI", r.category, gender(r.gender), null, Number(r.cutoff)])
    .filter((t) => Number.isInteger(t[5]) && t[5] > 0)
    .sort((a, b) => a[0] - b[0] || CATEGORIES.indexOf(a[2]) - CATEGORIES.indexOf(b[2]) || a[3].localeCompare(b[3]));
  for (const t of final) {
    const key = `${t[0]}|${t[2]}|${t[3]}`;
    if (seen.has(key)) throw new Error(`${entry.josaa}: two closing ranks for ${programmes[t[0]]} ${t[2]} ${t[3]}`);
    seen.add(key);
  }
  return {
    slug: entry.slug,
    institute: entry.josaa,
    short: entry.shortName,
    type: "IIT",
    state: entry.state,
    homeStates: [],
    programmes,
    final,
    round1: [],
    previousFinal: [],
    source: { title: jeeAdvSource.title, url: jeeAdvSource.url, retrievedAt: jeeAdv.retrievedAt },
  };
}

const josaaInstitutes = [
  ...NIT_INSTITUTES.map((e) => {
    const data = institute(e, "NIT");
    if (!data) throw new Error(`No JoSAA rows for ${e.josaa}`);
    return data;
  }),
  ...IIT_INSTITUTES.map((e) => institute(e, "IIT") ?? iitInstitute(e)).filter(Boolean),
];

const header = (what) => `// Generated by scripts/generate-eng-med-cutoffs.mjs from procounsel-neet-api's ${what}. Do not edit by hand.\n`;

writeFileSync(
  join(ROOT, "src/data/josaaInstituteCutoffs.ts"),
  `${header("data/reference/jee-main/josaa_orcr.csv")}/**
 * JoSAA opening and closing ranks per institute, as published on
 * josaa.admissions.nic.in. Rows: [programme index, quota, seat type (category),
 * gender ("GN" gender-neutral, "F" female-only), opening rank, closing rank].
 * OPEN ranks are common rank list (CRL) ranks; category ranks are category
 * ranks. NITs admit on JEE Main ranks, IITs on JEE Advanced ranks.
 *
 * \`final\`: every category, ${latestYear} round ${latestRound} (the final round).
 * \`round1\`: OPEN gender-neutral, ${latestYear} round 1.
 * \`previousFinal\`: OPEN gender-neutral, ${previousYear ?? "–"} round ${previousFinal ?? "–"} (the final round).
 * IITs come from data/reference/exam-cutoffs/jee-advanced.json: final-round
 * closing ranks only (\`opening\` null), All India quota, with their own \`source\`.
 */
export type JosaaRow = readonly [programme: number, quota: string, category: string, gender: "GN" | "F", opening: number | null, closing: number];

export interface JosaaInstitute {
  slug: string;
  institute: string;
  short: string;
  type: "NIT" | "IIT";
  state: string;
  /** States whose candidates count as Home State (HS) here. */
  homeStates: string[];
  programmes: string[];
  final: JosaaRow[];
  round1: JosaaRow[];
  previousFinal: JosaaRow[];
  /** Set when the ranks come from a different JoSAA table than JOSAA_SOURCE (IITs). */
  source?: { title: string; url: string; retrievedAt: string };
}

export const JOSAA_SOURCE = { title: "JoSAA opening and closing ranks (josaa.nic.in)", url: "https://josaa.nic.in/", retrievedAt: ${JSON.stringify(RETRIEVED)} };
export const JOSAA_FINAL = { year: ${latestYear}, round: ${latestRound} } as const;
export const JOSAA_ROUND1 = ${firstRound && firstRound !== latestRound ? `{ year: ${latestYear}, round: ${firstRound} } as const` : "null"};
export const JOSAA_PREVIOUS_FINAL = ${previousFinal ? `{ year: ${previousYear}, round: ${previousFinal} } as const` : "null"};

export const JOSAA_INSTITUTES: JosaaInstitute[] = ${JSON.stringify(josaaInstitutes)};
`,
);

/** B.Arch and B.Planning at NITs use JEE Main Paper 2 ranks (same rule as src/lib/engMedColleges.ts). */
const isPaper2 = (p) => /\bBachelor of (Architecture|Planning)\b/i.test(p);

/** Lowest OPEN gender-neutral closing rank in the final round, any quota (NIT B.Arch/B.Planning left out). */
function bestOpen(inst) {
  const rows = inst.final.filter((r) => r[2] === "OPEN" && r[3] === "GN" && !(inst.type === "NIT" && isPaper2(inst.programmes[r[0]])));
  if (!rows.length) return null;
  const best = rows.reduce((a, b) => (b[5] < a[5] ? b : a));
  return { programme: inst.programmes[best[0]], quota: best[1], closing: best[5] };
}

const summary = josaaInstitutes.map((i) => ({
  slug: i.slug,
  short: i.short,
  institute: i.institute,
  type: i.type,
  state: i.state,
  programmeCount: new Set(i.final.map((r) => r[0])).size,
  bestOpen: bestOpen(i),
}));

writeFileSync(
  join(ROOT, "src/data/josaaInstituteSummary.ts"),
  `${header("data/reference/jee-main/josaa_orcr.csv")}/**
 * One line per institute for the hub and links: programmes in the JoSAA
 * ${latestYear} final round (round ${latestRound}) and the lowest OPEN gender-neutral closing rank
 * (B.Arch and B.Planning, ranked on JEE Main Paper 2, left out).
 */
export interface JosaaInstituteSummary {
  slug: string;
  short: string;
  institute: string;
  type: "NIT" | "IIT";
  state: string;
  programmeCount: number;
  bestOpen: { programme: string; quota: string; closing: number } | null;
}

export const JOSAA_SUMMARY_SOURCE = { title: "JoSAA opening and closing ranks (josaa.nic.in)", url: "https://josaa.nic.in/", retrievedAt: ${JSON.stringify(RETRIEVED)} };
export const JOSAA_SUMMARY_FINAL = { year: ${latestYear}, round: ${latestRound} } as const;
/** The IITs' closing ranks are JoSAA's IIT and IISc table (JEE Advanced ranks). */
export const IIT_SUMMARY_SOURCE = ${JSON.stringify({ title: jeeAdvSource.title, url: jeeAdvSource.url, retrievedAt: jeeAdv.retrievedAt })};
export const JOSAA_INSTITUTE_SUMMARY: JosaaInstituteSummary[] = ${JSON.stringify(summary, null, 1)};
`,
);

// ---------------------------------------------------------------- MCC

const ROUND_ORDER = { r1: 1, r2: 2, r3: 3, stray: 4, "special stray": 5, r6: 6 };
const ROUND_LABEL = { 1: "Round 1", 2: "Round 2", 3: "Round 3", 4: "Stray round", 5: "Special stray round", 6: "Round 6" };
const mcc = JSON.parse(readFileSync(MCC_JSON, "utf8"));
const mccYear = Math.max(...mcc.cutoffs.map((c) => c.year));
const mccRows = mcc.cutoffs.filter((c) => c.year === mccYear && c.course === "MBBS" && c.authority === "MCC");
const roundNo = (r) => ROUND_ORDER[String(r).trim().toLowerCase()] ?? null;

const roundSources = new Map();
for (const c of mccRows) {
  const n = roundNo(c.round);
  if (!n) throw new Error(`Unknown MCC round ${c.round}`);
  if (!/^https:\/\//.test(c.sourceUrl || "")) throw new Error(`MCC row without an https source: ${c.collegeName} ${c.round}`);
  const seen = roundSources.get(n);
  if (seen && seen !== c.sourceUrl) throw new Error(`MCC round ${c.round} has two sources`);
  roundSources.set(n, c.sourceUrl);
}

const aiims = AIIMS_INSTITUTES.map((e) => {
  const re = new RegExp(e.mcc, "i");
  const mine = mccRows.filter((c) => re.test(c.collegeName.trim()) && !/CAPFIMS/i.test(c.collegeName));
  if (!mine.length) throw new Error(`No MCC rows for ${e.slug}`);
  const groups = new Map();
  for (const c of mine) {
    const key = `${roundNo(c.round)}|${c.quota}|${c.category}`;
    const g = groups.get(key);
    if (g) {
      g[3] = Math.min(g[3], c.openingRank);
      g[4] = Math.max(g[4], c.closingRank);
    } else groups.set(key, [roundNo(c.round), c.quota, c.category, c.openingRank, c.closingRank]);
  }
  const names = [...new Set(mine.map((c) => c.collegeName.trim()))];
  return {
    slug: e.slug,
    mccNames: names,
    rows: [...groups.values()].sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]) || a[2].localeCompare(b[2])),
  };
});

writeFileSync(
  join(ROOT, "src/data/aiimsMccCutoffs.ts"),
  `${header("data/official/normalized/mcc-cutoffs.json")}/**
 * NEET UG ${mccYear} MBBS opening and closing ranks (NEET All India Rank) at each
 * AIIMS, from the Medical Counselling Committee's round result PDFs (one
 * source per round below). Rows: [round, quota, category, opening rank,
 * closing rank]. A round's closing rank is the highest rank allotted a seat
 * of that quota and category in that round's result; no row means MCC's
 * result for that round lists no allotment for it.
 */
export type AiimsMccRow = readonly [round: number, quota: string, category: string, opening: number, closing: number];

export interface AiimsMccCutoffs {
  slug: string;
  /** The college name(s) as MCC prints them. */
  mccNames: string[];
  rows: AiimsMccRow[];
}

export const AIIMS_MCC_YEAR = ${mccYear};
export const AIIMS_MCC_RETRIEVED = ${JSON.stringify(mcc.generatedAt ? mcc.generatedAt.slice(0, 10) : RETRIEVED)};
export const AIIMS_MCC_ROUNDS: { round: number; label: string; url: string }[] = ${JSON.stringify(
    [...roundSources.entries()].sort((a, b) => a[0] - b[0]).map(([round, url]) => ({ round, label: ROUND_LABEL[round], url })),
    null,
    1,
  )};
export const AIIMS_MCC_CUTOFFS: AiimsMccCutoffs[] = ${JSON.stringify(aiims, null, 1)};
`,
);

console.log(
  `[eng-med] JoSAA: ${josaaInstitutes.length} institutes (${latestYear} R${latestRound}); MCC ${mccYear}: ${aiims.length} AIIMS, rounds ${[...roundSources.keys()].sort().join(",")}`,
);
