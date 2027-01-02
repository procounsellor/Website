import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PARTNER_LINKS_QUERY_KEY } from "@/lib/partnerLinks";
import { useAuthStore } from "@/store/AuthStore";
import IimCallPredictor from "@/pages/mba-public/IimCallPredictor";
import IimCallPredictorCollege from "@/pages/mba-public/IimCallPredictorCollege";
import IimShortlistingCollege from "@/pages/mba-public/IimShortlistingCollege";
import MbaCollegeSlug from "@/pages/mba-public/MbaCollegeSlug";
import CollegeTabPage from "@/pages/mba-public/CollegeTabPage";
import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";
import { compositeFor, weightLabel } from "@/lib/iimCallPredictor";
import { programsWithCutoffs, thresholdRows } from "@/lib/mbaPublic";
import { MBA_PATHS, collegePath, iimCallPredictorPath, mbaPublishedRoutes, shortlistingPath } from "@/lib/mbaRoutes.mjs";
import { STATIC_ROUTES, routeToPriority } from "../../scripts/site-routes.mjs";
import ROUTES_JSON from "../../scripts/mba-routes.json";

/**
 * One call predictor per IIM (/iim-call-predictor/<slug>): prerendered, in the
 * route list and the sitemap, each with its own title, H1 and canonical; figures
 * from the snapshot; the result behind the login, as on the all-IIM predictor.
 */

vi.mock("@/components/leads/QuickLeadForm", () => ({ default: () => <div data-testid="quick-lead-form" /> }));

const IIMS = MBA_SNAPSHOT.institutes;
const PAGES = IIMS.map((i) => iimCallPredictorPath(i.slug));

function renderAt(at: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(PARTNER_LINKS_QUERY_KEY, []);
  return render(
    <QueryClientProvider client={client}>
      <HelmetProvider>
        <MemoryRouter initialEntries={[at]}>
          <Routes>
            <Route path="/iim-call-predictor" element={<IimCallPredictor />} />
            <Route path="/iim-call-predictor/:slug" element={<IimCallPredictorCollege />} />
            <Route path="/mba-colleges/:slug" element={<MbaCollegeSlug />} />
            <Route path="/mba-colleges/:slug/shortlisting-criteria" element={<IimShortlistingCollege />} />
            <Route path="/mba-colleges/:slug/:tab" element={<CollegeTabPage />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>
    </QueryClientProvider>,
  );
}

const canonical = () => document.head.querySelector('link[rel="canonical"]')?.getAttribute("href");
const hrefs = () => Array.from(document.querySelectorAll("a[href]")).map((a) => a.getAttribute("href") ?? "");
const ld = () =>
  Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((n) => JSON.parse(n.textContent || "null"));

afterEach(() => {
  cleanup();
  useAuthStore.setState({ isAuthenticated: false, isLoginToggle: false, role: null, userId: null });
  localStorage.clear();
});

function fillAndSubmit(button: string) {
  const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  type(/^Overall percentile/, "99");
  type(/^VARC percentile/, "98");
  type(/^DILR percentile/, "98");
  type(/^QA percentile/, "98");
  fireEvent.change(screen.getByLabelText(/^Gender/), { target: { value: "Male" } });
  type(/^Class 10 %/, "92");
  type(/^Class 12 %/, "85");
  type(/^Graduation %/, "75");
  fireEvent.change(screen.getByLabelText(/^Graduation discipline/), { target: { value: "engineering" } });
  type(/^Work experience/, "24");
  fireEvent.click(screen.getByRole("button", { name: button }));
}

describe("registration", () => {
  it("all 21 IIMs have a page: in the route list, prerendered and in the committed sitemap", () => {
    expect(PAGES).toHaveLength(21);
    const published = mbaPublishedRoutes(MBA_SNAPSHOT);
    const sitemap = readFileSync(path.resolve(process.cwd(), "public/sitemap.xml"), "utf8");
    for (const p of PAGES) {
      expect(published).toContain(p);
      expect(ROUTES_JSON).toContain(p);
      expect(STATIC_ROUTES).toContain(p);
      expect(sitemap).toContain(`<loc>https://procounsel.co.in${p}/</loc>`);
      expect(routeToPriority(p)).toBe("0.8");
    }
  });
});

describe("each IIM's page", () => {
  it("has its own title, H1 and self-canonical, with SoftwareApplication, FAQPage and BreadcrumbList schema", async () => {
    const titles = new Set<string>();
    const canonicals = new Set<string>();
    for (const inst of IIMS) {
      const p = iimCallPredictorPath(inst.slug);
      renderAt(p);
      expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(`${inst.shortName} Call Predictor 2027`);
      await waitFor(() => expect(canonical()).toBe(`https://procounsel.co.in${p}/`));
      await waitFor(() => expect(document.title).toContain(`${inst.shortName} Call Predictor 2027`));
      expect(document.title.length).toBeLessThanOrEqual(60);
      titles.add(document.title);
      canonicals.add(canonical()!);
      const types = ld().map((n) => n?.["@type"]);
      expect(types).toEqual(expect.arrayContaining(["SoftwareApplication", "FAQPage", "BreadcrumbList"]));
      const crumbs = ld().find((n) => n?.["@type"] === "BreadcrumbList");
      expect(crumbs.itemListElement.map((c: { name: string }) => c.name)).toEqual(["Home", "MBA", "IIM call predictor", inst.shortName]);
      // Public before any input: the form, weights and minimums sections, FAQs; never a result.
      expect(screen.getByRole("button", { name: `Predict my ${inst.shortName} call` })).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Frequently asked questions" })).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: `Your ${inst.shortName} estimate` })).not.toBeInTheDocument();
      // Linked to the hub, the profile and the 20 other IIMs' pages.
      const links = hrefs();
      expect(links).toContain(MBA_PATHS.callPredictor);
      expect(links).toContain(collegePath(inst.slug));
      for (const other of IIMS) if (other.slug !== inst.slug) expect(links).toContain(iimCallPredictorPath(other.slug));
      // Never a promise of a call ("never guarantees a call" in the caveat is the opposite).
      expect(document.body.textContent).not.toMatch(/\bguaranteed\b|\byou will get (a|an|the) (call|interview)/i);
      cleanup();
    }
    expect(titles.size).toBe(21);
    expect(canonicals.size).toBe(21);
  }, 240_000);

  it("is not a copy of the IIM's shortlisting criteria page: different title, H1 and canonical", async () => {
    renderAt(shortlistingPath("iim-ahmedabad"));
    await waitFor(() => expect(document.title).toMatch(/Shortlisting Criteria/));
    const criteria = { title: document.title, h1: screen.getByRole("heading", { level: 1 }).textContent, canonical: canonical() };
    expect(hrefs()).toContain(iimCallPredictorPath("iim-ahmedabad"));
    cleanup();
    renderAt(iimCallPredictorPath("iim-ahmedabad"));
    await waitFor(() => expect(document.title).toMatch(/Call Predictor/));
    expect(document.title).not.toBe(criteria.title);
    expect(screen.getByRole("heading", { level: 1 }).textContent).not.toBe(criteria.h1);
    expect(canonical()).not.toBe(criteria.canonical);
    // The point tables and worked example stay on the criteria page; this page links to it.
    expect(screen.queryByRole("table", { name: "IIM Ahmedabad worked example" })).not.toBeInTheDocument();
    expect(hrefs()).toContain(shortlistingPath("iim-ahmedabad"));
  }, 60_000);

  it("shows each IIM's weights and minimums exactly as the snapshot has them", () => {
    for (const slug of ["iim-ahmedabad", "iim-calcutta", "iim-sambalpur", "iim-kozhikode"]) {
      const inst = IIMS.find((i) => i.slug === slug)!;
      const policy = compositeFor(slug)!;
      renderAt(iimCallPredictorPath(slug));
      const weights = screen.getByRole("table", { name: `${inst.shortName} shortlisting score weights` });
      const rows = weights.querySelectorAll("tbody tr");
      expect(rows).toHaveLength(policy.parts.length);
      policy.parts.forEach((part, i) => {
        expect(rows[i].textContent).toContain(part.label);
        expect(rows[i].textContent).toContain(weightLabel(policy, part));
      });
      expect(hrefs()).toContain(policy.source.url);
      const code = programsWithCutoffs(inst)[0];
      const general = thresholdRows(inst, "General", false).find((r) => r.programCode === code)!;
      const table = screen.getByRole("table", { name: `${inst.shortName} ${code} minimums the call predictor checks (${general.policyBatch} policy)` });
      const generalRow = within(table).getByText("General").closest("tr")!;
      const record = general.records.find((r) => !r.gender && r.minWorkExMonths == null) ?? general.records[0];
      expect(generalRow.textContent).toContain(String(record.overall));
      expect(hrefs()).toContain(general.source.url);
      cleanup();
    }
  }, 60_000);

  it("IIM Bangalore: no CAT 2026 percentile minimum, and no minimum table for this year", () => {
    renderAt(iimCallPredictorPath("iim-bangalore"));
    expect(screen.getByRole("heading", { name: "Does IIM Bangalore set a CAT percentile minimum?" })).toBeInTheDocument();
    expect(screen.getByText(/No CAT percentile minimum for the 2027-29 batch\./)).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: /minimums the call predictor checks/ })).not.toBeInTheDocument();
    expect(screen.getAllByText(/publishes no CAT 2026 percentile minimum/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Its 2027-29 policy sets no CAT percentile minimum/).length).toBeGreaterThan(0);
  });

  it("labels last year's figures: IIM Udaipur's minimums and IIM Visakhapatnam's formula", () => {
    renderAt(iimCallPredictorPath("iim-udaipur"));
    expect(screen.getByText(/These are from the 2026-28 \(CAT 2025\) policy, the latest minimums on record for IIM Udaipur\./)).toBeInTheDocument();
    cleanup();
    renderAt(iimCallPredictorPath("iim-visakhapatnam"));
    expect(screen.getByText(/Uses IIM Visakhapatnam.s 2026-28 \(CAT 2025\) policy, the latest official one/)).toBeInTheDocument();
  });

  it("an IIM that publishes no weights says so and still checks the minimums", () => {
    renderAt(iimCallPredictorPath("iim-nagpur"));
    expect(screen.getByText("No shortlisting weights published.")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "IIM Nagpur shortlisting score weights" })).not.toBeInTheDocument();
    expect(screen.getByRole("table", { name: /IIM Nagpur .* minimums the call predictor checks/ })).toBeInTheDocument();
  });

  it("an unknown slug goes to the all-IIM predictor", async () => {
    renderAt("/iim-call-predictor/iim-atlantis");
    await waitFor(() => expect(canonical()).toBe("https://procounsel.co.in/iim-call-predictor/"));
  });
});

describe("the result", () => {
  it("signed out: locked, with the profile saved for the lead; signed in: one IIM, its composite and the gap", () => {
    Element.prototype.scrollIntoView = vi.fn();
    renderAt(iimCallPredictorPath("iim-ahmedabad"));
    fillAndSubmit("Predict my IIM Ahmedabad call");
    expect(screen.getByRole("button", { name: "Log in to see my IIM Ahmedabad result" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Your IIM Ahmedabad estimate" })).not.toBeInTheDocument();
    for (const gap of document.querySelectorAll('[data-testid="gap-to-figure"]')) expect(gap.closest("[inert]")).not.toBeNull();
    const saved = JSON.parse(localStorage.getItem("pc_predictor_search") || "null");
    expect(saved).toMatchObject({ exam: "CAT", tool: "IIM Ahmedabad Call Predictor" });
    expect(saved.summary).toMatch(/^CAT 99 %ile .* → IIM Ahmedabad: clears the official minimum, composite 87\.93 \/ 100 \(estimate\)$/);

    act(() => useAuthStore.setState({ isAuthenticated: true }));
    expect(screen.getByRole("heading", { name: "Your IIM Ahmedabad estimate" })).toBeInTheDocument();
    // Same figure as the all-IIM predictor: 65 × 0.99 + 35 × 25.6 / 38.
    expect(screen.getByText("87.93 / 100")).toBeInTheDocument();
    expect(document.querySelectorAll("#result ol > li")).toHaveLength(1);
    expect(screen.getByRole("table", { name: "Your IIM Ahmedabad score, part by part" })).toBeInTheDocument();
    expect(screen.getByTestId("gap-to-figure")).toBeInTheDocument();
    expect(hrefs()).toContain(`${MBA_PATHS.callPredictor}?percentile=99`);
  }, 30_000);

  it("IIM Bangalore's result shows no numeric gap (no minimum to be short of)", () => {
    Element.prototype.scrollIntoView = vi.fn();
    act(() => useAuthStore.setState({ isAuthenticated: true }));
    renderAt(iimCallPredictorPath("iim-bangalore"));
    fillAndSubmit("Predict my IIM Bangalore call");
    const result = document.querySelector("#result") as HTMLElement;
    expect(within(result).getByText(/^No CAT percentile minimum/)).toBeInTheDocument();
    expect(within(result).queryByTestId("gap-to-figure")).not.toBeInTheDocument();
  }, 30_000);
});

describe("linked from the hub and from each IIM's profile", () => {
  it("the all-IIM predictor links all 21 pages", () => {
    renderAt(MBA_PATHS.callPredictor);
    const links = hrefs();
    for (const p of PAGES) expect(links).toContain(p);
  }, 30_000);

  it("each IIM's profile links its own call predictor", () => {
    for (const inst of IIMS) {
      renderAt(collegePath(inst.slug));
      expect(hrefs(), inst.slug).toContain(iimCallPredictorPath(inst.slug));
      cleanup();
    }
  }, 240_000);
});
