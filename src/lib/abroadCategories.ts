import { ABROAD_UNIVERSITIES, type AbroadUniversity } from "@/data/abroadUniversities";
import { matchesFilter, type RouteFilter } from "@/lib/abroadUniversities";
import { ABROAD_CATEGORY_LABELS, abroadCategoryPath, type AbroadCategorySlug } from "@/lib/abroadCategoryRoutes.mjs";

/**
 * Category pages for the study-abroad university list.
 *
 * Level and route categories come straight from each university's own data
 * (its study levels and ways in), with the same rule as the list's filters:
 * a university listed for "All study levels" counts for undergraduate,
 * postgraduate and PhD. Diplomas count only where a diploma or certificate is
 * listed explicitly.
 *
 * The list has no course or subject data, so the specialist categories are
 * institutions that are themselves business or creative schools: named
 * below, one by one, and never a general university with a business or design
 * department.
 */

export type AbroadCategoryKind = "level" | "route" | "specialist";

export interface AbroadCategory {
  slug: AbroadCategorySlug;
  path: string;
  kind: AbroadCategoryKind;
  /** Card and chip label: "Undergraduate". */
  label: string;
  /** H1: "Undergraduate universities abroad for Indian students". */
  heading: string;
  /** <title> before the brand; at most 46 characters so the branded title fits 60. */
  title: string;
  /** One line under the heading and on the category card. */
  blurb: string;
  /** What the page lists and how the list was made. */
  note: string;
  match: (u: AbroadUniversity) => boolean;
}

const key = (u: Pick<AbroadUniversity, "country" | "slug">) => `${u.country}/${u.slug}`;

/** Institutions whose own name and identity are a business or management school. */
export const BUSINESS_SCHOOL_KEYS: ReadonlySet<string> = new Set([
  "uk/hult-international-business-school",
  "usa/hult-international-business-school-boston",
  "ireland/dublin-business-school",
  "ireland/galway-business-school",
  "australia/kaplan-business-school",
  "uk/sp-jain-london-school-of-management",
  "australia/sp-jain-school-of-global-management",
  "australia/russo-business-school",
  "uk/online-business-school",
  "australia/international-college-of-management-sydney",
  "ireland/shannon-college-of-hotel-management",
  "australia/sydney-institute-of-business-and-technology",
  "usa/fordham-university-gabelli-school-of-business",
  "usa/university-of-denver-colorado-daniel-s-college-of-business-only",
  "usa/new-york-institute-of-technology-school-of-management",
  "usa/university-of-california-riverside-graduate-school-of-business",
]);

/** Specialist art, design, film, media and performing-arts institutions. */
export const ART_DESIGN_SCHOOL_KEYS: ReadonlySet<string> = new Set([
  "usa/savannah-college-of-art-and-design",
  "usa/academy-of-art-university",
  "uk/university-for-the-creative-arts",
  "uk/ravensbourne-university-london",
  "uk/cambridge-school-of-visual-and-performing-arts",
  "usa/new-york-film-academy",
  "australia/australian-performing-arts-conservatory-apac",
  "australia/sae-university-college",
]);

const byFilter = (f: RouteFilter) => (u: AbroadUniversity) => matchesFilter(u, f);

const LEVEL_NOTE =
  "Every university here lists this study level with us; universities that list all study levels are included. Courses, fees and entry requirements differ by course and intake, so a counsellor confirms them before you apply.";

const DEFS: Omit<AbroadCategory, "path" | "label">[] = [
  {
    slug: "undergraduate-universities",
    kind: "level",
    heading: "Undergraduate universities abroad for Indian students",
    title: "Undergraduate Universities Abroad",
    blurb: "Bachelor's degrees after Class 12 in the UK, USA, Australia and Ireland.",
    note: LEVEL_NOTE,
    match: byFilter("Undergraduate"),
  },
  {
    slug: "postgraduate-universities",
    kind: "level",
    heading: "Postgraduate universities abroad for Indian students",
    title: "Master's Universities Abroad (Postgraduate)",
    blurb: "Master's degrees, including MBA and MS, after your bachelor's degree.",
    note: LEVEL_NOTE,
    match: byFilter("Postgraduate"),
  },
  {
    slug: "phd-universities",
    kind: "level",
    heading: "Universities abroad for a PhD",
    title: "PhD Universities Abroad for Indian Students",
    blurb: "Doctoral and research degrees, usually after a master's.",
    note: LEVEL_NOTE,
    match: byFilter("PhD"),
  },
  {
    slug: "diploma-certificate-colleges",
    kind: "level",
    heading: "Diploma and certificate colleges abroad",
    title: "Diploma and Certificate Colleges Abroad",
    blurb: "Shorter diploma and certificate courses, including US community colleges.",
    note: "Only colleges that list a diploma or certificate with us are here. A counsellor confirms the course, its length and what it leads to before you apply.",
    match: (u) => u.levels.includes("Diploma / certificate"),
  },
  {
    slug: "foundation-pathway-programmes",
    kind: "route",
    heading: "Foundation and pathway programmes abroad",
    title: "Foundation and Pathway Programmes Abroad",
    blurb: "A foundation or pathway year first, then the degree at the university.",
    note: "Universities you can enter through a foundation or pathway programme, run by the university or a pathway college. A counsellor confirms which pathway leads to which degree.",
    match: byFilter("pathway"),
  },
  {
    slug: "online-degrees",
    kind: "route",
    heading: "Online degrees from universities abroad",
    title: "Online Degrees from Universities Abroad",
    blurb: "Study a foreign university's programme online, from India.",
    note: "Universities that offer programmes online through us. A counsellor confirms the programme, its recognition and fees before you apply.",
    match: byFilter("online"),
  },
  {
    slug: "start-in-india-programmes",
    kind: "route",
    heading: "Start in India, finish abroad",
    title: "Start in India, Finish Abroad Programmes",
    blurb: "Begin at a college in India, then move to the university abroad to finish.",
    note: "Universities whose programme starts at a college in India. A counsellor confirms the Indian college, the years in each country and the fees.",
    match: byFilter("india"),
  },
  {
    slug: "business-schools",
    kind: "specialist",
    heading: "Business and management schools abroad",
    title: "Business Schools Abroad for Indian Students",
    blurb: "Specialist business, management and hospitality-management schools.",
    note: "Institutions that are themselves business or management schools. Most universities on our list also teach business; filter all universities by level to see them, or ask a counsellor.",
    match: (u) => BUSINESS_SCHOOL_KEYS.has(key(u)),
  },
  {
    slug: "art-design-schools",
    kind: "specialist",
    heading: "Art, design and performing arts schools abroad",
    title: "Art and Design Schools Abroad",
    blurb: "Specialist art, design, film, media and performing-arts institutions.",
    note: "Institutions that specialise in art, design, film, media or the performing arts. Many universities also teach these subjects; ask a counsellor for the course you want.",
    match: (u) => ART_DESIGN_SCHOOL_KEYS.has(key(u)),
  },
];

/**
 * The day the study-abroad university pages (hub, country lists and these
 * category pages) last changed, in their list data (abroadUniversities.ts) or
 * their copy. Shown as dateModified, so the sitemap's lastmod. A test keeps it
 * no older than the last commit to the list data.
 */
export const ABROAD_PAGES_UPDATED = "2026-12-20";

export const ABROAD_CATEGORIES: AbroadCategory[] = DEFS.map((d) => ({
  ...d,
  label: ABROAD_CATEGORY_LABELS[d.slug],
  path: abroadCategoryPath(d.slug),
}));

export function abroadCategoryBySlug(slug: string | undefined): AbroadCategory | undefined {
  return ABROAD_CATEGORIES.find((c) => c.slug === slug);
}

export function abroadCategoryByPath(pathname: string): AbroadCategory | undefined {
  const p = pathname.replace(/\/+$/, "");
  return ABROAD_CATEGORIES.find((c) => c.path === p);
}

/** Universities in a category, from the bundled list. */
export function universitiesInCategory(c: AbroadCategory): AbroadUniversity[] {
  return ABROAD_UNIVERSITIES.filter(c.match);
}
