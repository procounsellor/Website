/**
 * How far a CAT percentile is from an official figure (a minimum to apply, a
 * shortlist percentile or a past closing percentile), section by section.
 *
 * The arithmetic is done on whole millionths, so 99.85 − 99.8 is 0.05 and never
 * 0.04999999999999716. The gap is shown to 2 decimal places and rounded the
 * cautious way: a shortfall is rounded up (75.996 against 76 needs +0.01, never
 * +0.00) and a margin is rounded down (76.004 against 76 clears by 0.00, never
 * 0.01). Whether a figure is met is the plain comparison value ≥ figure, the same
 * one the minimum checks use, so the words and the numbers never disagree.
 *
 * Callers build a report only from verified official figures they already use for
 * the result, and never for a policy with no percentile minimum, a composite-score
 * cut-off, or an unverified or stale figure.
 */

import type { EligibilityInput, EligibilityResult } from "@/api/mba";

export type GapSection = "overall" | "VARC" | "DILR" | "QA";

/** A minimum to apply (or be considered), a shortlist percentile, or a past closing percentile. */
export type FigureKind = "minimum" | "shortlist" | "closing";

export interface SectionGap {
  section: GapSection;
  /** What the student entered. */
  value: number;
  /** The official figure for this section. */
  figure: number;
  /** value ≥ figure. */
  meets: boolean;
  /** The distance in hundredths of a percentile point (never negative; see the rounding above). */
  hundredths: number;
}

export interface GapReport {
  kind: FigureKind;
  /** The batch the figure is for ("2027-29"). */
  batch: string | null;
  /** True when the figure is from an earlier batch than the one being applied to. */
  past: boolean;
  /** Who the figure is for ("NC-OBC", "SC (PwD)"); null when it applies to every category. */
  group: string | null;
  /** The figure applies only with at least this many months of work experience (IIM Sambalpur). */
  minWorkExMonths: number | null;
  /** Sections with a figure and a percentile entered, in the order overall, VARC, DILR, QA. */
  gaps: SectionGap[];
  /** Sections with a figure but no percentile entered: not checked. */
  notChecked: { section: GapSection; figure: number }[];
}

export interface Figures {
  overall: number | null;
  varc: number | null;
  dilr: number | null;
  qa: number | null;
}

export interface Percentiles {
  overall?: number | null;
  varc?: number | null;
  dilr?: number | null;
  qa?: number | null;
}

const KEYS: [keyof Figures, GapSection][] = [
  ["overall", "overall"],
  ["varc", "VARC"],
  ["dilr", "DILR"],
  ["qa", "QA"],
];

const micro = (n: number) => Math.round(n * 1_000_000);

/** One section's gap, rounded the cautious way (shortfall up, margin down). */
export function sectionGap(section: GapSection, value: number, figure: number): SectionGap {
  const meets = value >= figure;
  const diff = micro(value) - micro(figure);
  const hundredths = meets ? Math.max(0, Math.floor(diff / 10_000)) : Math.max(1, Math.ceil(-diff / 10_000));
  return { section, value, figure, meets, hundredths };
}

/** Every section that has a figure: a gap where a percentile was entered, else not checked. */
export function gapReport(
  figures: Figures,
  values: Percentiles,
  ctx: { kind: FigureKind; batch: string | null; past?: boolean; group?: string | null; minWorkExMonths?: number | null },
): GapReport {
  const gaps: SectionGap[] = [];
  const notChecked: GapReport["notChecked"] = [];
  for (const [key, section] of KEYS) {
    const figure = figures[key];
    if (figure === null || figure === undefined || !Number.isFinite(figure)) continue;
    const value = values[key];
    if (value === null || value === undefined || !Number.isFinite(value)) notChecked.push({ section, figure });
    else gaps.push(sectionGap(section, value, figure));
  }
  return {
    kind: ctx.kind,
    batch: ctx.batch,
    past: ctx.past ?? false,
    group: ctx.group ?? null,
    minWorkExMonths: ctx.minWorkExMonths ?? null,
    gaps,
    notChecked,
  };
}

/** "3.20", "0.05", "0.00": whole hundredths as a 2-decimal string, without floating-point error. */
export function formatHundredths(h: number): string {
  const n = Math.abs(Math.round(h));
  return `${Math.floor(n / 100)}.${String(n % 100).padStart(2, "0")}`;
}

/** A percentile as entered or published, to at most 2 decimal places ("72.8", "99.85", "76"). */
const show = (n: number) => String(Math.round(n * 100) / 100);

const NOUN: Record<FigureKind, string> = { minimum: "minimum", shortlist: "shortlist", closing: "closing" };

/** True when at least one checked section is below its figure. */
export const anyShort = (r: GapReport) => r.gaps.some((g) => !g.meets);

/**
 * "DILR: need +3.20 (you 72.8, minimum 76)", "Overall: clears by 4.10 (you 99.2, minimum 95.1)",
 * "Overall: +4.10 above (you 99.1, closing 95)". For a minimum the wording is "clears by"; for a
 * shortlist or closing figure it is "above", since being above a past figure is not clearing anything.
 */
export function sectionGapText(g: SectionGap, kind: FigureKind): string {
  const name = g.section === "overall" ? "Overall" : g.section;
  const amount = formatHundredths(g.hundredths);
  const nums = `(you ${show(g.value)}, ${NOUN[kind]} ${show(g.figure)})`;
  if (!g.meets) return `${name}: need +${amount} ${nums}`;
  return kind === "minimum" ? `${name}: clears by ${amount} ${nums}` : `${name}: +${amount} above ${nums}`;
}

/** "DILR: enter your DILR percentile to check (minimum 76)". */
export function notCheckedText(n: { section: GapSection; figure: number }, kind: FigureKind): string {
  const name = n.section === "overall" ? "Overall" : n.section;
  const what = n.section === "overall" ? "overall" : n.section;
  return `${name}: enter your ${what} percentile to check (${NOUN[kind]} ${show(n.figure)})`;
}

/** One line per section with a figure: the gaps, then (optionally) the sections not checked. */
export function gapLines(r: GapReport, { notChecked = true }: { notChecked?: boolean } = {}): string[] {
  return [
    ...r.gaps.map((g) => sectionGapText(g, r.kind)),
    ...(notChecked ? r.notChecked.map((n) => notCheckedText(n, r.kind)) : []),
  ];
}

/**
 * What the figure is, with its batch and kind, and what clearing it means:
 * "Gap to the 2027-29 minimum to apply for NC-OBC. Clearing it makes you eligible to be considered; it is not a call."
 * "Gap to the 2025-27 closing percentile (last published; figures move every year)."
 */
export function gapHeading(r: GapReport): string {
  const batch = r.batch ? `the ${r.batch} ` : "the ";
  const forWhom = r.group ? ` for ${r.group}` : "";
  const workEx = r.minWorkExMonths != null ? ` with ${r.minWorkExMonths}+ months of relevant work experience` : "";
  if (r.kind === "minimum") {
    return (
      `Gap to ${batch}minimum to apply${forWhom}${workEx}${r.past ? " (latest published)" : ""}. ` +
      "Clearing it makes you eligible to be considered; it is not a call."
    );
  }
  const what = r.kind === "closing" ? "closing percentile" : "shortlist percentile";
  return `Gap to ${batch}${what}${forWhom}${workEx}${r.past || r.kind === "closing" ? " (last published; figures move every year)" : ""}. Not a guarantee of a call.`;
}

/**
 * The one-sentence headline: "Below the 2027-29 minimum: need +3.20 in DILR (you 72.8, minimum 76)."
 * or "Clears the 2027-29 minimum to be considered by 4.10 overall." or "+4.10 above the 2025-27 closing
 * percentile overall." Null when nothing was checked.
 */
export function gapHeadline(r: GapReport): string | null {
  if (r.gaps.length === 0) return null;
  const batch = r.batch ? `the ${r.batch} ` : "the ";
  const noun = r.kind === "minimum" ? "minimum" : r.kind === "closing" ? "closing percentile" : "shortlist percentile";
  const where = (g: SectionGap) => (g.section === "overall" ? "overall" : `in ${g.section}`);
  const short = r.gaps.filter((g) => !g.meets);
  if (short.length) {
    const parts = short.map((g) => `+${formatHundredths(g.hundredths)} ${where(g)} (you ${show(g.value)}, ${NOUN[r.kind]} ${show(g.figure)})`);
    const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
    return `Below ${batch}${noun}: need ${list}.`;
  }
  const overall = r.gaps.find((g) => g.section === "overall") ?? r.gaps[0];
  const missing = r.notChecked.map((n) => (n.section === "overall" ? "overall" : n.section)).join(", ");
  if (r.kind === "minimum" && missing) {
    // Not every section was checked, so this is not "clears the minimum": say what is clear and what to enter.
    return `${overall.section === "overall" ? "Overall" : overall.section} clears ${batch}minimum by ${formatHundredths(overall.hundredths)}${r.gaps.length > 1 ? ", with every section you entered" : ""}; enter your ${missing} percentile to check the rest.`;
  }
  const tail = missing ? ` (${missing} not checked)` : "";
  return r.kind === "minimum"
    ? `Clears ${batch}minimum to be considered by ${formatHundredths(overall.hundredths)} ${where(overall)}.`
    : `+${formatHundredths(overall.hundredths)} above ${batch}${noun} ${where(overall)}${tail}.`;
}

/**
 * The gap for one POST /eligibility result, from the minimums the API used and the percentiles it echoed.
 * Null when no minimum applied, or when the policy sets no CAT percentile minimum (all four thresholds null:
 * IIM Bangalore 2027-29), so nothing numeric is shown.
 */
export function eligibilityGap(
  r: Pick<EligibilityResult, "thresholds" | "policyBatch">,
  input: Pick<EligibilityInput, "overall" | "varc" | "dilr" | "qa" | "category" | "pwd"> | null | undefined,
): GapReport | null {
  const t = r.thresholds;
  if (!t || !input || [t.overall, t.varc, t.dilr, t.qa].every((v) => v === null || v === undefined)) return null;
  return gapReport(t, input, {
    kind: "minimum",
    batch: r.policyBatch,
    group: input.category ? `${input.category}${input.pwd ? " (PwD)" : ""}` : null,
  });
}
