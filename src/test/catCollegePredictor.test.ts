import { describe, expect, it } from "vitest";
import type { AdmissionCriteria, AdmissionCriterion, CompositePolicy, PredictorRosterEntry } from "@/data/mbaSnapshotTypes";
import {
  SAFER_MARGIN,
  isStaleCriterion,
  matchCriterion,
  predictColleges,
  type PredictorData,
  type PredictorRow,
} from "@/lib/catCollegePredictor";
import type { PredictorProfile } from "@/lib/mbaProfileInput";

/**
 * CAT College Predictor 2.0 tier rules (src/lib/catCollegePredictor.ts), on small
 * fixtures and on the bundled snapshot's real roster.
 */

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
  notes: [],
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

function data(files: AdmissionCriteria[], extra: Partial<PredictorData> = {}): PredictorData {
  const roster: PredictorRosterEntry[] = files.map((f, i) => ({ slug: f.slug, segment: f.segment, profileSlug: null, dubaiSlug: null, displayOrder: i + 1 }));
  return { criteria: files, roster, asOf: "2026-12-21", profiles: [], compositeOf: () => undefined, nirfRankOf: () => null, ...extra };
}

const one = (f: AdmissionCriteria, p: Partial<PredictorProfile> = {}, extra: Partial<PredictorData> = {}): PredictorRow =>
  predictColleges({ ...PROFILE, ...p }, data([f], extra)).rows[0];

describe("published minimum (min_percentile, minimum eligibility)", () => {
  it("84.99 is below a minimum of 85; 85.00 meets it", () => {
    const below = one(file(), { overall: 84.99 });
    expect(below.tier).toBe("BELOW_MINIMUM");
    expect(below.reasons[0]).toBe("Test School 2027-29: published minimum is 85 (overall); you entered 84.99.");
    const meets = one(file(), { overall: 85 });
    expect(meets.tier).toBe("PROFILE_BASED");
    expect(meets.reasons[0]).toBe(
      "You meet the published minimum to apply; selection above it is by profile, and no shortlist figure is published.",
    );
  });

  it("a sectional exactly at its minimum passes; one below fails and is named", () => {
    const f = file({ criteria: [crit({ varc: 75, dilr: 75, qa: 75 })] });
    expect(one(f, { varc: 75, dilr: 75, qa: 75 }).tier).toBe("PROFILE_BASED");
    const r = one(f, { varc: 74.99, dilr: 75, qa: 75 });
    expect(r.tier).toBe("BELOW_MINIMUM");
    expect(r.reasons[0]).toBe("Test School 2027-29: published minimum is 75 (VARC); you entered 74.99.");
  });

  it("a missing sectional where a sectional minimum exists is profile-based and asks for it", () => {
    const r = one(file({ criteria: [crit({ dilr: 70 })] }), { dilr: null });
    expect(r.tier).toBe("PROFILE_BASED");
    expect(r.reasons).toContain("Enter your DILR percentile to check the 70 sectional minimum.");
  });

  it("an 'All' row applies to SC, a General row never does", () => {
    const generalOnly = file({ criteria: [crit({ overall: 99 })] });
    const sc = one(generalOnly, { category: "SC", overall: 60 });
    expect(sc.tier).toBe("PROFILE_BASED");
    expect(sc.tier).not.toBe("BELOW_MINIMUM");
    expect(sc.reasons[0]).toMatch(/no figure is published for SC/);
    const all = file({ criteria: [crit({ category: "All", pwd: null, overall: 70 })] });
    expect(one(all, { category: "SC", overall: 69 }).tier).toBe("BELOW_MINIMUM");
    expect(one(all, { category: "SC", overall: 70 }).tier).toBe("PROFILE_BASED");
    // An exact category row wins over the "All" row.
    const both = file({ criteria: [crit({ category: "All", pwd: null, overall: 90 }), crit({ category: "SC", overall: 60 })] });
    expect(one(both, { category: "SC", overall: 65 }).tier).toBe("PROFILE_BASED");
  });

  it("PwD rows apply to PwD candidates only", () => {
    const f = file({ criteria: [crit({ overall: 85 }), crit({ pwd: true, overall: 55 })] });
    expect(one(f, { overall: 60, pwd: true }).tier).toBe("PROFILE_BASED");
    expect(one(f, { overall: 60, pwd: false }).tier).toBe("BELOW_MINIMUM");
    // An "All" PwD row covers a reserved-category PwD candidate with no exact row.
    const fms = file({ criteria: [crit({ category: "SC", overall: 60 }), crit({ category: "All", pwd: true, overall: 40 })] });
    expect(one(fms, { category: "SC", pwd: true, overall: 45 }).tier).toBe("PROFILE_BASED");
  });

  it("gender: an exact row, else the row for every gender", () => {
    const f = file({ criteria: [crit({ overall: 90 }), crit({ gender: "Female", overall: 85 })] });
    expect(one(f, { gender: "Female", overall: 86 }).tier).toBe("PROFILE_BASED");
    expect(one(f, { gender: "Male", overall: 86 }).tier).toBe("BELOW_MINIMUM");
    expect(one(f, { gender: "Transgender", overall: 86 }).tier).toBe("BELOW_MINIMUM");
    // Only gendered rows and no gender given: asks for it, never guesses.
    const gendered = file({ criteria: [crit({ gender: "Male", overall: 90 }), crit({ gender: "Female", overall: 85 })] });
    const r = one(gendered, { gender: null, overall: 86 });
    expect(r.tier).toBe("PROFILE_BASED");
    expect(r.reasons[0]).toMatch(/Choose your gender/);
  });

  it("IIM Sambalpur (real data): a General man with 11 months is held to 90, with 12 months to 85", () => {
    const real = predictColleges({ ...PROFILE, overall: 86, varc: null, dilr: null, qa: null, workexMonths: 11 }).rows.find((r) => r.slug === "iim-sambalpur")!;
    expect(real.tier).toBe("BELOW_MINIMUM");
    expect(real.reasons[0]).toMatch(/published minimum is 90 \(overall\); you entered 86/);
    const twelve = predictColleges({ ...PROFILE, overall: 86, varc: null, dilr: null, qa: null, workexMonths: 12 }).rows.find((r) => r.slug === "iim-sambalpur")!;
    expect(twelve.tier).toBe("PROFILE_BASED");
    expect(twelve.applied?.minWorkExMonths).toBe(12);
  });

  it("matchCriterion uses pickByWorkEx semantics", () => {
    const rows = [crit({ gender: "Male", overall: 90 }), crit({ gender: "Male", minWorkExMonths: 12, overall: 85 })];
    expect(matchCriterion(rows, { category: "General", pwd: false, gender: "Male", workexMonths: 11 })?.overall).toBe(90);
    expect(matchCriterion(rows, { category: "General", pwd: false, gender: "Male", workexMonths: 12 })?.overall).toBe(85);
  });
});

describe("shortlist and past closing figures", () => {
  const shortlist = file({ criteria: [crit({ gate: "shortlist", overall: 90 })] });
  it("F = 90: 89.99 Dream, 90 Target, 94.99 Target, 95 Safer", () => {
    expect(SAFER_MARGIN).toBe(5);
    expect(one(shortlist, { overall: 89.99 }).tier).toBe("DREAM");
    expect(one(shortlist, { overall: 90 }).tier).toBe("TARGET");
    expect(one(shortlist, { overall: 94.99 }).tier).toBe("TARGET");
    expect(one(shortlist, { overall: 95 }).tier).toBe("SAFER");
  });

  it("Safer needs every published sectional; a missed sectional is Dream, a missing one profile-based", () => {
    const f = file({ criteria: [crit({ gate: "shortlist", overall: 90, qa: 80 })] });
    expect(one(f, { overall: 97, qa: 80 }).tier).toBe("SAFER");
    expect(one(f, { overall: 97, qa: 79 }).tier).toBe("DREAM");
    expect(one(f, { overall: 97, qa: null }).tier).toBe("PROFILE_BASED");
  });

  it("a past closing percentile names batch, gate and source and says figures move every year", () => {
    const f = file({ criteria: [crit({ kind: "past_closing_percentile", gate: "admission", batch: "2025-27", overall: 80, source: src("Mandatory Disclosure 2025-26") })] });
    const r = one(f, { overall: 85 });
    expect(r.tier).toBe("SAFER");
    expect(r.reasons[0]).toBe(
      "Test School's closing percentile (admission gate) for 2025-27 was 80, per Mandatory Disclosure 2025-26; figures move every year.",
    );
    expect(r).toMatchObject({ gateLabel: "Admission", batch: "2025-27", batchLabel: "2025-27 figures (last published; figures move every year)" });
  });

  it("a minimum below which you fall wins over a shortlist figure", () => {
    const f = file({ criteria: [crit({ overall: 80 }), crit({ gate: "shortlist", overall: 90 })] });
    expect(one(f, { overall: 79 }).tier).toBe("BELOW_MINIMUM");
    expect(one(f, { overall: 92 }).tier).toBe("TARGET");
  });
});

describe("stale and unverified figures are history only", () => {
  it("a batch older than admission batch minus 2 years never sets a tier (BIMTECH 2021-23 style)", () => {
    const f = file({ criteria: [crit({ kind: "past_closing_percentile", gate: "admission", batch: "2021-23", overall: 72.5 })] });
    const r = one(f, { overall: 99 });
    expect(r.tier).toBe("PROFILE_BASED");
    expect(r.tier).not.toBe("SAFER");
    expect(r.badges).toContain("Stale");
    expect(r.history).toHaveLength(1);
    expect(r.history[0].badges).toEqual(["Stale"]);
    // 2025-27 is exactly two years back: still used.
    expect(isStaleCriterion(crit({ batch: "2025-27" }), file(), "2026-12-21")).toBe(false);
    expect(isStaleCriterion(crit({ batch: "2024-26" }), file(), "2026-12-21")).toBe(true);
  });

  it("a source read more than staleAfterDays ago never sets a tier", () => {
    const f = file({ criteria: [crit({ gate: "shortlist", overall: 90, source: src("Old read", "2025-11-01") })] });
    const r = one(f, { overall: 99 });
    expect(r.tier).not.toBe("SAFER");
    expect(r.history[0].badges).toContain("Stale");
  });

  it("an unverified figure is shown with its note and a Not Verified badge, never tiered (LIBA style)", () => {
    const f = file({ criteria: [crit({ gate: "shortlist", batch: "2025-27", overall: 80, verified: false, note: "Batch uncertain." })] });
    const r = one(f, { overall: 99 });
    expect(r.tier).toBe("NOT_VERIFIED");
    expect(r.history[0]).toMatchObject({ badges: ["Not Verified"], why: "Batch uncertain." });
  });
});

describe("composite cut-offs", () => {
  const policy = (pool: string | null): CompositePolicy => ({
    slug: "test-school",
    shortName: "Test",
    policyBatch: "2027-29",
    catYear: 2026,
    stage: "shortlisting",
    stageLabel: "Shortlisting",
    status: "published",
    statusReason: null,
    commonProcess: null,
    formulaSummary: "CAT + Class 10",
    parts: [
      {
        id: "p",
        label: "Score",
        weight: 100,
        maxRaw: 200,
        poolNormalisation: pool,
        combine: "sum",
        components: [
          { id: "cat", label: "CAT", input: "catOverall", maxPoints: 100, rule: { type: "linear", factor: 1 }, computable: true, note: null },
          { id: "x", label: "Class 10", input: "class10", maxPoints: 100, rule: { type: "linear", factor: 1 }, computable: true, note: null },
        ],
      },
    ],
    poolNormalisation: null,
    conflicts: [],
    source: { kind: "official", title: "Policy", url: "https://example.ac.in/p.pdf", year: 2026, retrievedAt: "2026-12-20" },
    extraSources: [],
  });
  const comp = (value: number) =>
    file({ criteria: [crit({ kind: "composite_cutoff", gate: "shortlist", overall: null, metric: "Composite", scale: 100, value })] });

  it("with a computable composite: the same ±5%-of-scale rule", () => {
    // (90 + 85) / 2 = 87.5
    const withPolicy = { compositeOf: () => policy(null) };
    expect(one(comp(82.5), {}, withPolicy).tier).toBe("SAFER");
    expect(one(comp(85), {}, withPolicy).tier).toBe("TARGET");
    expect(one(comp(88), {}, withPolicy).tier).toBe("DREAM");
  });

  it("an upper-bound estimate is capped at Target", () => {
    expect(one(comp(70), {}, { compositeOf: () => policy("pool") }).tier).toBe("TARGET");
  });

  it("without a computable composite: profile-based, naming the published cut-off", () => {
    const r = one(comp(46.739));
    expect(r.tier).toBe("PROFILE_BASED");
    expect(r.reasons[0]).toMatch(/^Published Composite cut-off 46\.74 of 100 \(2027-29, shortlist gate\), per Admission policy; it depends on parts we can't compute: /);
  });
});

describe("academic minimums", () => {
  const acad = (over: Partial<NonNullable<AdmissionCriteria["academicMinimums"]>> = {}) =>
    file({
      academicMinimums: { graduationPct: 60, reservedGraduationPct: 55, otherRules: ["Reserved figure applies to SC, ST and PwD candidates."], finalYearAllowed: true, source: src("Eligibility"), verified: true, ...over },
    });
  it("graduation below the published % is below minimum, with the reserved figure for SC", () => {
    const r = one(acad(), { graduationPct: 59.5 });
    expect(r.tier).toBe("BELOW_MINIMUM");
    expect(r.reasons[0]).toBe("Test School 2027-29: published graduation minimum is 60%; you entered 59.5%.");
    expect(one(acad(), { graduationPct: 56, category: "SC", overall: 90 }).tier).not.toBe("BELOW_MINIMUM");
    expect(one(acad(), { graduationPct: 56, category: "NC-OBC", overall: 90 }).tier).toBe("BELOW_MINIMUM");
  });
  it("a missing graduation % is asked for, not assumed", () => {
    expect(one(acad(), { graduationPct: null }).reasons).toContain("Enter your graduation % to check the 60% academic minimum.");
  });
  it("a 4-year-degree rule and a no-final-year rule", () => {
    const vgsom = acad({ otherRules: ["Degree must be a Bachelor's of at least 4 years in engineering; a 3-year BA/BCom/BSc alone is not eligible."] });
    expect(one(vgsom, { fourYearDegree: false }).tier).toBe("BELOW_MINIMUM");
    expect(one(vgsom, { fourYearDegree: true }).tier).toBe("PROFILE_BASED");
    expect(one(acad({ finalYearAllowed: false }), { finalYear: true }).tier).toBe("BELOW_MINIMUM");
  });
});

describe("CAT acceptance and international campuses", () => {
  it("international is always International, whatever the data says about CAT", () => {
    for (const acceptsCat of [true, false, null]) {
      const r = one(file({ segment: "international", acceptsCat, acceptsCatSource: acceptsCat === null ? null : src("Admissions"), criteria: [], noCutoffReason: "Own test." }), { overall: 10 });
      expect(r.tier).toBe("INTERNATIONAL");
      expect(r.reasons[0]).toMatch(/admits through its own process/);
      expect(r.reasons.join(" ")).not.toMatch(/CAT is required|requires CAT/);
    }
    const unstated = one(file({ segment: "international", acceptsCat: null, acceptsCatSource: null, criteria: [], noCutoffReason: "No exam named." }));
    expect(unstated.reasons[0]).toMatch(/do not state whether CAT is accepted/);
  });

  it("acceptsCat null → Not verified; false → excluded; no file → Not verified", () => {
    expect(one(file({ acceptsCat: null, acceptsCatSource: null })).tier).toBe("NOT_VERIFIED");
    const ex = one(file({ acceptsCat: false, criteria: [], noCutoffReason: "XAT only." }));
    expect(ex.tier).toBe("EXCLUDED");
    expect(ex.reasons[0]).toBe("Does not accept CAT for 2027-29.");
    const d = data([file()]);
    d.roster.push({ slug: "missing", segment: "private", profileSlug: null, dubaiSlug: null, displayOrder: 9 });
    const missing = predictColleges(PROFILE, d).rows.find((r) => r.slug === "missing")!;
    expect(missing.tier).toBe("NOT_VERIFIED");
    expect(missing.reasons[0]).toBe("We have not verified this college's 2027-29 criteria yet.");
  });

  it("no cut-off: profile-based with the college's own reason", () => {
    const r = one(file({ criteria: [], noCutoffReason: "Holistic evaluation; no fixed cut-off." }));
    expect(r).toMatchObject({ tier: "PROFILE_BASED", reasons: ["Holistic evaluation; no fixed cut-off."], gateLabel: "No published cut-off" });
  });

  it("an empty roster is reported as unavailable", () => {
    const out = predictColleges(PROFILE, data([]));
    expect(out.available).toBe(false);
    expect(out.rows).toEqual([]);
  });

  it("sorts within a tier by NIRF rank, then name", () => {
    const files = ["b-school", "a-school", "c-school"].map((slug) => file({ slug, name: slug, criteria: [], noCutoffReason: "None." }));
    const ranks: Record<string, number | null> = { "b-school": 5, "a-school": null, "c-school": 2 };
    const out = predictColleges(PROFILE, data(files, { nirfRankOf: (e) => ranks[e.slug] }));
    expect(out.groups.PROFILE_BASED.map((r) => r.slug)).toEqual(["c-school", "b-school", "a-school"]);
  });
});

describe("the real roster (bundled snapshot)", () => {
  const profiles: [string, PredictorProfile][] = [
    ["General male fresher 95.5", { ...PROFILE, overall: 95.5, varc: 90, dilr: 88, qa: 92, class10: 85, class12: 80, graduationPct: 80 }],
    ["SC female 72.3", { ...PROFILE, overall: 72.3, varc: null, dilr: null, qa: null, category: "SC", gender: "Female", class10: 75, class12: 70, graduationPct: 62 }],
    ["General 99.2 engineer, 24 months", { ...PROFILE, overall: 99.2, varc: 97, dilr: 96, qa: 99, stream: "engineering", fourYearDegree: true, workexMonths: 24, class10: 92, class12: 90, graduationPct: 78 }],
    ["NC-OBC PwD female 81.4", { ...PROFILE, overall: 81.4, varc: 70, dilr: 65, qa: 72, category: "NC-OBC", pwd: true, gender: "Female", graduationPct: 58 }],
    ["EWS male final-year 88.0, no gender", { ...PROFILE, overall: 88, varc: 85, dilr: null, qa: 80, category: "EWS", gender: null, finalYear: true, graduationPct: null }],
  ];

  it("has the stage-1 roster", () => {
    const out = predictColleges(profiles[0][1]);
    expect(out.available).toBe(true);
    expect(out.rows.length).toBeGreaterThanOrEqual(40);
  });

  it.each(profiles)("full output for %s", (_name, p) => {
    const out = predictColleges(p);
    const compact = out.rows.map((r) => ({ slug: r.slug, tier: r.tier, gate: r.gateLabel, batch: r.batchLabel, reasons: r.reasons, history: r.history.map((h) => h.badges) }));
    expect(compact).toMatchSnapshot();
  });

  it("every row carries the admission batch, a gate label, a source link and its read date", () => {
    for (const [, p] of profiles) {
      for (const r of predictColleges(p).rows) {
        expect(r.admissionBatch, r.slug).toBe("2027-29");
        expect(r.batchLabel, r.slug).toBeTruthy();
        expect(r.gateLabel, r.slug).toBeTruthy();
        expect(r.source?.url, r.slug).toMatch(/^https?:\/\//);
        expect(r.retrievedAt, r.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });

  it("never states a probability, a chance or a guarantee", () => {
    for (const [, p] of profiles) {
      const text = predictColleges(p).rows.flatMap((r) => r.reasons).join(" ");
      expect(text).not.toMatch(/probab|chance|guarantee|likely|\d+\s*%\s*(chance|likely)/i);
    }
  });

  it("SPJIMR Mumbai and SP Jain Dubai stay separate rows", () => {
    const rows = predictColleges(profiles[0][1]).rows;
    const spjimr = rows.filter((r) => r.slug === "spjimr-mumbai");
    const dubai = rows.filter((r) => r.slug === "sp-jain-dubai");
    expect(spjimr).toHaveLength(1);
    expect(dubai).toHaveLength(1);
    expect(spjimr[0].tier).not.toBe("INTERNATIONAL");
    expect(dubai[0].tier).toBe("INTERNATIONAL");
    expect(spjimr[0].path).not.toBe(dubai[0].path);
    expect(spjimr[0].source?.url).not.toBe(dubai[0].source?.url);
  });

  it("IIMs: minimums met → profile-based with the IIM wording; 2026-28 figures are labelled", () => {
    const rows = predictColleges(profiles[0][1]).rows;
    const iima = rows.find((r) => r.slug === "iim-ahmedabad")!;
    expect(iima.tier).toBe("PROFILE_BASED");
    expect(iima.reasons[0]).toBe(
      "You meet IIM Ahmedabad's 2027-29 minimums. IIMs shortlist by a composite score and do not publish the score where calls stop.",
    );
    const mumbai = rows.find((r) => r.slug === "iim-mumbai")!;
    expect(mumbai.batchLabel).toBe("2026-28 figures; 2027-29 policy not yet published");
    const iimb = rows.find((r) => r.slug === "iim-bangalore")!;
    expect(iimb.tier).toBe("PROFILE_BASED");
    expect(iimb.reasons[0]).toMatch(/IIMB publishes no CAT 2026 percentile minimum/);
    const siu = rows.find((r) => r.slug === "siu-dubai")!;
    expect(siu.tier).toBe("INTERNATIONAL");
    expect(siu.reasons[0]).toMatch(/do not state whether CAT is accepted/);
    for (const slug of ["liba-chennai", "sjmsom-iit-bombay"]) {
      const r = rows.find((x) => x.slug === slug)!;
      expect(r.tier, slug).toBe("NOT_VERIFIED");
      expect(r.history.every((h) => h.badges.includes("Not Verified")), slug).toBe(true);
    }
  });
});
