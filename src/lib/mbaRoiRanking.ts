/**
 * "Best ROI MBA colleges" (/mba-colleges/best-roi): programmes ranked by the
 * plain ratio of a published median salary to the same programme's published
 * total fee. Nothing is estimated, converted or filled in: a programme without
 * both figures, both sources and an explicit median is listed as excluded, with
 * the reason.
 *
 * How the snapshot records the salary statistic: the only salary figure a
 * programme carries is `medianSalary` (src/api/mba.ts ProgramKeyFacts, "INR per
 * annum"); the data pipeline stores a figure there only when the source gives a
 * median. Averages, means, ranges and undated tiles stay in the `salaryNote`
 * prose with `medianSalary` null. So "explicitly a median" here means: the
 * figure is in `medianSalary`, an optional `salaryStat` (if a record ever
 * carries one) says "median", and the note does not say the median was not
 * published. Fees and salaries in the contract are INR; a record that declares
 * another currency is excluded.
 */
import type { OfficialSource, ProgramDetail } from "@/api/mba";

/** What the ranking reads from a programme: the API contract plus optional statistic/currency markers. */
export type RoiProgramInput = Pick<
  ProgramDetail,
  "code" | "name" | "feeTotal" | "feeNote" | "feeSource" | "medianSalary" | "medianSalaryYear" | "salaryNote" | "salarySource"
> & {
  /** The salary statistic, when a record states it ("median", "average", "mean"...). Absent = the medianSalary field's own meaning. */
  salaryStat?: string | null;
  /** ISO currency of both figures, when a record states it. Absent = INR (the contract's unit). */
  currency?: string | null;
  feeCurrency?: string | null;
  salaryCurrency?: string | null;
};

export interface RoiCollegeInput {
  slug: string;
  name: string;
  shortName: string;
  programs: RoiProgramInput[];
}

export interface RoiRankedRow {
  rank: number;
  /** "<college slug>:<programme code>". */
  key: string;
  slug: string;
  institute: string;
  shortName: string;
  programme: string;
  code: string;
  /** medianSalary ÷ feeTotal, unrounded. */
  roi: number;
  feeTotal: number;
  medianSalary: number;
  /** Graduating year of the median, or null when the source does not state it. */
  medianSalaryYear: number | null;
  /** Year of the fee document, or null when it does not state one. */
  feeYear: number | null;
  /** "Median CTC" or "Median MEP" (IIMs that publish Maximum Earning Potential). */
  measure: string;
  /** "Median CTC 2026, <salary source title>; fee 2026". */
  label: string;
  feeSource: OfficialSource;
  salarySource: OfficialSource;
  salaryNote: string | null;
  feeNote: string | null;
}

export interface RoiExcludedRow {
  key: string;
  slug: string;
  institute: string;
  shortName: string;
  programme: string;
  code: string;
  feeTotal: number | null;
  medianSalary: number | null;
  reasons: string[];
  /** The reasons joined: "No median salary published; fee has no official source". */
  reason: string;
}

export interface RoiRanking {
  ranked: RoiRankedRow[];
  excluded: RoiExcludedRow[];
}

export const ROI_REASONS = Object.freeze({
  noFee: "No total fee published",
  feeNoSource: "Fee has no official source",
  noSalary: "No median salary published",
  averageOnly: "Only an average salary is published, not a median",
  notMedian: "Salary figure is not stated as a median",
  salaryNoSource: "Median salary has no official source",
  notInr: "Figure not in Indian rupees",
});

const positive = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;
const sourced = (s: OfficialSource | null | undefined): s is OfficialSource => !!s && !!s.url?.trim() && !!s.title?.trim();
const isInr = (c: string | null | undefined) => c === undefined || c === null || c.trim() === "" || /^(inr|₹|rs\.?)$/i.test(c.trim());

/** An average (with a figure) is mentioned: "average CTC 9.1 LPA", "Avg 7.5", "mean Rs 28.69 L". */
const MENTIONS_AVERAGE = /\b(average|avg\.?|mean)\b[^.;]*?\d/i;
/** The note itself says no median was published or used. */
const MEDIAN_DENIED = /\bmedian (is |was )?not (published|stated|used|available)\b|\bno (batch-wide |overall )?median\b/i;
/** IIMs that publish the median "Maximum Earning Potential" rather than plain CTC. */
const IS_MEP = /^median\s+'?maximum earning potential/i;

function salaryProblems(p: RoiProgramInput): string[] {
  if (!positive(p.medianSalary)) {
    if (p.salaryStat && !/^median$/i.test(p.salaryStat.trim())) return [ROI_REASONS.averageOnly];
    return [p.salaryNote && MENTIONS_AVERAGE.test(p.salaryNote) ? ROI_REASONS.averageOnly : ROI_REASONS.noSalary];
  }
  const out: string[] = [];
  if (p.salaryStat && !/^median$/i.test(p.salaryStat.trim())) out.push(ROI_REASONS.notMedian);
  else if (p.salaryNote && MEDIAN_DENIED.test(p.salaryNote) && !/\bmedian\b[^.;]*?\d/i.test(p.salaryNote)) out.push(ROI_REASONS.notMedian);
  if (!sourced(p.salarySource)) out.push(ROI_REASONS.salaryNoSource);
  return out;
}

function feeProblems(p: RoiProgramInput): string[] {
  if (!positive(p.feeTotal)) return [ROI_REASONS.noFee];
  return sourced(p.feeSource) ? [] : [ROI_REASONS.feeNoSource];
}

/** "Median CTC 2026, IIM Rohtak - Final Placement Report 2024-26; fee 2026". Unknown years are said so, never guessed. */
export function roiLabel(measure: string, salaryYear: number | null, salarySourceTitle: string, feeYear: number | null): string {
  const year = salaryYear ?? "(year not stated)";
  const fee = feeYear ?? "(year not stated)";
  return `${measure} ${year}, ${salarySourceTitle}; fee ${fee}`;
}

/** "13.76×" — the ratio as shown on the page. */
export const formatRoi = (roi: number): string => `${roi.toFixed(2)}×`;

const byName = (a: { institute: string; programme: string }, b: { institute: string; programme: string }) =>
  a.institute.localeCompare(b.institute, "en") || a.programme.localeCompare(b.programme, "en");

/**
 * Ranks every programme of the given institutes by median salary ÷ total fee,
 * highest first (ties by institute name, then programme name), and lists every
 * programme it could not rank with the reasons.
 */
export function rankMbaRoi(colleges: readonly RoiCollegeInput[]): RoiRanking {
  const ranked: Omit<RoiRankedRow, "rank">[] = [];
  const excluded: RoiExcludedRow[] = [];
  for (const c of colleges) {
    for (const p of c.programs) {
      const base = { key: `${c.slug}:${p.code}`, slug: c.slug, institute: c.name, shortName: c.shortName, programme: p.name, code: p.code };
      const reasons = [...feeProblems(p), ...salaryProblems(p)];
      if (![p.currency, p.feeCurrency, p.salaryCurrency].every(isInr)) reasons.push(ROI_REASONS.notInr);
      if (reasons.length > 0) {
        excluded.push({
          ...base,
          feeTotal: positive(p.feeTotal) ? p.feeTotal : null,
          medianSalary: positive(p.medianSalary) ? p.medianSalary : null,
          reasons,
          reason: reasons.join("; "),
        });
        continue;
      }
      const feeTotal = p.feeTotal as number;
      const medianSalary = p.medianSalary as number;
      const feeSource = p.feeSource as OfficialSource;
      const salarySource = p.salarySource as OfficialSource;
      const measure = p.salaryNote && IS_MEP.test(p.salaryNote.trim()) ? "Median MEP" : "Median CTC";
      const medianSalaryYear = p.medianSalaryYear ?? null;
      const feeYear = feeSource.year ?? null;
      ranked.push({
        ...base,
        roi: medianSalary / feeTotal,
        feeTotal,
        medianSalary,
        medianSalaryYear,
        feeYear,
        measure,
        label: roiLabel(measure, medianSalaryYear, salarySource.title, feeYear),
        feeSource,
        salarySource,
        salaryNote: p.salaryNote ?? null,
        feeNote: p.feeNote ?? null,
      });
    }
  }
  ranked.sort((a, b) => b.roi - a.roi || byName(a, b));
  excluded.sort(byName);
  return { ranked: ranked.map((r, i) => ({ ...r, rank: i + 1 })), excluded };
}
