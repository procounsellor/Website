/**
 * Types for `generate-mba-snapshot.mjs`, so the generator's tests can import it
 * (same reason as site-routes.d.mts). Only what a TypeScript caller uses.
 */
import type { MbaSnapshot } from "../src/data/mbaSnapshot";
import type {
  AdmissionCriteria,
  CapCutoffs,
  CapMeta,
  CatCutoffSet,
  CompositePolicy,
  CutoffArchive,
  ExamInfo,
  MbaArchiveSnapshot,
  MbaCollege,
  NirfEdition,
  PredictorRosterEntry,
  PyqPaper,
  SpecialisationListing,
} from "../src/data/mbaSnapshotTypes";

export declare const FRESHNESS_NOTE: string;
export declare function stripQuotes<T>(value: T): T;
/** data/mba/programs/<slug>.json → one IIM (quotes stripped); throws when invalid. */
export declare function buildInstitute(raw: unknown, expectedSlug?: string): MbaSnapshot["institutes"][number];
export declare function buildCollege(raw: unknown, expectedSlug?: string): MbaCollege;
export declare function buildExamInfo(raw: unknown, expectedId?: string): ExamInfo;
export declare function buildCatCutoffSet(raw: unknown, expectedSlug?: string): Omit<CatCutoffSet, "profileSlug">;
export declare const EXCLUDED_CUTOFF_SETS: Map<string, string>;
export declare function buildSpecialisationListings(
  raw: unknown,
  profiles?: { slug: string; name: string; shortName: string }[],
): SpecialisationListing[];
export declare function buildPyqPaper(raw: unknown, expectedId?: string): PyqPaper;
export declare function buildCapCutoffs(raw: unknown): { meta: CapMeta; rows: CapCutoffs["rows"] };
export declare function buildNirfEdition(raw: unknown, expectedFile?: string, profileSlugs?: Set<string>): NirfEdition;
export declare const ARCHIVE_BATCHES: string[];
export declare function buildCutoffArchive(raw: unknown, expectedSlug?: string): CutoffArchive;
export declare function buildCompositePolicy(raw: unknown, expectedSlug?: string): CompositePolicy;
export declare function buildMbaSnapshot(raw: {
  catExam: unknown;
  programs: { slug: string; data: unknown }[];
  colleges?: { slug: string; data: unknown }[];
  exams?: { slug: string; data: unknown }[];
  catCutoffs?: { slug: string; data: unknown }[];
  catCutoffIndex?: unknown;
  capCutoffs?: unknown;
  nirf?: unknown;
  nirfEditions?: { slug: string; data: unknown }[];
  cutoffArchives?: { slug: string; data: unknown }[];
  specialisations?: unknown;
  pyqPapers?: { slug: string; data: unknown }[];
  composite?: { slug: string; data: unknown }[];
  admissionCriteria?: { slug: string; data: unknown }[];
  predictorRoster?: unknown;
  /** The generation date staleness is measured from (YYYY-MM-DD); defaults to today. */
  asOf?: string;
}): MbaSnapshot & MbaArchiveSnapshot;
export declare function buildAdmissionCriteria(raw: unknown, expectedSlug?: string): AdmissionCriteria;
export declare function buildPredictorRoster(raw: unknown): PredictorRosterEntry[];
export declare function isStaleRead(retrievedAt: string, days: number, asOf: string): boolean;
export declare function renderArchiveModule(archive: MbaArchiveSnapshot): string;
export declare function renderSnapshotModule(snapshot: MbaSnapshot): string;
export declare function main(options?: {
  dataDir?: string;
  tsPath?: string;
  routesPath?: string;
  capPath?: string;
  archivePath?: string;
}): Promise<{ written: boolean; snapshot?: MbaSnapshot; routes?: string[] }>;
