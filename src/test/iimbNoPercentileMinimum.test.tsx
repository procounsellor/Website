import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Cutoff } from "@/api/mba";
import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";
import { checkMinimum, predictCalls, type Profile } from "@/lib/iimCallPredictor";
import {
  INSTITUTES_ON_LATEST_BATCH,
  LATEST_POLICY_SETS_NO_MINIMUM,
  bandStatus,
  describeMinimum,
  percentileRows,
  setsNoMinimum,
  thresholdRows,
} from "@/lib/mbaPublic";
import { buildFaqs, noMinimumSentence } from "@/lib/mbaCollegeText";
import { bandCount, bandFigure, bandInstitutes, percentilePath } from "@/lib/mbaRoutes.mjs";
import { buildInstitute } from "../../scripts/generate-mba-snapshot.mjs";
import PercentileColleges from "@/pages/mba-public/PercentileColleges";
import MbaCollegeSlug from "@/pages/mba-public/MbaCollegeSlug";
import IimCutoffs from "@/pages/mba-public/IimCutoffs";
import IimShortlistingCollege from "@/pages/mba-public/IimShortlistingCollege";
import CollegeTabPage from "@/pages/mba-public/CollegeTabPage";
import MbaCompare from "@/pages/mba-public/MbaCompare";
import ThresholdTable from "@/components/mba-public/ThresholdTable";

/**
 * IIM Bangalore's 2027-29 procedure sets no CAT 2026 percentile minimum (only a positive raw score in every
 * section); its Annexure I percentiles are the 2026-28 batch's. The data holds 2027-29 `noPercentileMinimum`
 * records, so nothing may hold CAT 2026 takers to last year's General 85.
 */

vi.mock("@/components/leads/QuickLeadForm", () => ({ default: () => <div data-testid="quick-lead-form" /> }));

const inst = (slug: string) => MBA_SNAPSHOT.institutes.find((i) => i.slug === slug)!;
const IIMB = inst("iim-bangalore");
const SAMBALPUR = inst("iim-sambalpur");

const BASE: Profile = {
  overall: 60,
  varc: null,
  dilr: null,
  qa: null,
  category: "General",
  pwd: false,
  gender: "Male",
  class10: 92,
  class12: 85,
  graduation: 75,
  discipline: "engineering",
  workexMonths: 0,
};

function renderAt(path: string, element: ReactElement, route = path) {
  return render(
    <HelmetProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={route} element={element} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );
}

afterEach(cleanup);

describe("the data", () => {
  it("IIMB's latest batch is 2027-29 with no percentile minimum; 2026-28 is kept", () => {
    const latest = IIMB.cutoffs.filter((c) => c.policyBatch === "2027-29");
    expect(latest).toHaveLength(10);
    expect(latest.every((c) => c.noPercentileMinimum && c.overall === null && c.varc === null && c.qa === null)).toBe(true);
    const general = IIMB.cutoffs.find((c) => c.policyBatch === "2026-28" && c.category === "General" && !c.pwd)!;
    expect(general.overall).toBe(85);
    expect(MBA_SNAPSHOT.institutes.filter((i) => i.cutoffs.some((c) => c.noPercentileMinimum)).map((i) => i.slug)).toEqual([
      "iim-bangalore",
    ]);
  });

  it("the snapshot generator refuses a flagged record with a threshold, or one without notes", () => {
    const raw = (cutoff: Record<string, unknown>) => ({
      slug: "iim-x",
      name: "IIM X",
      shortName: "IIM X",
      programs: [{ code: "PGP", name: "PGP" }],
      cutoffs: [
        {
          policyBatch: "2027-29",
          category: "General",
          pwd: false,
          source: { kind: "official", title: "Policy", url: "https://example.org/p.pdf", retrievedAt: "2026-12-20" },
          ...cutoff,
        },
      ],
    });
    expect(() => buildInstitute(raw({ noPercentileMinimum: true, overall: 85, notes: "x" }), "iim-x")).toThrow(/noPercentileMinimum/);
    expect(() => buildInstitute(raw({ noPercentileMinimum: true }), "iim-x")).toThrow(/noPercentileMinimum/);
    expect(() => buildInstitute(raw({ notes: "x" }), "iim-x")).toThrow(/without any threshold/);
    const ok = buildInstitute(raw({ noPercentileMinimum: true, notes: "Positive raw score in every section." }), "iim-x");
    expect(ok.cutoffs[0]).toMatchObject({ noPercentileMinimum: true, overall: null });
    expect(buildInstitute(raw({ overall: 90 }), "iim-x").cutoffs[0]).not.toHaveProperty("noPercentileMinimum");
  });
});

describe("IIM call predictor minimum check (mirror of POST /eligibility)", () => {
  it.each([
    ["General 60.00", { overall: 60 }],
    ["General 0, low sectionals", { overall: 0, varc: 1, dilr: 1, qa: 1 }],
    ["General PwD", { overall: 60, pwd: true }],
    ["ST female", { overall: 40, category: "ST" as const, gender: "Female" as const }],
  ])("IIMB %s: meets, with the policy's note and no thresholds", (_, extra) => {
    const m = checkMinimum(IIMB, { ...BASE, ...extra });
    expect(m.status).toBe("meets");
    expect(m.policyBatch).toBe("2027-29");
    expect(m.failedOn).toEqual([]);
    expect(m.notChecked).toEqual([]);
    expect(m.record?.noPercentileMinimum).toBe(true);
    expect(m.reason).toMatch(/no CAT 2026 percentile minimum .* positive raw score in every section \(not checked here\)/);
  });

  it("IIMB no longer uses its 2026-28 figures (84.99 was below the General 85)", () => {
    const m = checkMinimum(IIMB, { ...BASE, overall: 84.99, varc: 70, dilr: 70, qa: 70 });
    expect(m.status).toBe("meets");
    expect(m.record?.overall).toBeNull();
  });

  it("other IIMs are unchanged: Sambalpur 89.99 below 90, 90 meets", () => {
    expect(checkMinimum(SAMBALPUR, { ...BASE, overall: 89.99 })).toMatchObject({ status: "below", record: { overall: 90 } });
    expect(checkMinimum(SAMBALPUR, { ...BASE, overall: 90 })).toMatchObject({ status: "meets", reason: null });
    const rows = predictCalls({ ...BASE, overall: 60 });
    expect(rows.filter((r) => r.minimum.record?.noPercentileMinimum).map((r) => r.inst.slug)).toEqual(["iim-bangalore"]);
    expect(rows.find((r) => r.inst.slug === "iim-ahmedabad")!.minimum.status).toBe("below");
  });
});

describe("percentile bands", () => {
  it("bandFigure takes the latest batch: a no-minimum latest batch gives no figure, never last batch's", () => {
    expect(bandFigure(IIMB.cutoffs)).toBeNull();
    const rec = (policyBatch: string, overall: number | null, noPercentileMinimum?: boolean) =>
      ({ policyBatch, category: "General", pwd: false, gender: null, overall, noPercentileMinimum }) as unknown as Cutoff;
    expect(bandFigure([rec("2026-28", 85), rec("2027-29", null, true)])).toBeNull();
    expect(bandFigure([rec("2026-28", 85), rec("2027-29", 90)])).toBe(90);
    expect(bandFigure([rec("2026-28", 85)])).toBe(85);
    expect(bandFigure(SAMBALPUR.cutoffs)).toBe(90);
  });

  it("IIMB is in no band and is not listed as needing any percentile", () => {
    expect(bandInstitutes(MBA_SNAPSHOT).map((x) => x.slug)).not.toContain("iim-bangalore");
    const row = percentileRows("General").find((r) => r.slug === "iim-bangalore")!;
    expect(row).toMatchObject({ batch: "2027-29", figure: null, noMinimum: true });
    for (const p of [85, 90, 95, 99]) expect(bandStatus(row, p)).toBe("no-minimum");
    expect(bandCount(MBA_SNAPSHOT, 85)).toBe(bandInstitutes(MBA_SNAPSHOT).filter((x) => x.overall <= 85).length);
  });

  it.each([85, 90])("the %s percentile page lists IIMB in no band table, only under 'no minimum'", (p) => {
    renderAt(percentilePath(p), <PercentileColleges p={p} />);
    for (const id of ["meets", "above", "sectional-only"]) {
      const section = document.getElementById(id);
      if (section) expect(within(section).queryByText(/IIM Bangalore/)).toBeNull();
    }
    expect(document.body.textContent).toMatch(/IIM Bangalore sets no CAT percentile minimum at all in its latest policy, so it is in no band here\./);
    const own = document.getElementById("no-minimum")!;
    expect(within(own).getByRole("link", { name: "IIM Bangalore" })).toBeInTheDocument();
    expect(within(own).getByText("No percentile minimum")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/IIM Bangalore[^.]*sectional minimums only/);
  });
});

describe("IIMB pages", () => {
  it("describeMinimum gives no figure; the sentence says what applies and last year's 85", () => {
    const general = thresholdRows(IIMB, "General", false)[0];
    expect(general.policyBatch).toBe("2027-29");
    expect(setsNoMinimum(general.records)).toBe(true);
    expect(describeMinimum(general.records)).toBeNull();
    const s = noMinimumSentence(IIMB)!;
    expect(s).toMatch(/^IIM Bangalore publishes no CAT 2026 percentile minimum for the 2027-29 batch; candidates need a positive raw score in every section\./);
    expect(s).not.toMatch(/not checked here/);
    expect(s).toMatch(/cut-offs it applied to CAT 2025 \(batch 2026-28\) were 85 overall and VARC 80, DILR 75 and QA 75/);
    expect(noMinimumSentence(SAMBALPUR)).toBeNull();
    const faq = buildFaqs(IIMB).find((f) => /minimum CAT percentile/.test(f.q))!;
    expect(faq.a).toMatch(/publishes no CAT 2026 percentile minimum/);
    expect(faq.a).not.toMatch(/sets a minimum of/);
  });

  it("the profile says there is no minimum and shows the 2026-28 table as last year's", () => {
    renderAt("/mba-colleges/iim-bangalore", <MbaCollegeSlug />, "/mba-colleges/:slug");
    const text = document.body.textContent ?? "";
    expect(text).toMatch(/No CAT percentile minimum for the 2027-29 batch\./);
    expect(screen.getByRole("heading", { name: /Last year.s cut-offs \(2026-28 batch, CAT 2025\)/ })).toBeInTheDocument();
    expect(text).toMatch(/Last year's cut-offs, shown for reference; they are not CAT 2026 minimums\./);
    expect(text).not.toMatch(/sets a minimum CAT percentile of/);
    expect(text).not.toMatch(/Min CAT 85/);
  });

  it("the cut-off tab leads with the no-minimum sentence and keeps last year's table", () => {
    renderAt("/mba-colleges/iim-bangalore/cutoff", <CollegeTabPage />, "/mba-colleges/:slug/:tab");
    const text = document.body.textContent ?? "";
    expect(text).toMatch(/IIM Bangalore publishes no CAT 2026 percentile minimum for the 2027-29 batch/);
    expect(text).toMatch(/Last year.s cut-offs \(2026-28 batch, CAT 2025\)/);
    expect(text).not.toMatch(/sets a minimum CAT percentile of/);
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute("content") ?? "").not.toMatch(/minimum 85/);
  });

  it("the CAT college predictor's threshold table gives IIMB one 'no minimum' row", () => {
    renderAt("/x", <ThresholdTable category="General" pwd={false} caption="t" />);
    const row = screen.getByRole("link", { name: "IIM Bangalore" }).closest("tr")!;
    expect(within(row).getByText("No CAT percentile minimum in this policy.")).toBeInTheDocument();
    expect(within(row).getByText("2027-29")).toBeInTheDocument();
  });

  it("the compare page says 'No percentile minimum' for IIMB, not 'Sectional only'", () => {
    renderAt("/mba-colleges/compare?c=iim-ahmedabad,iim-bangalore", <MbaCompare />, "/mba-colleges/compare");
    expect(screen.getAllByText("No percentile minimum").length).toBeGreaterThan(0);
    expect(screen.queryByText("Sectional only")).toBeNull();
  });

  it("the IIM cut-offs table shows 'No percentile minimum' for IIMB, and IIMB is not counted as having 2027-29 minimums", () => {
    expect(INSTITUTES_ON_LATEST_BATCH.map((i) => i.slug)).not.toContain("iim-bangalore");
    expect(LATEST_POLICY_SETS_NO_MINIMUM.map((i) => i.slug)).toEqual(["iim-bangalore"]);
    renderAt("/mba-colleges/iim-cutoffs", <IimCutoffs />);
    const row = screen.getByRole("link", { name: "IIM Bangalore" }).closest("tr")!;
    expect(within(row).getAllByText("No percentile minimum")).toHaveLength(5);
    expect(within(row).getByText("2027-29")).toBeInTheDocument();
    expect(document.body.textContent).toMatch(/IIM Bangalore's 2027-29 policy sets no CAT 2026 percentile minimum/);
  });

  it("the shortlisting-criteria page asks whether there is a minimum and answers it", () => {
    renderAt("/mba-colleges/iim-bangalore/shortlisting-criteria", <IimShortlistingCollege />, "/mba-colleges/:slug/shortlisting-criteria");
    expect(screen.getByRole("heading", { name: "Does IIM Bangalore set a minimum CAT percentile?" })).toBeInTheDocument();
    expect(document.body.textContent).toMatch(/once you meet its CAT conditions \(it sets no minimum percentile\)/);
    expect(document.body.textContent).not.toMatch(/minimum is not set overall/);
  });
});
