import type { MbaCategory, MbaGender } from "@/api/mba";
import type { EligibilityDraft } from "@/lib/mbaEligibilityInput";

/**
 * The profile fields CAT College Predictor 2.0 adds to the IIM eligibility form:
 * academics (graduation as a percentage or a CGPA with an explicit conversion),
 * final-year status, stream and degree length, and Class 10 / 12 for the IIM
 * composite estimate. Kept as typed strings, like the eligibility draft.
 *
 * CGPA is never converted silently: the student either types their university's
 * own multiplication factor or explicitly picks the CBSE-style ×9.5 formula, and
 * the result always says which conversion was used.
 */

export type Stream = "engineering" | "commerce" | "science" | "arts" | "other";

export const STREAMS: { value: Stream; label: string }[] = [
  { value: "engineering", label: "Engineering / Technology" },
  { value: "commerce", label: "Commerce / Finance / Economics" },
  { value: "science", label: "Science / Mathematics / Statistics" },
  { value: "arts", label: "Arts / Humanities / Social sciences" },
  { value: "other", label: "Other (BBA, law, medicine, ...)" },
];

/** Same bounds as the eligibility form's work experience. */
export const MAX_PROFILE_WORK_EX = 600;
/** The CBSE-style factor, used only when the student picks it. */
export const CBSE_FACTOR = 9.5;

export type GradMode = "percent" | "cgpa";
/** "university": the student's own factor; "cbse": ×9.5, picked explicitly; "": not chosen yet. */
export type CgpaConversion = "" | "university" | "cbse";

export interface ProfileExtrasDraft {
  gradMode: GradMode;
  /** Graduation % (gradMode "percent"). */
  graduation: string;
  /** CGPA on a 10-point scale (gradMode "cgpa"). */
  cgpa: string;
  conversion: CgpaConversion;
  /** The university's own multiplication factor (conversion "university"). */
  factor: string;
  finalYear: boolean;
  stream: Stream | "";
  /** A bachelor's of at least 4 years (B.Tech, B.Pharm, a 5-year dual degree) or a qualifying master's. */
  fourYearDegree: boolean;
  class10: string;
  class12: string;
}

export const EMPTY_PROFILE_EXTRAS: ProfileExtrasDraft = {
  gradMode: "percent",
  graduation: "",
  cgpa: "",
  conversion: "",
  factor: "",
  finalYear: false,
  stream: "",
  fourYearDegree: false,
  class10: "",
  class12: "",
};

export type ProfileExtrasErrors = Partial<
  Record<"graduation" | "cgpa" | "conversion" | "factor" | "class10" | "class12" | "overall" | "varc" | "dilr" | "qa" | "workExMonths", string>
>;

/** The whole profile the predictor reads. */
export interface PredictorProfile {
  overall: number;
  varc: number | null;
  dilr: number | null;
  qa: number | null;
  category: MbaCategory;
  pwd: boolean;
  /** null when the student prefers not to say. */
  gender: MbaGender | null;
  workexMonths: number;
  class10: number | null;
  class12: number | null;
  /** Graduation % (to date, for a final-year student); null when not entered. */
  graduationPct: number | null;
  /** How the graduation % was obtained, shown with the result. */
  graduationBasis: string | null;
  finalYear: boolean;
  stream: Stream | null;
  fourYearDegree: boolean;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * A percentile or percentage as typed. Accepts "99.", ".5" and "99.99"; rejects
 * anything that is not a number, has more than 2 decimals, or is outside 0-100.
 */
export function parseDecimal(
  raw: string,
  { label, required = false, max = 100 }: { label: string; required?: boolean; max?: number },
): { value: number | null; error?: string } {
  const t = (raw ?? "").trim();
  if (!t) return required ? { value: null, error: `Enter your ${label}.` } : { value: null };
  if (/^-/.test(t) && /^-\d*\.?\d*$/.test(t) && /\d/.test(t)) return { value: null, error: `${cap(label)} cannot be below 0.` };
  if (!/^\d*\.?\d*$/.test(t) || !/\d/.test(t)) return { value: null, error: `${cap(label)} must be a number, like 96.45.` };
  const decimals = t.includes(".") ? t.split(".")[1].length : 0;
  if (decimals > 2) return { value: null, error: `${cap(label)} can have at most 2 decimal places.` };
  const value = Number(t.endsWith(".") ? t.slice(0, -1) : t);
  if (!Number.isFinite(value)) return { value: null, error: `${cap(label)} must be a number, like 96.45.` };
  if (value > max) return { value: null, error: `${cap(label)} must be between 0 and ${max}.` };
  return { value };
}

/** Whole months 0-600; blank counts as 0 (no work experience). */
export function parseWorkEx(raw: string): { value: number; error?: string } {
  const t = (raw ?? "").trim();
  if (!t) return { value: 0 };
  if (!/^\d+$/.test(t) || Number(t) > MAX_PROFILE_WORK_EX) {
    return { value: 0, error: `Work experience must be whole months between 0 and ${MAX_PROFILE_WORK_EX}.` };
  }
  return { value: Number(t) };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Graduation % from the draft. CGPA needs an explicit conversion: the
 * university's own factor, or the CBSE-style ×9.5 when the student picks it.
 */
export function graduationFrom(d: ProfileExtrasDraft): {
  pct: number | null;
  basis: string | null;
  errors: ProfileExtrasErrors;
} {
  const errors: ProfileExtrasErrors = {};
  const toDate = d.finalYear ? " to date" : "";
  if (d.gradMode === "percent") {
    const r = parseDecimal(d.graduation, { label: "graduation %" });
    if (r.error) errors.graduation = r.error;
    return { pct: r.value, basis: r.value === null ? null : `Graduation ${r.value}%${toDate}, as entered`, errors };
  }
  const g = parseDecimal(d.cgpa, { label: "CGPA", max: 10 });
  if (g.error) errors.cgpa = g.error;
  if (g.value === null) return { pct: null, basis: null, errors };
  let factor: number | null = null;
  let how = "";
  if (d.conversion === "cbse") {
    factor = CBSE_FACTOR;
    how = "CBSE-style formula, chosen by you";
  } else if (d.conversion === "university") {
    const f = parseDecimal(d.factor, { label: "conversion factor", max: 10 });
    if (f.error) errors.factor = f.error;
    else if (f.value === null || f.value <= 0) errors.factor = "Enter the factor your university multiplies CGPA by (for example 10).";
    else factor = f.value;
    how = "your university's factor";
  } else {
    errors.conversion = "Choose how to convert your CGPA: your university's own factor, or the CBSE-style ×9.5.";
  }
  if (factor === null) return { pct: null, basis: null, errors };
  const pct = round2(g.value * factor);
  if (pct > 100) {
    errors.factor = `CGPA ${g.value} × ${factor} is above 100%. Check the factor.`;
    return { pct: null, basis: null, errors };
  }
  return { pct, basis: `CGPA ${g.value} × ${factor} (${how}) = ${pct}%${toDate}`, errors };
}

/**
 * The eligibility draft (percentiles, category, PwD, gender, work-ex) plus the
 * profile extras → the predictor profile, or the errors to show. Percentiles use
 * the stricter 2-decimal parser here.
 */
export function validatePredictorProfile(
  base: EligibilityDraft,
  extras: ProfileExtrasDraft,
): { profile?: PredictorProfile; errors: ProfileExtrasErrors } {
  const errors: ProfileExtrasErrors = {};
  const pct = (key: "overall" | "varc" | "dilr" | "qa", label: string, required = false) => {
    const r = parseDecimal(base[key], { label, required });
    if (r.error) errors[key] = r.error;
    return r.value;
  };
  const overall = pct("overall", "overall percentile", true);
  const varc = pct("varc", "VARC percentile");
  const dilr = pct("dilr", "DILR percentile");
  const qa = pct("qa", "QA percentile");
  const work = parseWorkEx(base.workExMonths);
  if (work.error) errors.workExMonths = work.error;
  const c10 = parseDecimal(extras.class10, { label: "Class 10 %" });
  if (c10.error) errors.class10 = c10.error;
  const c12 = parseDecimal(extras.class12, { label: "Class 12 %" });
  if (c12.error) errors.class12 = c12.error;
  const grad = graduationFrom(extras);
  Object.assign(errors, grad.errors);
  if (Object.keys(errors).length > 0 || overall === null) return { errors };
  return {
    errors,
    profile: {
      overall,
      varc,
      dilr,
      qa,
      category: base.category,
      pwd: base.pwd,
      gender: base.gender || null,
      workexMonths: work.value,
      class10: c10.value,
      class12: c12.value,
      graduationPct: grad.pct,
      graduationBasis: grad.basis,
      finalYear: extras.finalYear,
      stream: extras.stream || null,
      fourYearDegree: extras.fourYearDegree,
    },
  };
}
