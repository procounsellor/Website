import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { EligibilityResponse } from "@/api/mba";
import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";
import type { AdmissionCriteria, AdmissionCriterion, PredictorRosterEntry } from "@/data/mbaSnapshotTypes";
import { checkMinimum, predictCalls, type Profile } from "@/lib/iimCallPredictor";
import { predictColleges, type PredictorData, type PredictorRow } from "@/lib/catCollegePredictor";
import type { PredictorProfile } from "@/lib/mbaProfileInput";
import {
  eligibilityGap,
  formatHundredths,
  gapHeading,
  gapHeadline,
  gapLines,
  gapReport,
  sectionGap,
} from "@/lib/percentileGap";
import EligibilityResults from "@/components/mba-public/EligibilityResults";
import PredictorTierResults from "@/components/mba-public/PredictorTierResults";

/**
 * "How far from the minimum": the gap between each entered percentile and the verified official figure the
 * predictors already check (src/lib/percentileGap.ts), in the IIM call predictor, the IIM eligibility rows and
 * the all-colleges tiers.
 */

const inst = (slug: string) => MBA_SNAPSHOT.institutes.find((i) => i.slug === slug)!;

const BASE: Profile = {
  overall: 99,
  varc: 98,
  dilr: 98,
  qa: 98,
  category: "General",
  pwd: false,
  gender: "Male",
  class10: 92,
  class12: 85,
  graduation: 75,
  discipline: "engineering",
  workexMonths: 24,
};

describe("decimal-safe arithmetic", () => {
  it("exactly equal clears by 0.00; 0.01 below needs +0.01", () => {
    expect(sectionGap("overall", 85, 85)).toEqual({ section: "overall", value: 85, figure: 85, meets: true, hundredths: 0 });
    expect(sectionGap("overall", 84.99, 85)).toMatchObject({ meets: false, hundredths: 1 });
    expect(sectionGap("overall", 85.01, 85)).toMatchObject({ meets: true, hundredths: 1 });
  });

  it("99.85 − 99.8 is 0.05, not 0.0499…", () => {
    expect(99.85 - 99.8).not.toBe(0.05); // the floating-point trap this guards against
    const g = sectionGap("overall", 99.85, 99.8);
    expect(g.hundredths).toBe(5);
    expect(formatHundredths(g.hundredths)).toBe("0.05");
    expect(formatHundredths(sectionGap("QA", 99.8, 99.85).hundredths)).toBe("0.05");
    expect(formatHundredths(sectionGap("overall", 72.8, 76).hundredths)).toBe("3.20");
    expect(formatHundredths(sectionGap("overall", 0.1 + 0.2, 0.3).hundredths)).toBe("0.00");
  });

  it("rounds the cautious way: a shortfall up, a margin down, so words and numbers agree", () => {
    expect(sectionGap("DILR", 75.996, 76)).toMatchObject({ meets: false, hundredths: 1 });
    expect(sectionGap("DILR", 76.004, 76)).toMatchObject({ meets: true, hundredths: 0 });
    expect(sectionGap("DILR", 76.019, 76)).toMatchObject({ meets: true, hundredths: 1 });
    expect(sectionGap("DILR", 75.981, 76)).toMatchObject({ meets: false, hundredths: 2 });
  });

  it("formats whole hundredths without floating-point error", () => {
    expect(formatHundredths(0)).toBe("0.00");
    expect(formatHundredths(1)).toBe("0.01");
    expect(formatHundredths(320)).toBe("3.20");
    expect(formatHundredths(1420)).toBe("14.20");
  });

  it("missing sectionals are not checked, never treated as zero; sections without a figure are skipped", () => {
    const r = gapReport({ overall: 70, varc: 65, dilr: 60, qa: null }, { overall: 72, varc: 70, dilr: null, qa: 50 }, { kind: "minimum", batch: "2027-29" });
    expect(r.gaps.map((g) => g.section)).toEqual(["overall", "VARC"]);
    expect(r.notChecked).toEqual([{ section: "DILR", figure: 60 }]);
    expect(gapLines(r)).toEqual([
      "Overall: clears by 2.00 (you 72, minimum 70)",
      "VARC: clears by 5.00 (you 70, minimum 65)",
      "DILR: enter your DILR percentile to check (minimum 60)",
    ]);
    expect(gapLines(r, { notChecked: false })).toHaveLength(2);
  });

  it("several shortfalls are listed with commas and a final 'and'", () => {
    const r = gapReport({ overall: 85, varc: 75, dilr: null, qa: 75 }, { overall: 72, varc: 70, qa: 65 }, { kind: "minimum", batch: "2027-29" });
    expect(gapHeadline(r)).toBe(
      "Below the 2027-29 minimum: need +13.00 overall (you 72, minimum 85), +5.00 in VARC (you 70, minimum 75) and +10.00 in QA (you 65, minimum 75).",
    );
  });

  it("words: need +x below, clears by x for a minimum, +x above for a shortlist or closing figure", () => {
    const min = gapReport({ overall: 76, varc: null, dilr: 76, qa: null }, { overall: 80, dilr: 72.8 }, { kind: "minimum", batch: "2027-29" });
    expect(gapHeadline(min)).toBe("Below the 2027-29 minimum: need +3.20 in DILR (you 72.8, minimum 76).");
    const closing = gapReport({ overall: 95, varc: null, dilr: null, qa: null }, { overall: 99.1 }, { kind: "closing", batch: "2025-27", past: true });
    expect(gapLines(closing)).toEqual(["Overall: +4.10 above (you 99.1, closing 95)"]);
    expect(gapHeadline(closing)).toBe("+4.10 above the 2025-27 closing percentile overall.");
    expect(gapHeading(closing)).toBe("Gap to the 2025-27 closing percentile (last published; figures move every year). Not a guarantee of a call.");
    const dream = gapReport({ overall: 90, varc: null, dilr: null, qa: null }, { overall: 89.99 }, { kind: "shortlist", batch: "2027-29" });
    expect(gapLines(dream)).toEqual(["Overall: need +0.01 (you 89.99, shortlist 90)"]);
  });
});

describe("IIM call predictor: checkMinimum gaps (real snapshot)", () => {
  it("99.2 General clears IIM Calcutta's 2027-29 minimum by 14.20 overall, with every section", () => {
    const m = checkMinimum(inst("iim-calcutta"), { ...BASE, overall: 99.2, varc: 97, dilr: 96, qa: 99 });
    expect(m.status).toBe("meets");
    expect(gapLines(m.gap!)).toEqual([
      "Overall: clears by 14.20 (you 99.2, minimum 85)",
      "VARC: clears by 17.00 (you 97, minimum 80)",
      "DILR: clears by 16.00 (you 96, minimum 80)",
      "QA: clears by 24.00 (you 99, minimum 75)",
    ]);
    expect(gapHeadline(m.gap!)).toBe("Clears the 2027-29 minimum to be considered by 14.20 overall.");
    expect(gapHeading(m.gap!)).toBe(
      "Gap to the 2027-29 minimum to apply for General. Clearing it makes you eligible to be considered; it is not a call.",
    );
  });

  it("85 NC-OBC uses the NC-OBC row and names each short section", () => {
    const p = { ...BASE, category: "NC-OBC" as const, overall: 85, varc: 80, dilr: 64, qa: 78 };
    const cal = checkMinimum(inst("iim-calcutta"), p);
    expect(cal).toMatchObject({ status: "below", failedOn: ["DILR"] });
    expect(gapHeadline(cal.gap!)).toBe("Below the 2027-29 minimum: need +1.00 in DILR (you 64, minimum 65).");
    const lko = checkMinimum(inst("iim-lucknow"), p);
    expect(gapLines(lko.gap!)).toEqual([
      "Overall: clears by 3.00 (you 85, minimum 82)",
      "VARC: clears by 3.00 (you 80, minimum 77)",
      "DILR: need +13.00 (you 64, minimum 77)",
      "QA: clears by 1.00 (you 78, minimum 77)",
    ]);
    expect(gapHeading(lko.gap!)).toMatch(/minimum to apply for NC-OBC\./);
  });

  it("72 SC without DILR: the checked sections get a gap, DILR is asked for, status stays can't tell", () => {
    const m = checkMinimum(inst("iim-calcutta"), { ...BASE, category: "SC", overall: 72, varc: 70, dilr: null, qa: 65 });
    expect(m).toMatchObject({ status: "unknown", notChecked: ["DILR"] });
    expect(gapLines(m.gap!)).toEqual([
      "Overall: clears by 2.00 (you 72, minimum 70)",
      "VARC: clears by 5.00 (you 70, minimum 65)",
      "QA: clears by 5.00 (you 65, minimum 60)",
      "DILR: enter your DILR percentile to check (minimum 60)",
    ]);
    expect(gapHeadline(m.gap!)).toBe("Overall clears the 2027-29 minimum by 2.00, with every section you entered; enter your DILR percentile to check the rest.");
  });

  it("PwD rows: the PwD minimum is used and named", () => {
    const m = checkMinimum(inst("iim-kozhikode"), { ...BASE, category: "SC", pwd: true, overall: 55, varc: 44.99, dilr: 45, qa: 50 });
    expect(m.record).toMatchObject({ pwd: true, overall: 55, varc: 45 });
    expect(gapLines(m.gap!)).toEqual([
      "Overall: clears by 0.00 (you 55, minimum 55)",
      "VARC: need +0.01 (you 44.99, minimum 45)",
      "DILR: clears by 0.00 (you 45, minimum 45)",
      "QA: clears by 5.00 (you 50, minimum 45)",
    ]);
    expect(gapHeading(m.gap!)).toMatch(/for SC \(PwD\)\./);
  });

  it("IIM Sambalpur work-ex rows: 85 with 12+ months (labelled), 90 without", () => {
    const s = inst("iim-sambalpur");
    const withEx = checkMinimum(s, { ...BASE, overall: 86, workexMonths: 12 });
    expect(gapLines(withEx.gap!)).toEqual(["Overall: clears by 1.00 (you 86, minimum 85)"]);
    expect(gapHeading(withEx.gap!)).toMatch(/for General with 12\+ months of relevant work experience \(latest published\)\./);
    const without = checkMinimum(s, { ...BASE, overall: 86, workexMonths: 11 });
    expect(gapLines(without.gap!)).toEqual(["Overall: need +4.00 (you 86, minimum 90)"]);
    expect(gapHeading(without.gap!)).not.toMatch(/work experience/);
    // No row for the profile: nothing numeric.
    expect(checkMinimum(s, { ...BASE, overall: 99, gender: "Transgender" }).gap).toBeNull();
  });

  it("an IIM whose latest policy on record is an earlier batch is labelled as the latest published", () => {
    const m = checkMinimum(inst("iim-mumbai"), { ...BASE, overall: 99.2, varc: 97, dilr: 96, qa: 99 });
    expect(m.policyBatch).toBe("2026-28");
    expect(gapHeading(m.gap!)).toBe(
      "Gap to the 2026-28 minimum to apply for General (latest published). Clearing it makes you eligible to be considered; it is not a call.",
    );
    expect(gapHeading(checkMinimum(inst("iim-calcutta"), BASE).gap!)).not.toMatch(/latest published/);
  });

  it("IIM Bangalore 2027-29 (no CAT percentile minimum) and a category with no row show nothing numeric", () => {
    expect(checkMinimum(inst("iim-bangalore"), BASE)).toMatchObject({ status: "meets", gap: null });
    expect(checkMinimum(inst("iim-shillong"), { ...BASE, category: "NC-OBC" })).toMatchObject({ status: "unknown", gap: null });
  });

  it("every IIM's gap agrees with its status, and never states a call", () => {
    for (const p of [BASE, { ...BASE, overall: 85, varc: 80, dilr: 64, qa: 78, category: "NC-OBC" as const }, { ...BASE, overall: 72, dilr: null, varc: 70, qa: 65, category: "SC" as const }]) {
      for (const row of predictCalls(p)) {
        const { gap, status, failedOn } = row.minimum;
        if (!gap) continue;
        expect(gap.gaps.filter((g) => !g.meets).map((g) => g.section), row.inst.slug).toEqual(failedOn);
        if (status === "meets") expect(gap.gaps.every((g) => g.meets)).toBe(true);
        const text = [gapHeading(gap), gapHeadline(gap) ?? "", ...gapLines(gap)].join(" ");
        expect(text).not.toMatch(/will get|you get a call|guaranteed|chance|likely|probab/i);
      }
    }
  });
});

// ── CAT college predictor: tier rows ─────────────────────────────────────────

const src = (title: string, retrievedAt = "2026-12-20") => ({ title, url: `https://example.ac.in/${encodeURIComponent(title)}`, retrievedAt });

const crit = (over: Partial<AdmissionCriterion> = {}): AdmissionCriterion => ({
  kind: "min_percentile",
  gate: "minimum_eligibility",
  batch: "2027-29",
  category: "General",
  pwd: false,
  gender: null,
  minWorkExMonths: null,
  overall: 85,
  varc: null,
  dilr: null,
  qa: null,
  metric: null,
  scale: null,
  value: null,
  source: src("Admission policy"),
  verified: true,
  note: null,
  ...over,
});

const file = (over: Partial<AdmissionCriteria> = {}): AdmissionCriteria => ({
  slug: "test-school",
  name: "Test School",
  segment: "private",
  programme: "PGDM",
  admissionBatch: "2027-29",
  catYear: 2026,
  acceptsCat: true,
  acceptsCatSource: src("Admissions page"),
  otherExams: [],
  academicMinimums: null,
  criteria: [crit()],
  noCutoffReason: null,
  lastReviewedAt: "2026-12-21",
  staleAfterDays: 400,
  ...over,
});

const PROFILE: PredictorProfile = {
  overall: 90,
  varc: 80,
  dilr: 80,
  qa: 80,
  category: "General",
  pwd: false,
  gender: "Male",
  workexMonths: 0,
  class10: 85,
  class12: 80,
  graduationPct: 80,
  graduationBasis: null,
  finalYear: false,
  stream: "commerce",
  fourYearDegree: false,
};

function data(files: AdmissionCriteria[]): PredictorData {
  const roster: PredictorRosterEntry[] = files.map((f, i) => ({ slug: f.slug, segment: f.segment, profileSlug: null, dubaiSlug: null, displayOrder: i + 1 }));
  return { criteria: files, roster, asOf: "2026-12-21", profiles: [], compositeOf: () => undefined, nirfRankOf: () => null };
}

const one = (f: AdmissionCriteria, p: Partial<PredictorProfile> = {}): PredictorRow => predictColleges({ ...PROFILE, ...p }, data([f])).rows[0];

describe("CAT college predictor: tier gaps", () => {
  const shortlist = file({ criteria: [crit({ gate: "shortlist", overall: 90 })] });

  it("Dream needs +x; Target and Safer are +x above the shortlist figure", () => {
    const dream = one(shortlist, { overall: 89.99 });
    expect(dream.tier).toBe("DREAM");
    expect(gapLines(dream.gap!)).toEqual(["Overall: need +0.01 (you 89.99, shortlist 90)"]);
    const target = one(shortlist, { overall: 90 });
    expect(target.tier).toBe("TARGET");
    expect(gapLines(target.gap!)).toEqual(["Overall: +0.00 above (you 90, shortlist 90)"]);
    const safer = one(shortlist, { overall: 99.85 });
    expect(safer.tier).toBe("SAFER");
    expect(gapLines(safer.gap!)).toEqual(["Overall: +9.85 above (you 99.85, shortlist 90)"]);
    expect(gapHeading(safer.gap!)).toBe("Gap to the 2027-29 shortlist percentile for General. Not a guarantee of a call.");
  });

  it("a past closing percentile is labelled with its batch and as last published", () => {
    const f = file({ criteria: [crit({ kind: "past_closing_percentile", gate: "admission", batch: "2025-27", overall: 99.8 })] });
    const r = one(f, { overall: 99.85 });
    expect(r.tier).toBe("TARGET");
    expect(gapLines(r.gap!)).toEqual(["Overall: +0.05 above (you 99.85, closing 99.8)"]);
    expect(gapHeading(r.gap!)).toBe(
      "Gap to the 2025-27 closing percentile for General (last published; figures move every year). Not a guarantee of a call.",
    );
  });

  it("a Dream from a missed sectional shows the overall margin and the sectional shortfall", () => {
    const f = file({ criteria: [crit({ gate: "shortlist", overall: 90, qa: 80 })] });
    const r = one(f, { overall: 96, qa: 79.5 });
    expect(r.tier).toBe("DREAM");
    expect(gapLines(r.gap!)).toEqual(["Overall: +6.00 above (you 96, shortlist 90)", "QA: need +0.50 (you 79.5, shortlist 80)"]);
  });

  it("below a published minimum: need +x per section, with the category row used", () => {
    const f = file({ criteria: [crit({ overall: 85, varc: 75, dilr: 75, qa: 75 }), crit({ category: "SC", overall: 60, varc: 50, dilr: 50, qa: 50 })] });
    const gen = one(f, { overall: 84.99, dilr: 74 });
    expect(gen.tier).toBe("BELOW_MINIMUM");
    expect(gapLines(gen.gap!)).toEqual([
      "Overall: need +0.01 (you 84.99, minimum 85)",
      "VARC: clears by 5.00 (you 80, minimum 75)",
      "DILR: need +1.00 (you 74, minimum 75)",
      "QA: clears by 5.00 (you 80, minimum 75)",
    ]);
    const sc = one(f, { category: "SC", overall: 72, varc: 70, dilr: null, qa: 65 });
    expect(sc.tier).toBe("PROFILE_BASED");
    expect(gapLines(sc.gap!, { notChecked: false })).toEqual([
      "Overall: clears by 12.00 (you 72, minimum 60)",
      "VARC: clears by 20.00 (you 70, minimum 50)",
      "QA: clears by 15.00 (you 65, minimum 50)",
    ]);
    expect(sc.gap!.notChecked).toEqual([{ section: "DILR", figure: 50 }]);
    expect(gapHeading(sc.gap!)).toMatch(/minimum to apply for SC\./);
  });

  it("an 'All' row names no category; a PwD row names PwD", () => {
    const all = one(file({ criteria: [crit({ category: "All", pwd: null, overall: 70 })] }), { category: "SC", overall: 70 });
    expect(gapHeading(all.gap!)).toMatch(/^Gap to the 2027-29 minimum to apply\./);
    const pwd = one(file({ criteria: [crit({ overall: 85 }), crit({ pwd: true, overall: 55 })] }), { pwd: true, overall: 60 });
    expect(gapLines(pwd.gap!)).toEqual(["Overall: clears by 5.00 (you 60, minimum 55)"]);
    expect(gapHeading(pwd.gap!)).toMatch(/for General \(PwD\)\./);
  });

  it("nothing numeric for composite cut-offs, unverified or stale figures, 'none' policies or no cut-off", () => {
    const composite = file({ criteria: [crit({ kind: "composite_cutoff", gate: "shortlist", overall: null, metric: "Composite", scale: 100, value: 60 })] });
    expect(one(composite).gap).toBeNull();
    expect(one(file({ criteria: [crit({ gate: "shortlist", overall: 80, verified: false, note: "Batch uncertain." })] })).gap).toBeNull();
    expect(one(file({ criteria: [crit({ kind: "past_closing_percentile", gate: "admission", batch: "2021-23", overall: 72.5 })] })).gap).toBeNull();
    expect(one(file({ criteria: [crit({ kind: "none", overall: null, note: "No percentile figure." })] })).gap).toBeNull();
    expect(one(file({ criteria: [], noCutoffReason: "Selection by profile." })).gap).toBeNull();
  });

  it("real roster: IIM Bangalore shows nothing numeric; every gap agrees with its tier", () => {
    const profiles: PredictorProfile[] = [
      { ...PROFILE, overall: 99.2, varc: 97, dilr: 96, qa: 99, stream: "engineering", fourYearDegree: true, workexMonths: 24 },
      { ...PROFILE, overall: 85, varc: 80, dilr: 64, qa: 78, category: "NC-OBC" },
      { ...PROFILE, overall: 72, varc: 70, dilr: null, qa: 65, category: "SC", gender: "Female" },
    ];
    for (const p of profiles) {
      const rows = predictColleges(p).rows;
      expect(rows.find((r) => r.slug === "iim-bangalore")!.gap).toBeNull();
      for (const r of rows) {
        if (!r.gap) continue;
        expect(r.applied?.verified, r.slug).toBe(true);
        expect(r.applied?.kind, r.slug).not.toBe("composite_cutoff");
        const short = r.gap.gaps.some((g) => !g.meets);
        if (r.tier === "TARGET" || r.tier === "SAFER") expect(short, r.slug).toBe(false);
        if (r.tier === "BELOW_MINIMUM") expect(short, r.slug).toBe(true);
        if (r.tier === "DREAM") expect(short, r.slug).toBe(true);
      }
    }
  });
});

// ── Rendering ───────────────────────────────────────────────────────────────

describe("rendering", () => {
  const calcutta = inst("iim-calcutta");
  const source = calcutta.cutoffs[0].source;
  const response = (over: Partial<EligibilityResponse> = {}): EligibilityResponse => ({
    input: { category: "NC-OBC", pwd: false, overall: 85, varc: 80, dilr: 64, qa: 78 },
    results: [
      {
        slug: "iim-calcutta",
        name: calcutta.name,
        shortName: calcutta.shortName,
        programCode: "MBA",
        programName: null,
        policyBatch: "2027-29",
        status: "below_minimum",
        failedOn: ["DILR"],
        notChecked: [],
        thresholds: { overall: 75, varc: 70, dilr: 65, qa: 65 },
        notes: null,
        source,
      },
      {
        slug: "iim-bangalore",
        name: "IIM Bangalore",
        shortName: "IIM Bangalore",
        programCode: "PGP",
        programName: null,
        policyBatch: "2027-29",
        status: "meets_minimum",
        failedOn: [],
        notChecked: [],
        thresholds: { overall: null, varc: null, dilr: null, qa: null },
        notes: "No CAT percentile minimum.",
        source,
      },
    ],
    counts: { meets_minimum: 1, unknown: 0, below_minimum: 1 },
    methodology: "m",
    limitations: "l",
    dataFreshness: { retrievedAt: "2026-11-11", cutoffPolicyBatches: ["2027-29"], note: "n" },
    ...over,
  });

  it("IIM eligibility rows show the gap from the echoed percentiles; IIM Bangalore shows nothing numeric", () => {
    render(
      <MemoryRouter>
        <EligibilityResults response={response()} />
      </MemoryRouter>,
    );
    const gaps = screen.getAllByTestId("gap-to-figure");
    expect(gaps).toHaveLength(1);
    expect(within(gaps[0]).getByText("Below the 2027-29 minimum: need +1.00 in DILR (you 64, minimum 65).")).toBeInTheDocument();
    expect(within(gaps[0]).getByText("Overall: clears by 10.00 (you 85, minimum 75)")).toBeInTheDocument();
    expect(within(gaps[0]).getByText(/minimum to apply for NC-OBC\. Clearing it makes you eligible to be considered; it is not a call\./)).toBeInTheDocument();
    expect(screen.getByText("No CAT percentile minimum in this policy.")).toBeInTheDocument();
  });

  it("eligibilityGap: missing input or thresholds give nothing; a missing sectional is not checked", () => {
    const r = response().results[0];
    expect(eligibilityGap(r, null)).toBeNull();
    expect(eligibilityGap({ ...r, thresholds: null }, response().input)).toBeNull();
    const g = eligibilityGap(r, { category: "SC", pwd: true, overall: 72, varc: 70, qa: 65 })!;
    expect(g.notChecked).toEqual([{ section: "DILR", figure: 65 }]);
    expect(g.group).toBe("SC (PwD)");
  });

  it("tier rows render need +x for Dream", () => {
    const out = predictColleges({ ...PROFILE, overall: 88.5 }, data([file({ criteria: [crit({ gate: "shortlist", overall: 90 })] })]));
    render(
      <MemoryRouter>
        <PredictorTierResults output={out} overallPercentile={88.5} announce={false} />
      </MemoryRouter>,
    );
    const gap = screen.getByTestId("gap-to-figure");
    expect(within(gap).getByText("Overall: need +1.50 (you 88.5, shortlist 90)")).toBeInTheDocument();
    expect(within(gap).getByText("Below the 2027-29 shortlist percentile: need +1.50 overall (you 88.5, shortlist 90).")).toBeInTheDocument();
  });
});
