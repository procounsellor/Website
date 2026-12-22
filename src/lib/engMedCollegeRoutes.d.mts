export declare const ENGINEERING_HUB_PATH: "/engineering-colleges";
export declare const MEDICAL_HUB_PATH: "/medical-colleges";

export interface NitInstitute {
  readonly slug: string;
  readonly josaa: string;
}
export interface IitInstitute {
  readonly slug: string;
  readonly josaa: string;
  readonly shortName: string;
  readonly city: string;
  readonly state: string;
}
export interface AiimsInstitute {
  readonly slug: string;
  readonly mcc: string;
  readonly shortName: string;
  readonly city: string;
  readonly state: string;
}

export declare const NIT_INSTITUTES: readonly NitInstitute[];
export declare const IIT_INSTITUTES: readonly IitInstitute[];
export declare const IIT_SLUGS_WITH_CUTOFFS: readonly string[];
export declare const AIIMS_INSTITUTES: readonly AiimsInstitute[];
export declare function engineeringCollegePath(slug: string): string;
export declare function medicalCollegePath(slug: string): string;
export declare const ENG_MED_COLLEGE_ROUTES: readonly string[];
export declare const ENG_MED_NOINDEX_ROUTES: readonly string[];
