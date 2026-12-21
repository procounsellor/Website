import { describe, expect, it } from "vitest";
import type { OfficialSource } from "@/api/mba";
import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";
import { ALL_COLLEGES } from "@/lib/mbaPublic";
import { MBA_PATHS, mbaPublishedRoutes, roiRankablePrograms } from "@/lib/mbaRoutes.mjs";
import { ROI_REASONS, formatRoi, rankMbaRoi, roiLabel, type RoiCollegeInput, type RoiProgramInput } from "@/lib/mbaRoiRanking";

const src = (title: string, year: number | null = 2026): OfficialSource => ({
  kind: "official",
  title,
  url: `https://example.ac.in/${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
  year,
  retrievedAt: "2026-12-01",
});

const prog = (over: Partial<RoiProgramInput> = {}): RoiProgramInput => ({
  code: "MBA",
  name: "MBA",
  feeTotal: 2_000_000,
  feeNote: null,
  feeSource: src("Fee Structure 2026-28"),
  medianSalary: 2_000_000,
  medianSalaryYear: 2026,
  salaryNote: "Median CTC, final placement report 2024-26.",
  salarySource: src("Final Placement Report 2024-26"),
  ...over,
});

const college = (slug: string, name: string, programs: RoiProgramInput[]): RoiCollegeInput => ({
  slug,
  name,
  shortName: name,
  programs,
});

describe("rankMbaRoi (src/lib/mbaRoiRanking.ts)", () => {
  it("ranks a programme with a sourced median and a sourced fee by median ÷ fee", () => {
    const { ranked, excluded } = rankMbaRoi([
      college("a", "Alpha School", [prog({ feeTotal: 1_000_000, medianSalary: 1_500_000 })]),
      college("b", "Beta School", [prog({ feeTotal: 1_000_000, medianSalary: 3_000_000 })]),
    ]);
    expect(excluded).toEqual([]);
    expect(ranked.map((r) => [r.rank, r.slug, r.roi])).toEqual([
      [1, "b", 3],
      [2, "a", 1.5],
    ]);
    expect(formatRoi(ranked[0].roi)).toBe("3.00×");
  });

  it("never treats an average as a median: average-only programmes are excluded with the reason", () => {
    const { ranked, excluded } = rankMbaRoi([
      college("avg", "Average School", [
        prog({ medianSalary: null, medianSalaryYear: null, salarySource: null, salaryNote: "Batch 2024-26: average CTC 12.4 LPA. Median not published." }),
      ]),
      college("stat", "Stat School", [prog({ salaryStat: "average" })]),
      college("none", "Silent School", [prog({ medianSalary: null, salarySource: null, salaryNote: "No placement figures published." })]),
    ]);
    expect(ranked).toEqual([]);
    const reason = (slug: string) => excluded.find((e) => e.slug === slug)!.reasons;
    expect(reason("avg")).toEqual([ROI_REASONS.averageOnly]);
    expect(reason("stat")).toEqual([ROI_REASONS.notMedian]);
    expect(reason("none")).toEqual([ROI_REASONS.noSalary]);
  });

  it("excludes a median whose note says no median was published", () => {
    const { ranked, excluded } = rankMbaRoi([
      college("x", "X School", [prog({ salaryNote: "Average CTC 9 LPA for the batch. Median not published." })]),
    ]);
    expect(ranked).toEqual([]);
    expect(excluded[0].reasons).toEqual([ROI_REASONS.notMedian]);
  });

  it("excludes a figure with no source (or a source without a link) and a missing fee", () => {
    const { ranked, excluded } = rankMbaRoi([
      college("a", "A School", [prog({ salarySource: null })]),
      college("b", "B School", [prog({ feeSource: { ...src("Fee page"), url: "" } })]),
      college("c", "C School", [prog({ feeTotal: null, feeSource: null })]),
      college("d", "D School", [prog({ feeTotal: null, feeSource: null, medianSalary: null, salarySource: null, salaryNote: null })]),
    ]);
    expect(ranked).toEqual([]);
    expect(excluded.map((e) => [e.slug, e.reason])).toEqual([
      ["a", ROI_REASONS.salaryNoSource],
      ["b", ROI_REASONS.feeNoSource],
      ["c", ROI_REASONS.noFee],
      ["d", `${ROI_REASONS.noFee}; ${ROI_REASONS.noSalary}`],
    ]);
    expect(excluded.find((e) => e.slug === "d")).toMatchObject({ feeTotal: null, medianSalary: null });
  });

  it("excludes figures declared in another currency", () => {
    const { ranked, excluded } = rankMbaRoi([
      college("usd", "Dollar School", [prog({ currency: "USD" })]),
      college("fee", "Fee School", [prog({ feeCurrency: "EUR" })]),
      college("inr", "Rupee School", [prog({ currency: "INR" })]),
    ]);
    expect(ranked.map((r) => r.slug)).toEqual(["inr"]);
    expect(excluded.map((e) => [e.slug, e.reasons])).toEqual([
      ["usd", [ROI_REASONS.notInr]],
      ["fee", [ROI_REASONS.notInr]],
    ]);
  });

  it("breaks ties by institute name, then programme name", () => {
    const { ranked } = rankMbaRoi([
      college("z", "Zeta School", [prog({ feeTotal: 1_000_000, medianSalary: 2_000_000 })]),
      college("a2", "Alpha School", [
        prog({ code: "PGDM", name: "PGDM", feeTotal: 500_000, medianSalary: 1_000_000 }),
        prog({ code: "MBA", name: "MBA", feeTotal: 2_000_000, medianSalary: 4_000_000 }),
      ]),
      college("top", "Omega School", [prog({ feeTotal: 1_000_000, medianSalary: 5_000_000 })]),
    ]);
    expect(ranked.map((r) => r.key)).toEqual(["top:MBA", "a2:MBA", "a2:PGDM", "z:MBA"]);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 3, 4]);
  });

  it("labels each row 'Median CTC {year}, {source}; fee {year}' and says so when a year is unknown", () => {
    const { ranked } = rankMbaRoi([
      college("a", "A School", [prog()]),
      college("b", "B School", [prog({ medianSalaryYear: null, feeSource: src("Fee Brochure", null), feeTotal: 1_000_000 })]),
      college("m", "M School", [prog({ feeTotal: 500_000, salaryNote: "Median 'Maximum Earning Potential' for the Class of 2026." })]),
    ]);
    const label = (slug: string) => ranked.find((r) => r.slug === slug)!.label;
    expect(label("a")).toBe("Median CTC 2026, Final Placement Report 2024-26; fee 2026");
    expect(label("b")).toBe("Median CTC (year not stated), Final Placement Report 2024-26; fee (year not stated)");
    expect(label("m")).toBe("Median MEP 2026, Final Placement Report 2024-26; fee 2026");
    expect(roiLabel("Median CTC", 2025, "NIRF data", 2027)).toBe("Median CTC 2025, NIRF data; fee 2027");
    // Source links travel with the row.
    expect(ranked.find((r) => r.slug === "a")).toMatchObject({
      salarySource: { url: expect.stringMatching(/^https:\/\//) },
      feeSource: { url: expect.stringMatching(/^https:\/\//) },
    });
  });
});

describe("the bundled snapshot's ranking", () => {
  const { ranked, excluded } = rankMbaRoi(ALL_COLLEGES);

  it("accounts for every programme exactly once", () => {
    const total = ALL_COLLEGES.reduce((n, c) => n + c.programs.length, 0);
    expect(ranked.length + excluded.length).toBe(total);
    expect(new Set([...ranked, ...excluded].map((r) => r.key)).size).toBe(total);
  });

  it("ranks only figures the snapshot actually holds, sorted by ratio", () => {
    for (const r of ranked) {
      const p = ALL_COLLEGES.find((c) => c.slug === r.slug)!.programs.find((x) => x.code === r.code)!;
      expect(r.medianSalary).toBe(p.medianSalary);
      expect(r.feeTotal).toBe(p.feeTotal);
      expect(r.roi).toBe(p.medianSalary! / p.feeTotal!);
    }
    for (let i = 1; i < ranked.length; i++) expect(ranked[i - 1].roi).toBeGreaterThanOrEqual(ranked[i].roi);
  });

  it("the page is published exactly when the gate in mbaRoutes.mjs allows, and then has a top 3", () => {
    const published = mbaPublishedRoutes(MBA_SNAPSHOT).includes(MBA_PATHS.bestRoi);
    expect(published).toBe(roiRankablePrograms(MBA_SNAPSHOT).length >= 5);
    if (published) expect(ranked.length).toBeGreaterThanOrEqual(3);
    // Every row the ranking keeps passes the route gate's own test.
    const gate = new Set(roiRankablePrograms(MBA_SNAPSHOT).map((p) => `${p.slug}:${p.code}`));
    for (const r of ranked) expect(gate.has(r.key)).toBe(true);
  });
});
