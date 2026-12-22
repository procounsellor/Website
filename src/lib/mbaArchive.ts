import type { Cutoff, MbaCategory } from "@/api/mba";
import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";
import type { ArchiveBatch, ArchiveCutoff, ArchivedSource, CutoffArchive, NirfEdition, NirfEditionRow } from "@/data/mbaSnapshotTypes";
import { MBA_PATHS, collegeTabPath } from "@/lib/mbaRoutes.mjs";

/**
 * Past years, from the build-time snapshot: NIRF Management editions
 * (rankings/nirf-management-<year>.json) and each IIM's CAT cut-offs batch by
 * batch from 2021-23 (cutoff-archive/<slug>.json). Nothing here is estimated: a
 * batch without an official document stays "not found", and a rank in one
 * edition is matched to the other only by NIRF's own institute ID.
 */

export const NIRF_RANKING_PATH = MBA_PATHS.nirfRanking;
export const PAST_YEARS_PATH = MBA_PATHS.iimCutoffsPastYears;

// ── NIRF Management editions ─────────────────────────────────────────────────

export const NIRF_EDITIONS: NirfEdition[] = MBA_SNAPSHOT.nirfRankings ?? [];
export const NIRF_LATEST: NirfEdition | null = NIRF_EDITIONS[0] ?? null;
export const NIRF_PREVIOUS: NirfEdition | null = NIRF_EDITIONS[1] ?? null;

export type RankingGroup = "IIM" | "IIT" | "Other";

export interface RankingRow extends NirfEditionRow {
  /** Rank in the previous edition for the same NIRF institute ID; null when that edition has no such row. */
  previousRank: number | null;
  /** previousRank − rank: positive = moved up. */
  change: number | null;
  group: RankingGroup;
}

/** IIMs and IITs by the name NIRF prints (IIM Nagpur is printed as plain "Indian Institute of Management"). */
export function rankingGroup(name: string): RankingGroup {
  if (/^Indian Institute of Management\b/i.test(name)) return "IIM";
  if (/^Indian Institute of Technology\b/i.test(name)) return "IIT";
  return "Other";
}

export function rankingRows(latest: NirfEdition | null = NIRF_LATEST, previous: NirfEdition | null = NIRF_PREVIOUS): RankingRow[] {
  if (!latest) return [];
  const before = new Map((previous?.rankings ?? []).map((r) => [r.nirfInstituteId, r.rank]));
  return latest.rankings.map((r) => {
    const previousRank = before.get(r.nirfInstituteId) ?? null;
    return { ...r, previousRank, change: previousRank === null ? null : previousRank - r.rank, group: rankingGroup(r.name) };
  });
}

/** "Rank is for Indian Institute of Technology Delhi as a whole": a parent IIT or university is what NIRF ranks. */
export function parentMatchLabel(row: Pick<NirfEditionRow, "match" | "name">): string | null {
  return row.match === "parent" ? `Rank is for ${row.name} as a whole` : null;
}

export function rankingStates(rows: readonly Pick<NirfEditionRow, "state">[]): string[] {
  return [...new Set(rows.map((r) => r.state))].sort((a, b) => a.localeCompare(b));
}

/** The largest moves between the two editions (institutes in both), biggest first. */
export function biggestMoves(rows: readonly RankingRow[], direction: "up" | "down", count = 5): RankingRow[] {
  return rows
    .filter((r) => r.change !== null && (direction === "up" ? r.change > 0 : r.change < 0))
    .sort((a, b) => (direction === "up" ? b.change! - a.change! : a.change! - b.change!) || a.rank - b.rank)
    .slice(0, count);
}

// ── IIM cut-off archive ──────────────────────────────────────────────────────

export const CUTOFF_ARCHIVE: CutoffArchive[] = MBA_SNAPSHOT.cutoffArchive ?? [];
export const archiveFor = (slug: string): CutoffArchive | undefined => CUTOFF_ARCHIVE.find((a) => a.slug === slug);
/** "/mba-colleges/iim-ahmedabad/cutoff#past-years": an IIM's full past tables. */
export const pastYearsAnchor = (slug: string): string => `${collegeTabPath(slug, "cutoff")}#past-years`;

/** What a threshold cell renders (src/components/mba-public/MbaPublicUi.tsx ThresholdCell). */
export type ArchiveFigures = Pick<Cutoff, "overall" | "varc" | "dilr" | "qa" | "gender" | "minWorkExMonths">;

const GENDER_ORDER = { Male: 0, Female: 1, Transgender: 2 } as const;

export function toFigures(r: ArchiveCutoff): ArchiveFigures {
  return { overall: r.overall, varc: r.varc, dilr: r.dilr, qa: r.qa, gender: r.gender ?? null, minWorkExMonths: r.minWorkExMonths ?? null };
}

/** One batch's rows for a category and PwD status, for one programme (undefined = flagship), all-gender row first. */
export function archiveRecords(batch: ArchiveBatch, category: MbaCategory, pwd: boolean, programCode?: string): ArchiveFigures[] {
  return batch.records
    .filter((r) => r.category === category && (r.pwd === true) === pwd && r.programCode === programCode)
    .sort(
      (a, b) =>
        (a.gender ? GENDER_ORDER[a.gender] : -1) - (b.gender ? GENDER_ORDER[b.gender] : -1) || (a.minWorkExMonths ?? 0) - (b.minWorkExMonths ?? 0),
    )
    .map(toFigures);
}

/** Programme codes in a batch: the flagship (undefined) first, then the others in the order the data lists them. */
export function archiveProgramCodes(batch: ArchiveBatch): (string | undefined)[] {
  const others = [...new Set(batch.records.map((r) => r.programCode).filter((c): c is string => !!c))];
  return batch.records.some((r) => !r.programCode) ? [undefined, ...others] : others;
}

/**
 * The single General figure a trend line can plot for a batch: flagship, non-PwD, the all-gender
 * row (or the men's row where minimums differ by gender), without a work-experience condition.
 * Null when the batch is missing or sets no overall figure (IIM Shillong publishes sectional only).
 */
export function headlineOverall(batch: ArchiveBatch): number | null {
  if (batch.status !== "found") return null;
  const rows = batch.records.filter(
    (r) => r.category === "General" && r.pwd !== true && !r.programCode && !r.minWorkExMonths && (!r.gender || r.gender === "Male") && r.overall !== null,
  );
  const plain = rows.filter((r) => !r.gender);
  const pool = plain.length ? plain : rows;
  return pool.length ? Math.min(...pool.map((r) => r.overall!)) : null;
}

export const isAppliedCutoff = (batch: ArchiveBatch): boolean => batch.cutoffType === "applied_cutoff";
/** "Applied cut-offs" (IIM Bangalore) or "Published minimums" — what every number in the batch is. */
export const cutoffTypeLabel = (batch: ArchiveBatch): string =>
  batch.status !== "found" ? "" : isAppliedCutoff(batch) ? "Applied cut-offs" : "Published minimums";
/** Every batch of the IIM is the same kind (IIM Bangalore: all applied cut-offs). */
export const archiveKind = (a: CutoffArchive): "applied_cutoff" | "published_minimum" =>
  a.batches.some((b) => b.cutoffType === "applied_cutoff") ? "applied_cutoff" : "published_minimum";

export const NOT_FOUND_LABEL = "Not found in official documents";

/** Every official document behind an IIM's archive, deduplicated by URL and title. */
export function archiveSources(a: CutoffArchive): ArchivedSource[] {
  const seen = new Set<string>();
  return a.batches
    .flatMap((b) => [b.source, ...b.extraSources])
    .filter((s): s is ArchivedSource => !!s)
    .filter((s) => {
      const key = `${s.url}|${s.title}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/** Counts across the archive, for the hub's answer and FAQs. */
export function archiveCounts(archives: readonly CutoffArchive[] = CUTOFF_ARCHIVE) {
  const batches = archives.flatMap((a) => a.batches.map((b) => ({ a, b })));
  return {
    total: batches.length,
    found: batches.filter((x) => x.b.status === "found").length,
    missing: batches.filter((x) => x.b.status === "missing"),
    tentative: batches.filter((x) => x.b.tentative),
  };
}

/**
 * How each IIM's headline General figure moved from its first batch to its last, where both are
 * found: { up, down, same } lists of { archive, from, to, fromBatch, toBatch }.
 */
export function headlineMoves(archives: readonly CutoffArchive[] = CUTOFF_ARCHIVE) {
  const out = { up: [] as Move[], down: [] as Move[], same: [] as Move[] };
  for (const a of archives) {
    const first = a.batches[0];
    const last = a.batches[a.batches.length - 1];
    const from = headlineOverall(first);
    const to = headlineOverall(last);
    if (from === null || to === null) continue;
    const move = { archive: a, from, to, fromBatch: first.batch, toBatch: last.batch };
    (to > from ? out.up : to < from ? out.down : out.same).push(move);
  }
  return out;
}

export interface Move {
  archive: CutoffArchive;
  from: number;
  to: number;
  fromBatch: string;
  toBatch: string;
}
