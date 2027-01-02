import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import {
  AIIMS_INSTITUTES,
  ENGINEERING_HUB_PATH,
  ENG_MED_COLLEGE_ROUTES,
  ENG_MED_NOINDEX_ROUTES,
  IIT_INSTITUTES,
  IIT_SLUGS_WITH_CUTOFFS,
  MEDICAL_HUB_PATH,
  NIT_INSTITUTES,
  engineeringCollegePath,
  medicalCollegePath,
} from "@/lib/engMedCollegeRoutes.mjs";
import { JOSAA_FINAL, JOSAA_INSTITUTES, JOSAA_SOURCE } from "@/data/josaaInstituteCutoffs";
import { IIT_SUMMARY_SOURCE, JOSAA_INSTITUTE_SUMMARY, JOSAA_SUMMARY_SOURCE } from "@/data/josaaInstituteSummary";
import { AIIMS_MCC_CUTOFFS, AIIMS_MCC_ROUNDS } from "@/data/aiimsMccCutoffs";
import { JOSAA_CATEGORIES, NOT_VERIFIED, engineeringFaqs, isPaper2Programme, josaaTable, lowestOpen, mccTables, splitProgramme } from "@/lib/engMedColleges";
import { JEE_PAGES } from "@/lib/jeeTools";
import { searchSite } from "@/lib/siteSearch";
import { SITEMAP_EXCLUDED_ROUTES, getPrerenderRoutes } from "../../scripts/site-routes.mjs";
import EngineeringCollegePage from "@/pages/eng-med/EngineeringCollegePage";
import EngineeringCollegesHub from "@/pages/eng-med/EngineeringCollegesHub";
import MedicalCollegePage from "@/pages/eng-med/MedicalCollegePage";
import MedicalCollegesHub from "@/pages/eng-med/MedicalCollegesHub";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderAt(path: string) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })));
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/engineering-colleges" element={<EngineeringCollegesHub />} />
          <Route path="/engineering-colleges/:slug" element={<EngineeringCollegePage />} />
          <Route path="/medical-colleges" element={<MedicalCollegesHub />} />
          <Route path="/medical-colleges/:slug" element={<MedicalCollegePage />} />
        </Routes>
      </MemoryRouter>
    </HelmetProvider>,
  );
}

const ld = () => Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((n) => JSON.parse(n.textContent || "null"));
const robots = () => document.head.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "";

/** FAQPage schema must be exactly the visible FAQ. */
function expectFaqSchemaMatchesPage() {
  const faq = ld().find((n) => n?.["@type"] === "FAQPage");
  expect(faq).toBeTruthy();
  for (const q of faq.mainEntity) {
    expect(screen.getByRole("heading", { level: 3, name: q.name })).toBeInTheDocument();
    expect(screen.getByText(q.acceptedAnswer.text)).toBeInTheDocument();
  }
}

const nit = (slug: string) => JOSAA_INSTITUTES.find((i) => i.slug === slug)!;
const aiims = (slug: string) => AIIMS_MCC_CUTOFFS.find((a) => a.slug === slug)!;

describe("official data behind the pages", () => {
  it("every NIT has JoSAA rows for the final round; every AIIMS has MCC rows", () => {
    for (const n of NIT_INSTITUTES) {
      const inst = nit(n.slug);
      expect(inst, n.slug).toBeTruthy();
      expect(inst.institute).toBe(n.josaa);
      expect(inst.final.length, n.slug).toBeGreaterThan(0);
    }
    for (const a of AIIMS_INSTITUTES) expect(aiims(a.slug)?.rows.length, a.slug).toBeGreaterThan(0);
    expect(JOSAA_INSTITUTE_SUMMARY.map((s) => s.slug).sort()).toEqual(JOSAA_INSTITUTES.map((i) => i.slug).sort());
  });

  it("every figure has an official https source with a checked date", () => {
    for (const s of [JOSAA_SOURCE, JOSAA_SUMMARY_SOURCE]) {
      expect(s.url).toBe("https://josaa.nic.in/");
      expect(s.retrievedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    const sourced = new Set(AIIMS_MCC_ROUNDS.map((r) => r.round));
    for (const r of AIIMS_MCC_ROUNDS) expect(r.url).toMatch(/^https:\/\/cdnbbsr\.s3waas\.gov\.in\/.+\.pdf$/);
    for (const a of AIIMS_MCC_CUTOFFS) for (const row of a.rows) expect(sourced.has(row[0]), `${a.slug} round ${row[0]}`).toBe(true);
  });

  it("ranks are positive and the closing rank is never below the opening rank", () => {
    for (const i of JOSAA_INSTITUTES)
      for (const r of [...i.final, ...i.round1, ...i.previousFinal]) {
        expect(r[5]).toBeGreaterThan(0);
        // IIT rows come from a closing-rank-only table: no opening rank, never a made-up one.
        if (i.type === "IIT") expect(r[4]).toBeNull();
        else {
          expect(r[4]).toBeGreaterThan(0);
          expect(r[5]).toBeGreaterThanOrEqual(r[4]!);
        }
        expect(i.programmes[r[0]]).toBeTruthy();
      }
    for (const a of AIIMS_MCC_CUTOFFS) for (const r of a.rows) expect(r[4]).toBeGreaterThanOrEqual(r[3]);
  });

  it("matches MCC's 2026 Round 1 result for AIIMS New Delhi (Open Seat Quota, OPEN 1 to 52)", () => {
    expect(aiims("aiims-new-delhi").rows).toContainEqual([1, "Open Seat Quota", "OPEN", 1, 52]);
  });

  it("leaves AIIMS-CAPFIMS out of the AIIMS list", () => {
    for (const a of AIIMS_MCC_CUTOFFS) for (const n of a.mccNames) expect(n).not.toMatch(/CAPFIMS/i);
  });

  it("IIT pages are indexed only once their JoSAA ranks are in the data", () => {
    const withData = new Set(JOSAA_INSTITUTES.filter((i) => i.type === "IIT").map((i) => i.slug));
    for (const s of IIT_SLUGS_WITH_CUTOFFS) expect(withData.has(s), s).toBe(true);
    expect(IIT_INSTITUTES).toHaveLength(23);
  });
});

describe("helpers", () => {
  it("splits JoSAA programme names", () => {
    expect(splitProgramme("Computer Science and Engineering (4 Years, Bachelor of Technology)")).toEqual({
      name: "Computer Science and Engineering",
      detail: "4 Years, Bachelor of Technology",
    });
    expect(splitProgramme("Electronics and Communication Engineering (VLSI Design and Technology) (4 Years, Bachelor of Technology)").name).toBe(
      "Electronics and Communication Engineering (VLSI Design and Technology)",
    );
    expect(splitProgramme("Architecture").detail).toBeNull();
    expect(splitProgramme("Civil Engineering (5 Years, Bachelor and Master of Technology (Dual Degree))")).toEqual({
      name: "Civil Engineering",
      detail: "5 Years, Bachelor and Master of Technology (Dual Degree)",
    });
  });

  it("never compares B.Arch or B.Planning (JEE Main Paper 2 ranks) with Paper 1 programmes", () => {
    for (const i of JOSAA_INSTITUTES) {
      const best = lowestOpen(i);
      if (best) expect(isPaper2Programme(best.programme), i.slug).toBe(false);
    }
    for (const s of JOSAA_INSTITUTE_SUMMARY) if (s.bestOpen) expect(isPaper2Programme(s.bestOpen.programme), s.slug).toBe(false);
    expect(lowestOpen(nit("nit-tiruchirappalli"))!.programme).toBe("Computer Science and Engineering (4 Years, Bachelor of Technology)");
  });

  it("builds per-quota tables and keeps the lowest OPEN closing rank", () => {
    const inst = nit("nit-tiruchirappalli");
    const best = lowestOpen(inst)!;
    const row = josaaTable(inst, inst.final, best.quota, "GN")[0];
    expect(row.cells.OPEN).toBe(best.closing);
    const t = mccTables(aiims("aiims-new-delhi").rows);
    expect(t[0].quota).toBe("Open Seat Quota");
    expect(t[0].categories[0].category).toBe("OPEN");
  });

  it("never promises a seat and marks fees as not verified", () => {
    const faqs = engineeringFaqs({ short: "NIT X", type: "NIT", homeStates: ["Tamil Nadu"], inst: nit("nit-tiruchirappalli"), finalYear: 2026, finalRound: 5 });
    const text = faqs.map((f) => f.answer).join(" ");
    expect(text).not.toMatch(/guarantee/i);
    expect(faqs.find((f) => /fees/.test(f.question))!.answer).toMatch(new RegExp(`^${NOT_VERIFIED}`));
  });
});

describe("routes, sitemap and links", () => {
  it("every hub and profile is prerendered", () => {
    const routes = new Set(getPrerenderRoutes());
    for (const r of ENG_MED_COLLEGE_ROUTES) expect(routes.has(r), r).toBe(true);
    expect(ENG_MED_COLLEGE_ROUTES).toHaveLength(2 + NIT_INSTITUTES.length + IIT_INSTITUTES.length + AIIMS_INSTITUTES.length);
  });

  it("only pages with official ranks go in the sitemap", () => {
    for (const r of ENG_MED_COLLEGE_ROUTES) {
      const noindex = ENG_MED_NOINDEX_ROUTES.includes(r);
      expect(SITEMAP_EXCLUDED_ROUTES.has(r), r).toBe(noindex);
    }
    for (const n of NIT_INSTITUTES) expect(ENG_MED_NOINDEX_ROUTES).not.toContain(engineeringCollegePath(n.slug));
    for (const a of AIIMS_INSTITUTES) expect(ENG_MED_NOINDEX_ROUTES).not.toContain(medicalCollegePath(a.slug));
  });

  it("JEE pages, site search and the predictors' links reach the hubs", () => {
    expect(JEE_PAGES.map((p) => p.to)).toContain(ENGINEERING_HUB_PATH);
    const urls = (q: string) => searchSite(q).flatMap((g) => g.hits.map((h) => h.url));
    expect(urls("nit cutoff")).toContain(ENGINEERING_HUB_PATH);
    expect(urls("aiims")).toContain(MEDICAL_HUB_PATH);
  });
});

describe("engineering pages", () => {
  it("an NIT page shows its closing ranks with a JoSAA source, and 'Not verified yet' for what we have not checked", async () => {
    const inst = nit("nit-tiruchirappalli");
    renderAt(engineeringCollegePath(inst.slug));
    expect(screen.getByRole("heading", { level: 1, name: `${inst.short}: JoSAA ${JOSAA_FINAL.year} cut-off and admission` })).toBeInTheDocument();
    for (const label of ["Seats per programme", "Fees", "Placements", "NIRF ranking"]) {
      const dd = screen.getByText(label).nextElementSibling as HTMLElement;
      expect(within(dd).getByText(NOT_VERIFIED)).toBeInTheDocument();
    }
    for (const c of JOSAA_CATEGORIES) expect(screen.getAllByRole("columnheader", { name: c }).length).toBeGreaterThan(0);
    const cites = screen.getAllByTestId("cite");
    expect(cites.length).toBeGreaterThanOrEqual(2);
    for (const cite of cites) expect(within(cite).getByRole("link")).toHaveAttribute("href", "https://josaa.nic.in/");
    expect(screen.getByTestId("byline")).toHaveTextContent(/By ProCounsel Editorial Team\s*·\s*Reviewed by ProCounsel counselling team\s*·\s*Last updated 13 Dec 2026/);
    const hrefs = [...document.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    for (const to of ["/jee-college-predictor", "/jee-counselling", "/engineering-counselling", ENGINEERING_HUB_PATH]) expect(hrefs).toContain(to);
    expect(screen.getByRole("textbox", { name: /name/i })).toBeInTheDocument();

    await waitFor(() => expect(ld().some((n) => n?.["@type"] === "CollegeOrUniversity")).toBe(true));
    const college = ld().find((n) => n?.["@type"] === "CollegeOrUniversity");
    expect(college.name).toBe(inst.institute);
    expect(college.mainEntityOfPage).toMatch(/\/engineering-colleges\/nit-tiruchirappalli\/?$/);
    expect(ld().find((n) => n?.["@type"] === "BreadcrumbList").itemListElement).toHaveLength(3);
    expectFaqSchemaMatchesPage();
    expect(robots()).not.toMatch(/noindex/);
  });

  it("every IIT has JoSAA's final-round closing ranks, All India quota only, cited to JoSAA's IIT table", () => {
    for (const e of IIT_INSTITUTES) {
      const inst = JOSAA_INSTITUTES.find((i) => i.slug === e.slug)!;
      expect(inst, e.slug).toBeTruthy();
      expect(inst.final.length, e.slug).toBeGreaterThan(0);
      expect(new Set(inst.final.map((r) => r[1]))).toEqual(new Set(["AI"]));
      expect(inst.round1).toHaveLength(0);
      expect(inst.previousFinal).toHaveLength(0);
      expect(inst.source?.url).toMatch(/^https:\/\/josaa\.admissions\.nic\.in\//);
      expect(inst.source?.retrievedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(IIT_SUMMARY_SOURCE.url).toMatch(/^https:\/\/josaa\.admissions\.nic\.in\//);
  });

  it("an IIT page shows its JoSAA closing ranks with JoSAA's IIT source and is indexed", async () => {
    const inst = JOSAA_INSTITUTES.find((i) => i.slug === "iit-bombay")!;
    renderAt(engineeringCollegePath("iit-bombay"));
    expect(screen.getByRole("heading", { level: 1, name: `IIT Bombay: JoSAA ${JOSAA_FINAL.year} cut-off and admission` })).toBeInTheDocument();
    for (const c of JOSAA_CATEGORIES) expect(screen.getAllByRole("columnheader", { name: c }).length).toBeGreaterThan(0);
    for (const cite of screen.getAllByTestId("cite")) expect(within(cite).getByRole("link")).toHaveAttribute("href", inst.source!.url);
    // No round 1 or 2025 figures for IITs, so no round-by-round table.
    expect(screen.queryByRole("heading", { name: "How the OPEN closing rank moved" })).not.toBeInTheDocument();
    expect(screen.getAllByText(/All India \(AI\)/).length).toBeGreaterThan(0);
    await waitFor(() => expect(robots()).not.toMatch(/noindex/));
    expectFaqSchemaMatchesPage();
  });

  it("an unknown slug goes back to the hub, which links every NIT and IIT", () => {
    renderAt("/engineering-colleges/nope");
    expect(screen.getByRole("heading", { level: 1, name: /NIT and IIT cut-offs/ })).toBeInTheDocument();
    const hrefs = new Set([...document.querySelectorAll("a")].map((a) => a.getAttribute("href")));
    for (const n of NIT_INSTITUTES) expect(hrefs.has(engineeringCollegePath(n.slug)), n.slug).toBe(true);
    for (const i of IIT_INSTITUTES) expect(hrefs.has(engineeringCollegePath(i.slug)), i.slug).toBe(true);
  });
});

describe("medical pages", () => {
  it("an AIIMS page shows each round's closing rank, every round linked to MCC's PDF", async () => {
    renderAt(medicalCollegePath("aiims-new-delhi"));
    expect(screen.getByRole("heading", { level: 1, name: /AIIMS New Delhi: NEET 2026 MBBS cut-off/ })).toBeInTheDocument();
    const roundLinks = screen.getAllByTestId("round-source");
    expect(roundLinks.length).toBeGreaterThan(0);
    for (const a of roundLinks) expect(a.getAttribute("href")).toMatch(/^https:\/\/cdnbbsr\.s3waas\.gov\.in\/.+\.pdf$/);
    const openRow = screen.getAllByRole("row").find((r) => within(r).queryByText("General (OPEN)"))!;
    expect(within(openRow).getByText("52")).toBeInTheDocument();
    for (const label of ["MBBS seats", "Fees", "NIRF ranking"]) {
      const dd = screen.getByText(label).nextElementSibling as HTMLElement;
      expect(within(dd).getByText(NOT_VERIFIED)).toBeInTheDocument();
    }
    const hrefs = [...document.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    for (const to of ["/neet-college-predictor", "/neet-cutoffs", "/medical-counselling", MEDICAL_HUB_PATH]) expect(hrefs).toContain(to);
    await waitFor(() => expect(ld().some((n) => n?.["@type"] === "CollegeOrUniversity")).toBe(true));
    expectFaqSchemaMatchesPage();
    expect(document.body.textContent).not.toMatch(/guarantee/i);
  });

  it("the hub lists every AIIMS with its Round 1 ranks", () => {
    renderAt(MEDICAL_HUB_PATH);
    for (const a of AIIMS_INSTITUTES) expect(screen.getByRole("link", { name: a.shortName })).toHaveAttribute("href", medicalCollegePath(a.slug));
    expect(screen.getByTestId("cite")).toBeInTheDocument();
  });
});
