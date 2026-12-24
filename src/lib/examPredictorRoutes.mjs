/**
 * College predictors built on published cut-offs (src/pages/exam-predictors). Plain JS so
 * scripts/site-routes.mjs (Node) prerenders and lists the same pages the app routes.
 * Each slug has its data in src/data/examPredictors/<slug>.json (exported from
 * procounsel-neet-api) and its copy in src/content/examPredictors.ts.
 */
export const EXAM_PREDICTOR_SLUGS = Object.freeze(["jee-advanced", "clat", "mh-cet-law", "cuet-ug", "cuet-pg", "mah-mba-cet", "xat", "cmat", "nmat", "mat", "gmat"]);

/** "/clat-college-predictor" */
export function examPredictorPath(slug) {
  return `/${slug}-college-predictor`;
}

export const EXAM_PREDICTOR_ROUTES = Object.freeze(EXAM_PREDICTOR_SLUGS.map(examPredictorPath));
