import type { MbaCategory } from "@/api/mba";
import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";
import type {
  AdmissionCriteria,
  AdmissionCriterion,
  CompositePolicy,
  CriteriaSource,
  CriterionGate,
  MbaCollege,
  PredictorRosterEntry,
  PredictorSegment,
} from "@/data/mbaSnapshotTypes";
import { compositeFor, evaluateComposite, pickByWorkEx, type Profile } from "@/lib/iimCallPredictor";
import { ALL_COLLEGES, nirfFor } from "@/lib/mbaPublic";
import { collegePath, nirfRowFor } from "@/lib/mbaRoutes.mjs";
import { dubaiCampusPath } from "@/lib/dubaiCampusRoutes.mjs";
import type { PredictorProfile } from "@/lib/mbaProfileInput";
import { gapReport, type GapReport } from "@/lib/percentileGap";

/**
 * CAT College Predictor 2.0: every roster college (IIMs, government and private
 * schools, Dubai campuses) placed in a tier from its own published criteria
 * (admission-criteria/<slug>.json, bundled in the snapshot).
 *
 * The tiers are rules, not probabilities:
 * - SAFER / TARGET / DREAM only where a college publishes a shortlist or past
 *   closing percentile (or a composite cut-off we can compute): SAFER at or above
 *   the figure + SAFER_MARGIN with every published sectional met, TARGET from the
 *   figure up to that, DREAM below it.
 * - PROFILE_BASED where the published rules stop at a minimum (every IIM, SPJIMR,
 *   VGSoM), publish no figure, or need parts we cannot compute.
 * - BELOW_MINIMUM where a published minimum (CAT or academic) is not met.
 * - INTERNATIONAL for campuses abroad, which admit through their own process.
 * - EXCLUDED (does not accept CAT) and NOT_VERIFIED (criteria not verified yet).
 *
 * A criterion that is not verified, or is stale (a batch more than two years
 * before the admission batch, or a source read longer ago than staleAfterDays),
 * is never used for a tier: it is shown as history with a badge. A General row is
 * never applied to a reserved category; only an exact or "All" category row is.
 */

export const SAFER_MARGIN = 5;

export type Tier = "DREAM" | "TARGET" | "PROFILE_BASED" | "SAFER" | "INTERNATIONAL" | "BELOW_MINIMUM" | "EXCLUDED" | "NOT_VERIFIED";

/** Display order of the groups. */
export const TIER_ORDER: Tier[] = ["DREAM", "TARGET", "PROFILE_BASED", "SAFER", "INTERNATIONAL", "BELOW_MINIMUM", "NOT_VERIFIED", "EXCLUDED"];

export const TIER_LABEL: Record<Tier, string> = {
  DREAM: "Dream",
  TARGET: "Target",
  PROFILE_BASED: "Profile-based",
  SAFER: "Safer",
  INTERNATIONAL: "International",
  BELOW_MINIMUM: "Below minimum",
  NOT_VERIFIED: "Not verified",
  EXCLUDED: "Does not accept CAT",
};

export const GATE_LABEL: Record<CriterionGate, string> = {
  minimum_eligibility: "Minimum eligibility",
  shortlist: "Shortlist",
  admission: "Admission",
};

export type Badge = "Stale" | "Not Verified";

/** A criterion shown for reference only (stale or not verified), never used for the tier. */
export interface HistoryRow {
  criterion: AdmissionCriterion;
  badges: Badge[];
  gateLabel: string;
  /** Why it is not used. */
  why: string;
}

export interface CompositeEstimate {
  score: number;
  scale: number;
  /** True when a pool normalisation was replaced by the maximum possible points. */
  upperBound: boolean;
  batch: string;
}

export interface PredictorRow {
  slug: string;
  name: string;
  segment: PredictorSegment;
  programme: string | null;
  tier: Tier;
  reasons: string[];
  admissionBatch: string;
  /** The criterion the tier came from, if any. */
  applied: AdmissionCriterion | null;
  gate: CriterionGate | null;
  gateLabel: string | null;
  /** The batch of the applied figure. */
  batch: string | null;
  /** "2027-29", or "2026-28 figures; 2027-29 policy not yet published". */
  batchLabel: string | null;
  source: CriteriaSource | null;
  retrievedAt: string | null;
  badges: Badge[];
  history: HistoryRow[];
  composite: CompositeEstimate | null;
  /**
   * How far the entered percentiles are from the verified figure that set the tier (a minimum to apply, a
   * shortlist or a past closing percentile). Null for composite cut-offs, a policy with no percentile
   * figure, academic-only results and anything without a verified, current figure.
   */
  gap: GapReport | null;
  otherRules: string[];
  nirfRank: number | null;
  /** Our page for the college (profile or Dubai campus), when there is one. */
  path: string | null;
}

export interface PredictorOutput {
  admissionBatch: string | null;
  asOf: string | null;
  rows: PredictorRow[];
  groups: Record<Tier, PredictorRow[]>;
  /** False when the roster is empty (the data has not landed). */
  available: boolean;
}

export interface PredictorData {
  criteria: AdmissionCriteria[];
  roster: PredictorRosterEntry[];
  /** The date staleness is measured from (YYYY-MM-DD). */
  asOf: string | null;
  /** Profiles for NIRF rank and links; defaults to every MBA profile in the snapshot. */
  profiles?: MbaCollege[];
  /** Composite formulas by slug; defaults to the snapshot's IIM formulas. */
  compositeOf?: (slug: string) => CompositePolicy | undefined;
  nirfRankOf?: (entry: PredictorRosterEntry, criteria: AdmissionCriteria | undefined) => number | null;
}

export const SNAPSHOT_PREDICTOR_DATA: PredictorData = {
  criteria: MBA_SNAPSHOT.admissionCriteria ?? [],
  roster: MBA_SNAPSHOT.predictorRoster ?? [],
  asOf: MBA_SNAPSHOT.verificationAsOf ?? null,
};

// ── Helpers ──────────────────────────────────────────────────────────────────

const round2 = (n: number) => Math.round(n * 100) / 100;
const fmt = (n: number) => String(round2(n));
const startYear = (batch: string) => Number(/^(\d{4})/.exec(batch)?.[1] ?? NaN);
const dayNumber = (iso: string) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86400000);

/** Stale: a batch more than two years before the admission batch, or a read older than staleAfterDays. */
export function isStaleCriterion(c: AdmissionCriterion, file: Pick<AdmissionCriteria, "admissionBatch" | "staleAfterDays">, asOf: string | null): boolean {
  if (startYear(c.batch) < startYear(file.admissionBatch) - 2) return true;
  if (asOf && /^\d{4}-\d{2}-\d{2}$/.test(c.source.retrievedAt)) {
    return dayNumber(asOf) - dayNumber(c.source.retrievedAt) > file.staleAfterDays;
  }
  return false;
}

/** "2026-28 figures; 2027-29 policy not yet published" when the figure is from an older batch. */
export function batchLabelFor(c: AdmissionCriterion, admissionBatch: string): string {
  if (c.batch === admissionBatch) return c.batch;
  if (c.gate === "minimum_eligibility") return `${c.batch} figures; ${admissionBatch} policy not yet published`;
  return `${c.batch} figures (last published; figures move every year)`;
}

const SECTIONS: ["overall" | "varc" | "dilr" | "qa", string][] = [
  ["overall", "overall"],
  ["varc", "VARC"],
  ["dilr", "DILR"],
  ["qa", "QA"],
];

/**
 * The row of a group that applies to this profile: category exact, else "All"
 * (a General row never applies to a reserved category); PwD exact, else rows
 * that apply whatever the PwD status; gender exact, else rows for every gender;
 * work experience by pickByWorkEx.
 */
export function matchCriterion(rows: AdmissionCriterion[], p: Pick<PredictorProfile, "category" | "pwd" | "gender" | "workexMonths">): AdmissionCriterion | null {
  const byPwd = (list: AdmissionCriterion[]) => {
    const exact = list.filter((r) => r.pwd === p.pwd);
    return exact.length ? exact : list.filter((r) => r.pwd === null);
  };
  let group = byPwd(rows.filter((r) => r.category === p.category));
  if (group.length === 0) group = byPwd(rows.filter((r) => r.category === "All"));
  const exactGender = p.gender ? group.filter((r) => r.gender === p.gender) : [];
  const g = exactGender.length ? exactGender : group.filter((r) => r.gender === null);
  return pickByWorkEx(g, p.workexMonths);
}

/** Why no row applies: the categories the group does publish, in words. */
function noRowReason(rows: AdmissionCriterion[], p: PredictorProfile, name: string, batch: string): string {
  const label = `${p.category}${p.pwd ? " (PwD)" : ""}`;
  const genders = [...new Set(rows.filter((r) => r.category === p.category || r.category === "All").map((r) => r.gender))];
  if (!p.gender && genders.length > 0 && genders.every((g) => g !== null)) {
    return `${name} ${batch}: the published figures differ by gender. Choose your gender to check them.`;
  }
  const months = rows
    .filter((r) => (r.category === p.category || r.category === "All") && r.minWorkExMonths != null && (r.gender === p.gender || r.gender === null))
    .map((r) => r.minWorkExMonths as number);
  if (months.length) {
    return `${name} ${batch}: the published figure for ${label} applies only with at least ${Math.min(...months)} months of work experience.`;
  }
  const cats = [...new Set(rows.map((r) => r.category))];
  return `${name} ${batch}: no figure is published for ${label} (published for ${cats.join(", ")}).`;
}

type Group = "minimum" | "figure" | "composite" | "none";
const groupOf = (c: AdmissionCriterion): Group =>
  c.kind === "composite_cutoff"
    ? "composite"
    : c.kind === "none"
      ? "none"
      : c.kind === "past_closing_percentile" || c.gate !== "minimum_eligibility"
        ? "figure"
        : "minimum";

/** The latest batch's rows of one group. */
function latestOf(rows: AdmissionCriterion[]): AdmissionCriterion[] {
  if (rows.length === 0) return [];
  const latest = rows.map((r) => r.batch).sort().pop()!;
  return rows.filter((r) => r.batch === latest);
}

/** Reserved-graduation % applies to these categories (from the college's own rule text; SC/ST/PwD when it does not say). */
function reservedApplies(rules: string[], p: PredictorProfile): boolean {
  const text = rules.find((r) => /applies to|reserved figure/i.test(r));
  if (!text) return p.category === "SC" || p.category === "ST" || p.pwd;
  const has = (re: RegExp) => re.test(text);
  if (p.pwd && has(/\bPw?B?D\b|\bPD\b|\bPC\b/)) return true;
  const map: Record<MbaCategory, RegExp> = {
    General: /$^/,
    EWS: /\bEWS\b/,
    "NC-OBC": /\b(NC-OBC|OBC-NC|OBC)\b/,
    SC: /\bSC\b/,
    ST: /\bST\b/,
  };
  return has(map[p.category]);
}

/** SC/ST need only pass marks (FMS-style "SC/ST: pass marks"). */
const passMarksOnly = (rules: string[], p: PredictorProfile) =>
  (p.category === "SC" || p.category === "ST") && rules.some((r) => /SC\s*\/\s*ST[^.;]*pass marks/i.test(r));

/** A rule that needs a 4-year bachelor's (or a qualifying master's): VGSoM-style. */
export const needsFourYearDegree = (rules: string[]) =>
  rules.some((r) => /at least 4 years|minimum 4[- ]year|4-year (bachelor|degree)/i.test(r) && /not eligible|3-year/i.test(r));

function toCallProfile(p: PredictorProfile): Profile | null {
  if (p.class10 === null || p.class12 === null || p.graduationPct === null || !p.gender || !p.stream) return null;
  return {
    overall: p.overall,
    varc: p.varc,
    dilr: p.dilr,
    qa: p.qa,
    category: p.category,
    pwd: p.pwd,
    gender: p.gender,
    class10: p.class10,
    class12: p.class12,
    graduation: p.graduationPct,
    discipline: p.stream,
    workexMonths: p.workexMonths,
  };
}

function estimateComposite(policy: CompositePolicy | undefined, p: PredictorProfile): CompositeEstimate | null {
  const profile = toCallProfile(p);
  if (!policy || !profile) return null;
  const r = evaluateComposite(policy, profile);
  if (r.kind !== "full") return null;
  return { score: r.score, scale: r.scale, upperBound: r.assumesMaximum, batch: policy.policyBatch };
}

const compositeText = (e: CompositeEstimate) =>
  `Estimated composite from its ${e.batch} formula: ${fmt(e.score)} of ${fmt(e.scale)}${e.upperBound ? " (an upper bound: the pool-normalised part is taken at its maximum)" : ""}.`;

// ── One college ─────────────────────────────────────────────────────────────

function sourceTitle(s: CriteriaSource) {
  return s.title;
}

/** P against figure F: SAFER at F + margin with sectionals met, TARGET from F, DREAM below. */
function tierAgainst(p: number, f: number, margin: number, sectionalsMet: boolean): "SAFER" | "TARGET" | "DREAM" {
  if (p < f) return "DREAM";
  if (p >= f + margin && sectionalsMet) return "SAFER";
  return "TARGET";
}

/** What a row without an applied figure shows in its gate column. */
export const NO_FIGURE_LABEL = {
  noCutoff: "No published cut-off",
  notVerified: "Not verified",
  excluded: "Not applicable",
  international: "Own admission process",
  staleOnly: "Only a stale figure",
} as const;

function evaluateCollege(
  entry: PredictorRosterEntry,
  c: AdmissionCriteria | undefined,
  p: PredictorProfile,
  data: PredictorData,
  admissionBatch: string | null,
  displayName: string | null,
): Omit<PredictorRow, "nirfRank" | "path"> {
  const segment = c?.segment ?? entry.segment;
  const batch = c?.admissionBatch ?? admissionBatch ?? "";
  const base: Omit<PredictorRow, "nirfRank" | "path"> = {
    slug: entry.slug,
    name: displayName ?? c?.name ?? entry.slug,
    segment,
    programme: c?.programme ?? null,
    tier: "NOT_VERIFIED",
    reasons: [],
    admissionBatch: batch,
    applied: null,
    gate: null,
    gateLabel: null,
    batch: null,
    batchLabel: batch || null,
    source: c?.acceptsCatSource ?? c?.academicMinimums?.source ?? null,
    retrievedAt: (c?.acceptsCatSource ?? c?.academicMinimums?.source)?.retrievedAt ?? null,
    badges: [],
    history: [],
    composite: null,
    gap: null,
    otherRules: c?.academicMinimums?.otherRules ?? [],
  };
  const done = (tier: Tier, reasons: string[], extra: Partial<PredictorRow> = {}) => ({ ...base, ...extra, tier, reasons: [...reasons, ...(extra.reasons ?? [])] });

  // History: unverified or stale criteria, never used for the tier.
  const usable: AdmissionCriterion[] = [];
  for (const r of c?.criteria ?? []) {
    const stale = isStaleCriterion(r, c!, data.asOf);
    const badges: Badge[] = [];
    if (stale) badges.push("Stale");
    if (!r.verified) badges.push("Not Verified");
    if (badges.length === 0) usable.push(r);
    else {
      base.history.push({
        criterion: r,
        badges,
        gateLabel: GATE_LABEL[r.gate],
        why: [
          stale ? `The ${r.batch} figure is too old to compare with ${batch}.` : null,
          !r.verified ? (r.note ?? "Not verified in its official source.") : null,
        ]
          .filter(Boolean)
          .join(" "),
      });
    }
  }

  // International campuses admit through their own process: always their own tier.
  if (segment === "international") {
    const cat =
      c?.acceptsCat === true
        ? `CAT is among the scores it accepts (${sourceTitle(c.acceptsCatSource!)}).`
        : c?.acceptsCat === false
          ? `It does not accept CAT (${sourceTitle(c.acceptsCatSource!)}).`
          : "Its official pages do not state whether CAT is accepted.";
    return done("INTERNATIONAL", [`${base.name} admits through its own process. ${cat}`, ...(c?.noCutoffReason ? [c.noCutoffReason] : [])], {
      badges: c?.acceptsCat === null || !c ? ["Not Verified"] : [],
      gateLabel: NO_FIGURE_LABEL.international,
    });
  }
  const notVerified = { badges: ["Not Verified"] as Badge[], gateLabel: NO_FIGURE_LABEL.notVerified };
  if (!c) return done("NOT_VERIFIED", [`We have not verified this college's ${batch} criteria yet.`], notVerified);
  if (c.acceptsCat === false) return done("EXCLUDED", [`Does not accept CAT for ${batch}.`], { gateLabel: NO_FIGURE_LABEL.excluded });
  if (c.acceptsCat === null) return done("NOT_VERIFIED", [`We have not verified this college's ${batch} criteria yet.`], notVerified);
  const name = base.name;

  // Academic minimums.
  const notes: string[] = [];
  const am = c.academicMinimums;
  if (am) {
    const academicGate: Partial<PredictorRow> = {
      source: am.source,
      retrievedAt: am.source.retrievedAt,
      gate: "minimum_eligibility",
      gateLabel: GATE_LABEL.minimum_eligibility,
    };
    if (p.finalYear && am.finalYearAllowed === false) {
      return done("BELOW_MINIMUM", [`${name} ${batch}: final-year students cannot apply under its published eligibility (${sourceTitle(am.source)}).`], {
        ...academicGate,
      });
    }
    if (needsFourYearDegree(am.otherRules) && !p.fourYearDegree) {
      const rule = am.otherRules.find((r) => needsFourYearDegree([r]))!;
      return done("BELOW_MINIMUM", [`${name} ${batch}: its published eligibility says "${rule}" You said your degree is not a 4-year degree or a qualifying master's.`], {
        ...academicGate,
      });
    }
    const reserved = am.reservedGraduationPct !== null && reservedApplies(am.otherRules, p);
    const minGrad = passMarksOnly(am.otherRules, p) ? null : reserved ? am.reservedGraduationPct : am.graduationPct;
    if (minGrad !== null) {
      if (p.graduationPct === null) notes.push(`Enter your graduation % to check the ${fmt(minGrad)}% academic minimum.`);
      else if (p.graduationPct < minGrad) {
        return done("BELOW_MINIMUM", [`${name} ${batch}: published graduation minimum is ${fmt(minGrad)}%; you entered ${fmt(p.graduationPct)}%.`], {
          ...academicGate,
        });
      }
    }
  }

  if (c.criteria.length === 0) {
    return done("PROFILE_BASED", [c.noCutoffReason ?? "No cut-off is published.", ...notes], { gateLabel: NO_FIGURE_LABEL.noCutoff });
  }
  if (usable.length === 0) {
    const anyUnverified = c.criteria.some((r) => !r.verified);
    return anyUnverified
      ? done("NOT_VERIFIED", [`We have not verified this college's ${batch} criteria yet.`, ...notes], notVerified)
      : done("PROFILE_BASED", [`${name}'s last published figure is too old to compare with ${batch}; it is shown for reference only.`, ...notes], {
          badges: ["Stale"],
          gateLabel: NO_FIGURE_LABEL.staleOnly,
        });
  }

  const groups: Record<Group, AdmissionCriterion[]> = { minimum: [], figure: [], composite: [], none: [] };
  for (const r of usable) groups[groupOf(r)].push(r);
  const applied = (r: AdmissionCriterion): Partial<PredictorRow> => ({
    applied: r,
    gate: r.gate,
    gateLabel: GATE_LABEL[r.gate],
    batch: r.batch,
    batchLabel: batchLabelFor(r, batch),
    source: r.source,
    retrievedAt: r.source.retrievedAt,
  });
  const isIim = segment === "iim";
  const policy = (data.compositeOf ?? compositeFor)(c.slug);
  const estimate = isIim ? estimateComposite(policy, p) : null;
  const values = { overall: p.overall, varc: p.varc, dilr: p.dilr, qa: p.qa };
  /** The gap to one verified percentile row (category "All" rows apply to everyone, so no group is named). */
  const gapTo = (r: AdmissionCriterion, kind: "minimum" | "shortlist" | "closing"): GapReport =>
    gapReport(r, values, {
      kind,
      batch: r.batch,
      past: r.batch !== batch,
      group: r.category === "All" ? null : `${r.category}${r.pwd ? " (PwD)" : ""}`,
      minWorkExMonths: r.minWorkExMonths ?? null,
    });

  // "none": the institute says no percentile figure applies (IIM Bangalore 2027-29).
  const none = latestOf(groups.none)[0];

  // 1. Minimum eligibility.
  const minRows = latestOf(groups.minimum);
  let minimum: AdmissionCriterion | null = null;
  if (minRows.length) {
    minimum = matchCriterion(minRows, p);
    if (minimum) {
      const failed: string[] = [];
      const missing: string[] = [];
      for (const [key, label] of SECTIONS) {
        const min = minimum[key];
        if (min === null) continue;
        const value = key === "overall" ? p.overall : p[key];
        if (value === null) missing.push(`Enter your ${label} percentile to check the ${fmt(min)} sectional minimum.`);
        else if (value < min) failed.push(`${name} ${minimum.batch}: published minimum is ${fmt(min)} (${label}); you entered ${fmt(value)}.`);
      }
      if (failed.length) return done("BELOW_MINIMUM", [...failed, ...notes], { ...applied(minimum), gap: gapTo(minimum, "minimum") });
      if (missing.length) {
        return done("PROFILE_BASED", [...missing, ...notes], { ...applied(minimum), composite: estimate, gap: gapTo(minimum, "minimum") });
      }
    } else if (!groups.figure.length && !groups.composite.length) {
      return done("PROFILE_BASED", [noRowReason(minRows, p, name, minRows[0].batch), ...notes], { ...applied(minRows[0]), composite: estimate });
    }
  }

  // 2. A shortlist or past closing percentile.
  const figRows = latestOf(groups.figure);
  if (figRows.length) {
    const fig = matchCriterion(figRows, p);
    if (fig && fig.overall !== null) {
      const sectionMisses: string[] = [];
      const sectionUnknown: string[] = [];
      for (const [key, label] of SECTIONS.slice(1)) {
        const min = fig[key];
        if (min === null) continue;
        const v = p[key as "varc" | "dilr" | "qa"];
        if (v === null) sectionUnknown.push(`Enter your ${label} percentile to check the ${fmt(min)} sectional minimum.`);
        else if (v < min) sectionMisses.push(`${label} ${fmt(v)} is below the ${fmt(min)} sectional figure.`);
      }
      const past = fig.kind === "past_closing_percentile" || fig.batch !== batch;
      const what = fig.kind === "past_closing_percentile" ? "closing percentile" : "shortlist percentile";
      const head = `${name}'s ${what} (${GATE_LABEL[fig.gate].toLowerCase()} gate) for ${fig.batch} was ${fmt(fig.overall)}, per ${sourceTitle(fig.source)}${past ? "; figures move every year" : ""}.`;
      const figGap = gapTo(fig, fig.kind === "past_closing_percentile" ? "closing" : "shortlist");
      if (sectionUnknown.length && !sectionMisses.length) return done("PROFILE_BASED", [head, ...sectionUnknown, ...notes], { ...applied(fig), gap: figGap });
      const tier = sectionMisses.length ? "DREAM" : tierAgainst(p.overall, fig.overall, SAFER_MARGIN, true);
      const where =
        tier === "DREAM"
          ? sectionMisses.length && p.overall >= fig.overall
            ? sectionMisses.join(" ")
            : `You entered ${fmt(p.overall)}, below that figure.`
          : tier === "TARGET"
            ? `You entered ${fmt(p.overall)}: at or above it by less than ${SAFER_MARGIN} percentile points.`
            : `You entered ${fmt(p.overall)}: ${SAFER_MARGIN} or more percentile points above it.`;
      return done(tier, [head, where, ...notes], { ...applied(fig), gap: figGap });
    }
    if (!minimum && !groups.composite.length) {
      return done("PROFILE_BASED", [noRowReason(figRows, p, name, figRows[0].batch), ...notes], applied(figRows[0]));
    }
  }

  // 3. A cut-off on the institute's own composite.
  const compRows = latestOf(groups.composite);
  if (compRows.length) {
    const comp = matchCriterion(compRows, p);
    if (comp && comp.value !== null && comp.scale !== null) {
      const own = estimateComposite(policy, p);
      const head = `Published ${comp.metric} cut-off ${fmt(comp.value)} of ${fmt(comp.scale)} (${comp.batch}, ${GATE_LABEL[comp.gate].toLowerCase()} gate), per ${sourceTitle(comp.source)}${comp.batch !== batch ? "; figures move every year" : ""}.`;
      if (own && own.scale === comp.scale) {
        const margin = (SAFER_MARGIN / 100) * comp.scale;
        let tier: Tier = tierAgainst(own.score, comp.value, margin, true);
        if (tier === "SAFER" && own.upperBound) tier = "TARGET";
        return done(tier, [head, compositeText(own), ...notes], { ...applied(comp), composite: own });
      }
      const parts = policy
        ? policy.parts.flatMap((pt) => pt.components.filter((x) => !x.computable).map((x) => x.label))
        : [];
      return done(
        "PROFILE_BASED",
        [`${head.replace(/\.$/, "")}; it depends on parts we can't compute: ${parts.length ? parts.join(", ") : "scores and weights this form does not collect"}.`, ...notes],
        applied(comp),
      );
    }
    if (!minimum) return done("PROFILE_BASED", [noRowReason(compRows, p, name, compRows[0].batch), ...notes], applied(compRows[0]));
  }

  // 4. Only a minimum, met.
  if (minimum) {
    const reasons = isIim
      ? [
          `You meet ${name}'s ${minimum.batch} minimums. IIMs shortlist by a composite score and do not publish the score where calls stop.`,
          ...(estimate ? [compositeText(estimate)] : []),
        ]
      : ["You meet the published minimum to apply; selection above it is by profile, and no shortlist figure is published."];
    return done("PROFILE_BASED", [...reasons, ...notes], { ...applied(minimum), composite: estimate, gap: gapTo(minimum, "minimum") });
  }
  if (none) {
    return done("PROFILE_BASED", [none.note ?? `${name} publishes no percentile figure for ${batch}.`, ...(estimate ? [compositeText(estimate)] : []), ...notes], {
      ...applied(none),
      composite: estimate,
    });
  }
  return done("PROFILE_BASED", [`${name}: no published figure applies to your profile.`, ...notes], { gateLabel: NO_FIGURE_LABEL.noCutoff });
}

// ── Every college ───────────────────────────────────────────────────────────

function defaultNirfRank(profiles: MbaCollege[]) {
  return (entry: PredictorRosterEntry, c: AdmissionCriteria | undefined): number | null => {
    const profile = profiles.find((x) => x.slug === (entry.profileSlug ?? entry.slug));
    if (profile) return nirfFor(profile)?.rank ?? null;
    if (!c) return null;
    return nirfRowFor(MBA_SNAPSHOT, { slug: c.slug, name: c.name, city: null, nirfInstituteId: null })?.rank ?? null;
  };
}

/** Every roster college for this profile, grouped by tier; within a tier by NIRF rank, then name. */
export function predictColleges(p: PredictorProfile, data: PredictorData = SNAPSHOT_PREDICTOR_DATA): PredictorOutput {
  const bySlug = new Map(data.criteria.map((c) => [c.slug, c]));
  const admissionBatch = data.criteria.map((c) => c.admissionBatch).sort().pop() ?? null;
  const profiles = data.profiles ?? ALL_COLLEGES;
  const rankOf = data.nirfRankOf ?? defaultNirfRank(profiles);
  const rows: PredictorRow[] = data.roster.map((entry) => {
    const c = bySlug.get(entry.slug);
    const profileSlug = entry.profileSlug ?? (profiles.some((x) => x.slug === entry.slug) ? entry.slug : null);
    const profile = profileSlug ? profiles.find((x) => x.slug === profileSlug) : undefined;
    const row = evaluateCollege(entry, c, p, data, admissionBatch, profile?.shortName ?? null);
    return {
      ...row,
      nirfRank: rankOf(entry, c),
      path: entry.dubaiSlug ? dubaiCampusPath(entry.dubaiSlug) : profileSlug ? collegePath(profileSlug) : null,
    };
  });
  rows.sort((a, b) => (a.nirfRank ?? Infinity) - (b.nirfRank ?? Infinity) || a.name.localeCompare(b.name));
  const groups = Object.fromEntries(TIER_ORDER.map((t) => [t, rows.filter((r) => r.tier === t)])) as Record<Tier, PredictorRow[]>;
  return { admissionBatch, asOf: data.asOf, rows, groups, available: data.roster.length > 0 };
}

/** Counts per tier, for the share line and analytics (never the student's figures). */
export function tierCounts(out: PredictorOutput): Record<Tier, number> {
  return Object.fromEntries(TIER_ORDER.map((t) => [t, out.groups[t].length])) as Record<Tier, number>;
}

/** The window event pop-ups can listen for when the results render. */
export const PREDICTOR_RESULTS_EVENT = "pc:predictor-results";
export interface PredictorResultsDetail {
  overallPercentile: number;
  counts: Record<Tier, number>;
}
