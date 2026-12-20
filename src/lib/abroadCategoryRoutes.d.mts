/** Types for abroadCategoryRoutes.mjs (plain JS so the Node build scripts can import it too). */
export type AbroadCategorySlug =
  | "undergraduate-universities"
  | "postgraduate-universities"
  | "phd-universities"
  | "diploma-certificate-colleges"
  | "foundation-pathway-programmes"
  | "online-degrees"
  | "start-in-india-programmes"
  | "business-schools"
  | "art-design-schools";
export declare const ABROAD_CATEGORY_SLUGS: readonly AbroadCategorySlug[];
export declare function abroadCategoryPath(slug: AbroadCategorySlug): string;
export declare const ABROAD_CATEGORY_ROUTES: readonly string[];
export declare const ABROAD_CATEGORY_LABELS: Readonly<Record<AbroadCategorySlug, string>>;
