import type { EligibilityInput, EligibilityResult, EligibilityStatus, MbaCategory, MbaGender } from "@/api/mba";

/**
 * The eligibility form's raw state and its conversion to the POST /eligibility
 * body. Percentiles are kept as the strings typed so a half-typed "99." is not
 * rewritten under the cursor.
 *
 * The last submitted input is remembered on this device. The public tool and
 * the student app's Colleges page share it, so a student who checked on the
 * public page sees the same numbers in the app ("your latest percentiles").
 */

export interface EligibilityDraft {
  category: MbaCategory;
  pwd: boolean;
  gender: MbaGender | "";
  overall: string;
  varc: string;
  dilr: string;
  qa: string;
  /** Full-time months by the IIM's cut-off date; optional (only some minimums depend on it). */
  workExMonths: string;
}

export type EligibilityErrors = Partial<Record<"overall" | "varc" | "dilr" | "qa" | "workExMonths", string>>;

/** Same bounds as the API's EligibilityInput.workExMonths. */
export const MAX_WORK_EX_MONTHS = 600;

export const EMPTY_DRAFT: EligibilityDraft = {
  category: "General",
  pwd: false,
  gender: "",
  overall: "",
  varc: "",
  dilr: "",
  qa: "",
  workExMonths: "",
};

const STORAGE_KEY = "pc:mbaEligibilityInput";

/** Keeps digits and one decimal point. */
export const cleanPercentile = (raw: string) =>
  raw.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 8);

function parsePercentile(raw: string, required: boolean, label: string): { value?: number; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return required ? { error: `Enter your ${label} percentile.` } : {};
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0 || value > 100) return { error: `${label} must be between 0 and 100.` };
  return { value };
}

/** Optional whole months, 0 to MAX_WORK_EX_MONTHS. */
function parseMonths(raw: string): { value?: number; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return {};
  const value = Number(trimmed);
  if (!Number.isFinite(value) || !Number.isInteger(value) || value < 0 || value > MAX_WORK_EX_MONTHS) {
    return { error: `Work experience must be whole months between 0 and ${MAX_WORK_EX_MONTHS}.` };
  }
  return { value };
}

export function validateDraft(draft: EligibilityDraft): { input?: EligibilityInput; errors: EligibilityErrors } {
  const errors: EligibilityErrors = {};
  const overall = parsePercentile(draft.overall, true, "Overall");
  const varc = parsePercentile(draft.varc, false, "VARC");
  const dilr = parsePercentile(draft.dilr, false, "DILR");
  const qa = parsePercentile(draft.qa, false, "QA");
  const workEx = parseMonths(draft.workExMonths ?? "");
  if (overall.error) errors.overall = overall.error;
  if (varc.error) errors.varc = varc.error;
  if (dilr.error) errors.dilr = dilr.error;
  if (qa.error) errors.qa = qa.error;
  if (workEx.error) errors.workExMonths = workEx.error;
  if (Object.keys(errors).length || overall.value === undefined) return { errors };
  const input: EligibilityInput = { category: draft.category, pwd: draft.pwd, overall: overall.value };
  if (draft.gender) input.gender = draft.gender;
  if (varc.value !== undefined) input.varc = varc.value;
  if (dilr.value !== undefined) input.dilr = dilr.value;
  if (qa.value !== undefined) input.qa = qa.value;
  if (workEx.value !== undefined) input.workExMonths = workEx.value;
  return { input, errors };
}

export function draftFromInput(input: EligibilityInput): EligibilityDraft {
  const str = (v: number | undefined | null) => (v === undefined || v === null ? "" : String(v));
  return {
    category: input.category,
    pwd: input.pwd ?? false,
    gender: input.gender ?? "",
    overall: str(input.overall),
    varc: str(input.varc),
    dilr: str(input.dilr),
    qa: str(input.qa),
    workExMonths: str(input.workExMonths),
  };
}

export function saveLastEligibilityInput(input: EligibilityInput): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(input));
  } catch {
    /* storage unavailable */
  }
}

const CATEGORY_SET = new Set<string>(["General", "EWS", "NC-OBC", "SC", "ST"]);
const GENDER_SET = new Set<string>(["Male", "Female", "Transgender"]);

const isPercentile = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100;
const isMonths = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= MAX_WORK_EX_MONTHS;

/**
 * The last input saved on this device, range-checked the way validateDraft
 * checks the form: an out-of-range overall drops the whole input; an
 * out-of-range optional value (a section, gender, work experience) is dropped.
 */
export function loadLastEligibilityInput(): EligibilityInput | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== "object") return null;
    if (typeof parsed.category !== "string" || !CATEGORY_SET.has(parsed.category) || !isPercentile(parsed.overall)) return null;
    const input: EligibilityInput = {
      category: parsed.category as MbaCategory,
      pwd: parsed.pwd === true,
      overall: parsed.overall,
    };
    if (typeof parsed.gender === "string" && GENDER_SET.has(parsed.gender)) input.gender = parsed.gender as MbaGender;
    if (isMonths(parsed.workExMonths)) input.workExMonths = parsed.workExMonths;
    if (isPercentile(parsed.varc)) input.varc = parsed.varc;
    if (isPercentile(parsed.dilr)) input.dilr = parsed.dilr;
    if (isPercentile(parsed.qa)) input.qa = parsed.qa;
    return input;
  } catch {
    return null;
  }
}

/** One institute's status for a list card: the flagship programme's, or the most conservative across all. */
export interface InstituteEligibility {
  status: EligibilityStatus;
  /** The programme the status is for; null when it summarises several. */
  programCode: string | null;
  /** True when the status is the flagship programme's (or the institute's only result). */
  flagship: boolean;
  /** How many programme results the institute has. */
  programmes: number;
}

const CONSERVATIVE: Record<EligibilityStatus, number> = { below_minimum: 0, unknown: 1, meets_minimum: 2 };

/**
 * The status a list card shows for one institute. POST /eligibility returns one
 * result per programme with thresholds, sorted by status, so "the first result"
 * is not the flagship. The flagship is the first of `programOrder` (the
 * institute's programmes in its own order, as GET /colleges lists them) that has
 * a result, the same programme the API and the IIM call predictor treat as the
 * flagship. Without that order, several results are summarised by the most
 * conservative status, so "meets" never hides a "below".
 */
export function instituteEligibility(
  results: EligibilityResult[],
  programOrder: (string | null | undefined)[] = [],
): InstituteEligibility | null {
  if (results.length === 0) return null;
  if (results.length === 1) {
    return { status: results[0].status, programCode: results[0].programCode, flagship: true, programmes: 1 };
  }
  for (const code of programOrder) {
    const hit = code ? results.find((r) => r.programCode === code) : undefined;
    if (hit) return { status: hit.status, programCode: hit.programCode, flagship: true, programmes: results.length };
  }
  const worst = [...results].sort((a, b) => CONSERVATIVE[a.status] - CONSERVATIVE[b.status])[0];
  return { status: worst.status, programCode: null, flagship: false, programmes: results.length };
}

/** Results grouped by institute slug. */
export function resultsBySlug(results: EligibilityResult[] | undefined): Map<string, EligibilityResult[]> {
  const out = new Map<string, EligibilityResult[]>();
  for (const r of results ?? []) out.set(r.slug, [...(out.get(r.slug) ?? []), r]);
  return out;
}
