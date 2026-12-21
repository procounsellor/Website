import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";
import { DUBAI_CAMPUSES } from "@/data/dubaiCampuses";
import { dubaiCampusPath } from "@/lib/dubaiCampusRoutes.mjs";
import { collegePath } from "@/lib/mbaRoutes.mjs";
import { formatDay, formatInr, getInstitute } from "@/lib/mbaPublic";

/**
 * One card in the featured-colleges pop-up, built only from bundled verified
 * data: the Dubai campus profiles (src/data/dubaiCampuses.ts), the MBA profile
 * snapshot and the predictor's admission criteria. Nothing is estimated: a
 * figure that is not in the data is null and the card says so.
 */
export interface FeaturedCollege {
  slug: string;
  name: string;
  city: string | null;
  programme: string | null;
  /** As stored, in its own currency ("USD 44,720 in total", "₹25,00,000 total"); null = not published. */
  fee: string | null;
  /** Which year or check date the fee is from ("fees checked 14 Dec 2026", "2026 figure"). */
  feeAsOf: string | null;
  /** From the criteria data: true / false, or null when no official source we read says. */
  acceptsCat: boolean | null;
  /** Our page for the college. */
  path: string | null;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** The card for `slug`, or null when we hold no data for it (the pop-up then skips it). */
export function featuredCollege(slug: string): FeaturedCollege | null {
  const criteria = (MBA_SNAPSHOT.admissionCriteria ?? []).find((c) => c.slug === slug);
  const roster = (MBA_SNAPSHOT.predictorRoster ?? []).find((r) => r.slug === slug);
  const dubai = DUBAI_CAMPUSES.find((c) => c.slug === (roster?.dubaiSlug ?? slug));

  if (dubai) {
    const pg = dubai.programmes.filter((p) => p.level === "PG");
    const programme =
      (criteria && pg.find((p) => norm(p.name) === norm(criteria.programme))) ??
      pg.find((p) => /\bmba\b/i.test(p.name)) ??
      pg[0] ??
      null;
    return {
      slug,
      name: dubai.name,
      city: dubai.city,
      programme: criteria?.programme ?? programme?.name ?? null,
      fee: programme?.fee ?? null,
      feeAsOf: programme?.fee && dubai.checked ? `fees checked ${formatDay(dubai.checked)}` : null,
      acceptsCat: criteria ? criteria.acceptsCat : null,
      path: dubaiCampusPath(dubai.slug),
    };
  }

  const profileSlug = roster?.profileSlug ?? slug;
  const profile = getInstitute(profileSlug);
  if (!profile && !criteria) return null;
  const programs = profile?.programs ?? [];
  const program = (criteria && programs.find((p) => norm(p.name) === norm(criteria.programme))) ?? programs[0] ?? null;
  const acceptsCat =
    criteria ? criteria.acceptsCat : profile?.acceptedExams.includes("cat") ? true : null;
  return {
    slug,
    name: profile?.name ?? criteria!.name,
    city: profile?.city ?? null,
    programme: criteria?.programme ?? program?.name ?? null,
    fee: program?.feeTotal != null ? `${formatInr(program.feeTotal)} total` : null,
    feeAsOf: program?.feeTotal != null && program.feeSource?.year ? `${program.feeSource.year} figure` : null,
    acceptsCat,
    path: profile ? collegePath(profile.slug) : null,
  };
}

/** Cards for `slugs`, in the given order, skipping slugs we have no data for. */
export function featuredColleges(slugs: readonly string[]): FeaturedCollege[] {
  return slugs.map(featuredCollege).filter((c): c is FeaturedCollege => c !== null);
}

export function acceptsCatLabel(v: boolean | null): string {
  if (v === true) return "Accepts CAT";
  if (v === false) return "Does not use CAT";
  return "CAT use not stated by the college";
}
