import { describe, expect, it } from "vitest";
import { EMPTY_DRAFT } from "@/lib/mbaEligibilityInput";
import {
  EMPTY_PROFILE_EXTRAS,
  graduationFrom,
  parseDecimal,
  parseWorkEx,
  validatePredictorProfile,
} from "@/lib/mbaProfileInput";

describe("parseDecimal (percentiles and percentages)", () => {
  it("accepts 99., .5 and 99.99", () => {
    expect(parseDecimal("99.", { label: "overall percentile" })).toEqual({ value: 99 });
    expect(parseDecimal(".5", { label: "overall percentile" })).toEqual({ value: 0.5 });
    expect(parseDecimal("99.99", { label: "overall percentile" })).toEqual({ value: 99.99 });
    expect(parseDecimal("100", { label: "overall percentile" })).toEqual({ value: 100 });
    expect(parseDecimal("0", { label: "overall percentile" })).toEqual({ value: 0 });
  });

  it("rejects above 100, below 0, non-numeric and more than 2 decimals, with a message", () => {
    expect(parseDecimal("100.01", { label: "overall percentile" }).error).toBe("Overall percentile must be between 0 and 100.");
    expect(parseDecimal("-1", { label: "overall percentile" }).error).toBe("Overall percentile cannot be below 0.");
    expect(parseDecimal("abc", { label: "overall percentile" }).error).toBe("Overall percentile must be a number, like 96.45.");
    expect(parseDecimal(".", { label: "overall percentile" }).error).toMatch(/must be a number/);
    expect(parseDecimal("9 9", { label: "overall percentile" }).error).toMatch(/must be a number/);
    expect(parseDecimal("99.999", { label: "overall percentile" }).error).toBe("Overall percentile can have at most 2 decimal places.");
  });

  it("blank is fine unless required", () => {
    expect(parseDecimal("", { label: "VARC percentile" })).toEqual({ value: null });
    expect(parseDecimal("  ", { label: "overall percentile", required: true }).error).toBe("Enter your overall percentile.");
  });
});

describe("work experience", () => {
  it("whole months 0-600, blank = 0", () => {
    expect(parseWorkEx("")).toEqual({ value: 0 });
    expect(parseWorkEx("24")).toEqual({ value: 24 });
    expect(parseWorkEx("600")).toEqual({ value: 600 });
    expect(parseWorkEx("601").error).toMatch(/whole months between 0 and 600/);
    expect(parseWorkEx("12.5").error).toMatch(/whole months/);
    expect(parseWorkEx("-3").error).toMatch(/whole months/);
  });
});

describe("graduation: percentage or CGPA with an explicit conversion", () => {
  it("a percentage is taken as entered; final year says 'to date'", () => {
    expect(graduationFrom({ ...EMPTY_PROFILE_EXTRAS, graduation: "72.5" })).toMatchObject({ pct: 72.5, basis: "Graduation 72.5%, as entered" });
    expect(graduationFrom({ ...EMPTY_PROFILE_EXTRAS, graduation: "72.5", finalYear: true }).basis).toBe("Graduation 72.5% to date, as entered");
  });

  it("CGPA needs a chosen conversion; never silently ×9.5", () => {
    const r = graduationFrom({ ...EMPTY_PROFILE_EXTRAS, gradMode: "cgpa", cgpa: "8.2" });
    expect(r.pct).toBeNull();
    expect(r.errors.conversion).toMatch(/Choose how to convert your CGPA/);
  });

  it("the university's own factor, shown in the basis", () => {
    const r = graduationFrom({ ...EMPTY_PROFILE_EXTRAS, gradMode: "cgpa", cgpa: "8.2", conversion: "university", factor: "10" });
    expect(r).toMatchObject({ pct: 82, basis: "CGPA 8.2 × 10 (your university's factor) = 82%" });
    expect(graduationFrom({ ...EMPTY_PROFILE_EXTRAS, gradMode: "cgpa", cgpa: "8.2", conversion: "university", factor: "" }).errors.factor).toBeTruthy();
  });

  it("CBSE-style ×9.5 only when picked, and labelled", () => {
    const r = graduationFrom({ ...EMPTY_PROFILE_EXTRAS, gradMode: "cgpa", cgpa: "8.2", conversion: "cbse" });
    expect(r).toMatchObject({ pct: 77.9, basis: "CGPA 8.2 × 9.5 (CBSE-style formula, chosen by you) = 77.9%" });
  });

  it("rejects a CGPA above 10 and a conversion above 100%", () => {
    expect(graduationFrom({ ...EMPTY_PROFILE_EXTRAS, gradMode: "cgpa", cgpa: "10.5", conversion: "cbse" }).errors.cgpa).toMatch(/between 0 and 10/);
    expect(graduationFrom({ ...EMPTY_PROFILE_EXTRAS, gradMode: "cgpa", cgpa: "9.8", conversion: "university", factor: "10.5" }).errors.factor).toBeTruthy();
  });
});

describe("validatePredictorProfile", () => {
  const base = { ...EMPTY_DRAFT, overall: "95.5", varc: "90", dilr: "88", qa: "92", gender: "Male" as const };
  it("builds the profile with stream, degree length and final-year status", () => {
    const { profile, errors } = validatePredictorProfile(base, {
      ...EMPTY_PROFILE_EXTRAS,
      graduation: "80",
      class10: "85",
      class12: "80",
      stream: "engineering",
      fourYearDegree: true,
      finalYear: true,
    });
    expect(errors).toEqual({});
    expect(profile).toMatchObject({ overall: 95.5, varc: 90, gender: "Male", graduationPct: 80, stream: "engineering", fourYearDegree: true, finalYear: true, workexMonths: 0 });
  });

  it("collects every error and returns no profile", () => {
    const { profile, errors } = validatePredictorProfile({ ...base, overall: "100.5", qa: "9.999" }, { ...EMPTY_PROFILE_EXTRAS, class10: "abc" });
    expect(profile).toBeUndefined();
    expect(Object.keys(errors).sort()).toEqual(["class10", "overall", "qa"]);
  });

  it("'Prefer not to say' gives a null gender", () => {
    expect(validatePredictorProfile({ ...base, gender: "" }, EMPTY_PROFILE_EXTRAS).profile?.gender).toBeNull();
  });
});
