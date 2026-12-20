/**
 * Study-abroad university categories: one page per study level or route
 * (undergraduate, postgraduate, PhD, diploma, foundation/pathway, online,
 * start in India) and per kind of specialist school (business, art and design).
 *
 * Plain JS so scripts/site-routes.mjs (Node) can prerender and list the same
 * pages the app routes. Labels, copy and which universities belong are in
 * src/lib/abroadCategories.ts.
 */
export const ABROAD_CATEGORY_SLUGS = Object.freeze([
  "undergraduate-universities",
  "postgraduate-universities",
  "phd-universities",
  "diploma-certificate-colleges",
  "foundation-pathway-programmes",
  "online-degrees",
  "start-in-india-programmes",
  "business-schools",
  "art-design-schools",
]);

/** "/study-abroad/<slug>" */
export function abroadCategoryPath(slug) {
  return `/study-abroad/${slug}`;
}

export const ABROAD_CATEGORY_ROUTES = Object.freeze(ABROAD_CATEGORY_SLUGS.map(abroadCategoryPath));

/** Short labels, for links from pages that must not load the university list. */
export const ABROAD_CATEGORY_LABELS = Object.freeze({
  "undergraduate-universities": "Undergraduate (bachelor's)",
  "postgraduate-universities": "Postgraduate (master's)",
  "phd-universities": "PhD and research",
  "diploma-certificate-colleges": "Diploma and certificate",
  "foundation-pathway-programmes": "Foundation and pathway",
  "online-degrees": "Online degrees",
  "start-in-india-programmes": "Start in India",
  "business-schools": "Business and management schools",
  "art-design-schools": "Art, design and performing arts",
});
