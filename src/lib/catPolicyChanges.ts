import type { Cutoff, MbaCategory, OfficialSource } from "@/api/mba";
import type { CompositePolicy, MbaCollege } from "@/data/mbaSnapshotTypes";
import {
  INSTITUTES_ON_LATEST_BATCH,
  INSTITUTES_WITH_LATEST_POLICY,
  LATEST_POLICY_BATCH,
  LATEST_POLICY_SETS_NO_MINIMUM,
  MBA_INSTITUTES,
  PREVIOUS_POLICY_BATCH,
  catYearForBatch,
  describeMinimum,
  previousHeldBatch,
  programsWithCutoffs,
  recordAudience,
  setsNoMinimum,
  thresholdRows,
} from "@/lib/mbaPublic";
import { noMinimumSentence } from "@/lib/mbaCollegeText";
import { STATUS_LABEL, compositeFor, weightLabel } from "@/lib/iimCallPredictor";

/**
 * What changed for CAT 2026 admissions (the 2027-29 batch) against the batch
 * before, IIM by IIM, for /mba-resources/cat-2026-admission-changes and the
 * "What's New" box. Everything is worked out from the bundled snapshot:
 *
 * - Minimums are compared only when the snapshot holds both batches for a
 *   programme (IIM Bangalore today). Where it holds only the latest batch, the
 *   page shows the latest figures and says no comparison is made, unless the
 *   record's own note says the minimums are unchanged from the batch before
 *   (IIM Indore, IIM Lucknow), which is then repeated.
 * - The snapshot holds one shortlisting formula per IIM (the latest it has), so
 *   formula weights are shown, never compared.
 * - Which batch each IIM's figures come from reuses the lists in lib/mbaPublic
 *   (INSTITUTES_WITH_LATEST_POLICY and friends) and the formula labels of the
 *   IIM call predictor (STATUS_LABEL), so every page agrees.
 */

/** Where an IIM stands for the latest batch. */
export type PolicyState =
  /** Latest-batch policy with minimum percentiles in the data. */
  | "latest"
  /** Latest-batch policy that sets no CAT percentile minimum (IIM Bangalore 2027-29). */
  | "latest-no-minimum"
  /** Latest-batch policy (its shortlisting formula) is in the data, its minimums are not. */
  | "latest-minimums-pending"
  /** No latest-batch policy in the data: the previous batch's is used. */
  | "previous";

export const POLICY_STATE_LABEL: Record<PolicyState, string> = {
  latest: `${LATEST_POLICY_BATCH} published`,
  "latest-no-minimum": `${LATEST_POLICY_BATCH} published (no percentile minimum)`,
  "latest-minimums-pending": `${LATEST_POLICY_BATCH} published, minimums not yet in our data`,
  previous: `Still ${PREVIOUS_POLICY_BATCH} (${LATEST_POLICY_BATCH} not published)`,
};

export type MinimumField = "overall" | "varc" | "dilr" | "qa";
const FIELDS: MinimumField[] = ["overall", "varc", "dilr", "qa"];
export const FIELD_LABEL: Record<MinimumField, string> = { overall: "Overall", varc: "VARC", dilr: "DILR", qa: "QA" };

/** One minimum that differs between the two batches. */
export interface MinimumChange {
  programCode: string;
  /** "General", "SC, PwD", "General, Female". */
  group: string;
  field: MinimumField;
  from: number | null;
  to: number | null;
}

/** One group's minimums in the previous batch, against a latest policy that sets none. */
export interface RemovedMinimum {
  programCode: string;
  group: string;
  previous: string;
}

export type MinimumComparison =
  /** Both batches held and some figure differs. */
  | { kind: "changed"; changes: MinimumChange[] }
  /** Both batches held and every figure is the same. */
  | { kind: "same" }
  /** Only the latest batch held, and its record says the minimums are unchanged from the previous one. */
  | { kind: "unchanged-per-policy"; note: string }
  /** The latest policy sets no CAT percentile minimum; these were the previous batch's. */
  | { kind: "removed"; previous: RemovedMinimum[] }
  /** Only the latest batch held: shown, not compared. */
  | { kind: "latest-only" }
  /** No latest-batch minimums in the data. */
  | { kind: "none" };

export interface InstituteChange {
  inst: MbaCollege;
  state: PolicyState;
  minimums: MinimumComparison;
  /** "95 overall and 85 in each section" for General, non-PwD under the minimums the tools use. */
  generalMinimum: string | null;
  /** The batch those minimums come from. */
  minimumsBatch: string | null;
  /** The shortlisting formula the data holds (latest it has), if any. */
  composite: CompositePolicy | undefined;
  /** The latest-batch document, when the data has one. */
  latestSource: OfficialSource | null;
  /** The document the tools use for this IIM (latest-batch one, else the previous batch's). */
  source: OfficialSource | null;
  /** The batch that document is for. */
  sourceBatch: string | null;
  /** The day that document was checked (YYYY-MM-DD), from the data. */
  checkedOn: string | null;
}

const latestBatchOf = (records: readonly Cutoff[]): string | null => [...new Set(records.map((c) => c.policyBatch))].sort().pop() ?? null;

const groupLabel = (c: Pick<Cutoff, "category" | "pwd" | "gender" | "minWorkExMonths">): string => {
  const who = [c.category as MbaCategory | string, ...(c.pwd ? ["PwD"] : [])].join(", ");
  return c.gender || c.minWorkExMonths ? `${who}, ${recordAudience(c)}` : who;
};
const groupKey = (c: Cutoff) => [c.programCode, c.category, c.pwd, c.gender ?? "", c.minWorkExMonths ?? 0].join("|");

/** The note phrase that records unchanged minimums ("... unchanged from the 2026-28 policy"). */
const UNCHANGED_NOTE = /\bunchanged from the (\d{4}-\d{2}) policy\b/i;

function compareMinimums(inst: MbaCollege): MinimumComparison {
  const latest = inst.cutoffs.filter((c) => c.policyBatch === LATEST_POLICY_BATCH);
  if (latest.length === 0) return { kind: "none" };
  const codes = programsWithCutoffs(inst);
  const changes: MinimumChange[] = [];
  const removed: RemovedMinimum[] = [];
  let compared = false;
  for (const code of codes) {
    const now = latest.filter((c) => c.programCode === code);
    const prevBatch = previousHeldBatch(inst, code);
    if (now.length === 0 || prevBatch !== PREVIOUS_POLICY_BATCH) continue;
    const before = inst.cutoffs.filter((c) => c.programCode === code && c.policyBatch === prevBatch);
    compared = true;
    if (setsNoMinimum(now)) {
      for (const c of before) removed.push({ programCode: code, group: groupLabel(c), previous: describeMinimum([c]) ?? "no CAT percentile minimum" });
      continue;
    }
    const byKey = new Map(now.map((c) => [groupKey(c), c]));
    for (const b of before) {
      const n = byKey.get(groupKey(b));
      if (!n) continue;
      for (const f of FIELDS) if (b[f] !== n[f]) changes.push({ programCode: code, group: groupLabel(b), field: f, from: b[f], to: n[f] });
    }
  }
  if (removed.length) return { kind: "removed", previous: removed };
  if (compared) return changes.length ? { kind: "changed", changes } : { kind: "same" };
  const note = latest.map((c) => c.notes ?? "").find((n) => UNCHANGED_NOTE.exec(n)?.[1] === PREVIOUS_POLICY_BATCH);
  return note ? { kind: "unchanged-per-policy", note } : { kind: "latest-only" };
}

function stateOf(inst: MbaCollege): PolicyState {
  const is = (list: readonly MbaCollege[]) => list.some((i) => i.slug === inst.slug);
  if (is(INSTITUTES_ON_LATEST_BATCH)) return "latest";
  if (is(LATEST_POLICY_SETS_NO_MINIMUM)) return "latest-no-minimum";
  if (is(INSTITUTES_WITH_LATEST_POLICY)) return "latest-minimums-pending";
  return "previous";
}

export function instituteChange(inst: MbaCollege): InstituteChange {
  const state = stateOf(inst);
  const composite = compositeFor(inst.slug);
  const code = programsWithCutoffs(inst)[0];
  const general = code ? thresholdRows(inst, "General", false).find((r) => r.programCode === code) : undefined;
  const latestCutoff = inst.cutoffs.find((c) => c.policyBatch === LATEST_POLICY_BATCH);
  const latestSource =
    latestCutoff?.source ?? (composite && composite.policyBatch === LATEST_POLICY_BATCH ? composite.source : null);
  // The minimums the tools use: the latest batch held, except a latest batch that sets none (then last year's, labelled).
  const usedBatch = general ? (setsNoMinimum(general.records) ? null : general.policyBatch) : null;
  const source = latestSource ?? composite?.source ?? general?.source ?? null;
  return {
    inst,
    state,
    minimums: compareMinimums(inst),
    generalMinimum: general && usedBatch ? describeMinimum(general.records) : null,
    minimumsBatch: usedBatch ?? (code ? latestBatchOf(inst.cutoffs.filter((c) => c.programCode === code)) : null),
    composite,
    latestSource,
    source,
    sourceBatch: latestSource ? LATEST_POLICY_BATCH : (composite?.policyBatch ?? general?.policyBatch ?? null),
    // For an IIM still on the previous batch, the day its admissions page was last checked for a newer policy.
    checkedOn: (state === "previous" ? composite?.source.retrievedAt : null) ?? source?.retrievedAt ?? null,
  };
}

/** Every IIM, in the snapshot's order (by name). */
export const INSTITUTE_CHANGES: InstituteChange[] = MBA_INSTITUTES.map(instituteChange);

export const changesInState = (state: PolicyState): InstituteChange[] => INSTITUTE_CHANGES.filter((c) => c.state === state);

/** IIMs whose latest-batch policy is in the data (any state but "previous"). */
export const PUBLISHED_CHANGES = INSTITUTE_CHANGES.filter((c) => c.state !== "previous");

/** "Overall 85 → none" / "VARC 80 → 85". */
export const changePhrase = (c: MinimumChange): string =>
  `${FIELD_LABEL[c.field]} ${c.from ?? "none"} → ${c.to ?? "none"}`;

/** The shortlisting formula in one line: "CAT 2026 total percentile 65% + Application rating (AR) 35%". */
export function formulaLine(c: CompositePolicy | undefined): string | null {
  if (!c || c.parts.length === 0) return null;
  return c.parts.map((p) => `${p.label} ${weightLabel(c, p)}`).join(" + ");
}

/** The formula label the IIM call predictor shows ("2027-29 policy", "2026-28 policy (2027-29 not yet published)"). */
export const formulaStatus = (c: InstituteChange): string => (c.composite ? STATUS_LABEL[c.composite.status] : "Not checked");

/**
 * One plain sentence per IIM on what the data shows changed, for the page and its FAQ.
 * Never more than the data holds.
 */
export function changeSummary(c: InstituteChange): string {
  const name = c.inst.shortName;
  const m = c.minimums;
  switch (c.state) {
    case "latest-no-minimum":
      return (
        noMinimumSentence(c.inst) ??
        `${name}'s ${LATEST_POLICY_BATCH} policy sets no CAT percentile minimum.`
      );
    case "latest":
      if (m.kind === "changed") {
        const general = m.changes.filter((x) => x.group === "General");
        const shown = (general.length ? general : m.changes).slice(0, 4).map(changePhrase).join(", ");
        return `${name}'s ${LATEST_POLICY_BATCH} policy changes ${m.changes.length} minimum figure${m.changes.length === 1 ? "" : "s"} from ${PREVIOUS_POLICY_BATCH}${general.length ? " (General: " : " ("}${shown}).`;
      }
      if (m.kind === "same" || m.kind === "unchanged-per-policy")
        return `${name}'s ${LATEST_POLICY_BATCH} minimums are unchanged from ${PREVIOUS_POLICY_BATCH}${c.generalMinimum ? `: ${c.generalMinimum} for General, non-PwD candidates` : ""}.`;
      return `${name} has published its ${LATEST_POLICY_BATCH} policy${c.generalMinimum ? `: ${c.generalMinimum} for General, non-PwD candidates` : ""}. We do not hold its ${PREVIOUS_POLICY_BATCH} minimums, so no change is claimed.`;
    case "latest-minimums-pending":
      return `${name} has published its ${LATEST_POLICY_BATCH} shortlisting formula, but its CAT ${catYearForBatch(LATEST_POLICY_BATCH)} minimums are not in our data yet, so the tools use its ${PREVIOUS_POLICY_BATCH} minimums.`;
    case "previous":
      return `${name} had not published a ${LATEST_POLICY_BATCH} policy when we last checked; the tools use its ${PREVIOUS_POLICY_BATCH} policy.`;
  }
}
