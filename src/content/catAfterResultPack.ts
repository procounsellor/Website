import type { Cutoff, MbaCategory, OfficialSource, Source } from "@/api/mba";
import { MBA_CATEGORIES } from "@/api/mba";
import type { MbaCollege } from "@/data/mbaSnapshotTypes";
import { CAT_2026_TIMELINE } from "@/content/cat2026Result";
import { GD_TOPIC_COUNT, IIM_CAP_PATH, PI_PRACTICE_QUESTIONS, WAT_TOPICS_PATH, WAT_TOPIC_COUNT } from "@/content/mbaWatPiGuides";
import { COMPOSITE_POLICIES, STATUS_LABEL, compositeFor, factorsUsed, weightLabel } from "@/lib/iimCallPredictor";
import {
  LATEST_POLICY_BATCH,
  MBA_INSTITUTES,
  catYearForBatch,
  previousHeldBatch,
  programsWithCutoffs,
  setsNoMinimum,
  thresholdRows,
} from "@/lib/mbaPublic";
import { MBA_PATHS } from "@/lib/mbaRoutes.mjs";

/**
 * The CAT 2026 after-result pack (/mba-resources/cat-2026-after-result-pack).
 *
 * Every figure comes from the bundled official snapshot (src/data/mbaSnapshot.ts):
 *   A. each IIM's interview-shortlisting formula (composite/), with its policy batch and source;
 *   B. each IIM's published minimum CAT percentiles by category (cutoffs), latest batch held,
 *      plus last year's where the latest policy sets no minimum;
 *   C. ProCounsel's own WAT, GD and PI practice topics (src/content/mbaWatPiGuides.ts),
 *      labelled as practice, never as topics an institute asked;
 *   D. a short checklist whose only dates are the CAT Centre's and IIMs' own (CAT_2026_TIMELINE).
 * Nothing is estimated. Where the data has no figure, the pack says "Not verified".
 */

export const PACK_PATH = MBA_PATHS.afterResultPack;
/** First publication of the pack. Do not change. */
export const PACK_PUBLISHED = "2026-12-22";
/** Last time the pack's copy changed (the figures carry their own verified dates). */
export const PACK_UPDATED = "2026-12-22";

export const NOT_VERIFIED = "Not verified";

/** "2026-28 (CAT 2025)" */
export const batchLabel = (batch: string): string => {
  const y = catYearForBatch(batch);
  return y ? `${batch} (CAT ${y})` : batch;
};
const isLastYear = (batch: string) => batch !== LATEST_POLICY_BATCH;

// ── A. Shortlisting criteria ─────────────────────────────────────────────────

export interface CriteriaRow {
  slug: string;
  name: string;
  /** Policy batch the formula is from, or null when we hold none. */
  batch: string | null;
  lastYear: boolean;
  /** "CAT 2026 total percentile 65% + Application rating (AR) 35%", or why there is none. */
  weights: string;
  factors: string;
  status: string;
  source: OfficialSource | null;
}

export function criteriaRows(institutes: MbaCollege[] = MBA_INSTITUTES): CriteriaRow[] {
  return institutes.map((inst) => {
    const c = compositeFor(inst.slug);
    if (!c) {
      return { slug: inst.slug, name: inst.shortName, batch: null, lastYear: false, weights: NOT_VERIFIED, factors: "—", status: NOT_VERIFIED, source: null };
    }
    const hasParts = c.parts.length > 0;
    return {
      slug: inst.slug,
      name: inst.shortName,
      batch: c.policyBatch,
      lastYear: isLastYear(c.policyBatch),
      weights: hasParts
        ? c.parts.map((p) => `${p.label} ${weightLabel(c, p)}`).join(" + ")
        : `No shortlisting weights published.${c.statusReason ? ` ${c.statusReason}` : ""}`,
      factors: hasParts ? factorsUsed(c).join(", ") : "—",
      status: STATUS_LABEL[c.status],
      source: c.source,
    };
  });
}

// ── B. Minimum CAT percentiles by category ──────────────────────────────────

export interface MinimumRow {
  key: string;
  slug: string;
  label: string;
  batch: string;
  lastYear: boolean;
  /** One entry per MBA_CATEGORIES item, in that order: the record(s) for that category. */
  byCategory: Cutoff[][];
  source: OfficialSource;
}

function minimumRow(inst: MbaCollege, code: string, pwd: boolean, batch?: string): MinimumRow | null {
  const perCategory = MBA_CATEGORIES.map((c) => thresholdRows(inst, c.id as MbaCategory, pwd, batch).find((r) => r.programCode === code));
  const first = perCategory.find((r) => r !== undefined);
  if (!first) return null;
  const several = programsWithCutoffs(inst).length > 1;
  return {
    key: `${inst.slug}-${code}-${first.policyBatch}-${pwd ? "pwd" : "all"}`,
    slug: inst.slug,
    label: several ? `${inst.shortName} (${code})` : inst.shortName,
    batch: first.policyBatch,
    lastYear: isLastYear(first.policyBatch),
    byCategory: perCategory.map((r) => r?.records ?? []),
    source: first.source,
  };
}

/**
 * Each IIM's minimums, latest batch first. When the latest policy sets no percentile
 * minimum at all (IIM Bangalore 2027-29), last year's row follows, labelled.
 */
export function minimumRows(pwd: boolean, institutes: MbaCollege[] = MBA_INSTITUTES): MinimumRow[] {
  return institutes.flatMap((inst) =>
    programsWithCutoffs(inst).flatMap((code) => {
      const latest = minimumRow(inst, code, pwd);
      if (!latest) return [];
      const latestRecords = inst.cutoffs.filter((c) => c.programCode === code && c.policyBatch === latest.batch);
      if (!setsNoMinimum(latestRecords)) return [latest];
      const prev = previousHeldBatch(inst, code);
      const last = prev ? minimumRow(inst, code, pwd, prev) : null;
      return last ? [latest, last] : [latest];
    }),
  );
}

/** How many IIMs' minimums in the pack are already from the latest policy batch. */
export const minimumsOnLatestCount = (): number => new Set(minimumRows(false).filter((r) => !r.lastYear).map((r) => r.slug)).size;

// ── D. After-result checklist ───────────────────────────────────────────────

export interface ChecklistItem {
  text: string;
  /** Only an official date or the official wording; never a guess. */
  when?: string;
  source?: Source;
  link?: { to: string; label: string };
}

const milestone = (id: string) => CAT_2026_TIMELINE.find((m) => m.id === id);
const RESULT = milestone("result");
const SCORECARD = milestone("scorecard");
const SHORTLISTS = milestone("shortlists");

export const CHECKLIST: ChecklistItem[] = [
  {
    text: "Download your CAT 2026 scorecard from your iimcat.ac.in login as soon as the result is out, and note your overall and sectional percentiles and scaled scores.",
    when: RESULT?.when,
    source: RESULT?.source,
    link: { to: MBA_PATHS.catResult, label: "CAT 2026 result page" },
  },
  {
    text: "Check your percentiles against each IIM's minimum for your category, overall and section by section (Part B). A minimum is not a cut-off.",
    link: { to: MBA_PATHS.iimCutoffs, label: "IIM cut-offs" },
  },
  {
    text: "Work out where you stand on each IIM's shortlisting score (Part A) with your academics and work experience.",
    link: { to: MBA_PATHS.callPredictor, label: "IIM call predictor" },
  },
  {
    text: "Check whether an IIM you want runs a joint process (CAP or JAP) that needs an expression of interest or a registration before any interview call.",
    link: { to: IIM_CAP_PATH, label: "IIM CAP and JAP explained" },
  },
  {
    text: "Watch your email and each IIM's admissions page for interview shortlists.",
    when: SHORTLISTS?.when,
    source: SHORTLISTS?.source,
    link: { to: MBA_PATHS.shortlists2027, label: "IIM shortlist tracker" },
  },
  {
    text: "Start WAT, GD and PI practice now with Part C: two timed essays a week, and spoken answers on the PI questions.",
    link: { to: WAT_TOPICS_PATH, label: "WAT topics and sample essays" },
  },
  {
    text: "Keep your Class 10, Class 12 and graduation marksheets, work-experience letters and any category or PwD certificate ready, as each IIM's policy asks.",
  },
  {
    text: "Your CAT 2026 score stays valid for applications through the year.",
    when: SCORECARD?.when,
    source: SCORECARD?.source,
  },
];

// ── What's inside (public counts) ───────────────────────────────────────────

const POLICY_ROWS = criteriaRows();
export const PACK_COUNTS = {
  iims: MBA_INSTITUTES.length,
  formulas: POLICY_ROWS.filter((r) => r.source && !r.weights.startsWith("No shortlisting") && r.weights !== NOT_VERIFIED).length,
  latestPolicies: COMPOSITE_POLICIES.filter((c) => c.status === "published").length,
  wat: WAT_TOPIC_COUNT,
  gd: GD_TOPIC_COUNT,
  pi: PI_PRACTICE_QUESTIONS.length,
  checklist: CHECKLIST.length,
};

/** Every official document the pack's figures rely on, de-duplicated by URL. */
export function packSources(): Source[] {
  const seen = new Map<string, Source>();
  const add = (s: Source | null | undefined) => {
    if (s?.url && !seen.has(s.url)) seen.set(s.url, s);
  };
  for (const r of POLICY_ROWS) add(r.source);
  for (const r of minimumRows(false)) add(r.source);
  for (const r of minimumRows(true)) add(r.source);
  for (const i of CHECKLIST) add(i.source);
  return [...seen.values()];
}
