import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";
import { MBA_PATHS, collegeTabPath } from "@/lib/mbaRoutes.mjs";

/**
 * What every MBA page may need to know about past years without loading them:
 * the paths, which IIMs have past batches, which batches are missing. The
 * data itself (NIRF editions, each IIM's batches) is in src/data/mbaArchiveSnapshot.ts,
 * read through src/lib/mbaArchive.ts by the pages that show it.
 */

export const NIRF_RANKING_PATH = MBA_PATHS.nirfRanking;
export const PAST_YEARS_PATH = MBA_PATHS.iimCutoffsPastYears;

const INDEX = MBA_SNAPSHOT.archiveIndex;
/** NIRF editions held, newest first. */
export const NIRF_YEARS: number[] = INDEX?.nirfYears ?? [];
/** The archive's batches, oldest first. */
export const ARCHIVE_BATCH_LIST: string[] = INDEX?.batches ?? [];
export const FIRST_ARCHIVE_BATCH = ARCHIVE_BATCH_LIST[0] ?? "";
export const LAST_ARCHIVE_BATCH = ARCHIVE_BATCH_LIST[ARCHIVE_BATCH_LIST.length - 1] ?? "";

const entry = (slug: string) => (INDEX?.iims ?? []).find((i) => i.slug === slug);
/** The IIM has at least one past batch found in an official document. */
export const hasPastYears = (slug: string): boolean => !!entry(slug);
/** Its batches with no official document ("not found"). */
export const missingPastBatches = (slug: string): string[] => entry(slug)?.missing ?? [];
/** Its past figures are cut-offs it applied (IIM Bangalore), not published minimums. */
export const pastYearsApplied = (slug: string): boolean => entry(slug)?.applied ?? false;
/** "/mba-colleges/iim-ahmedabad/cutoff#past-years": an IIM's full past tables. */
export const pastYearsAnchor = (slug: string): string => `${collegeTabPath(slug, "cutoff")}#past-years`;
