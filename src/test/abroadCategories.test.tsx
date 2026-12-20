import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/api/foreignStudent", () => ({ createForeignStudent: vi.fn(() => Promise.resolve({ status: true })) }));
vi.mock("@/api/leads", () => ({ captureLead: vi.fn(() => Promise.resolve({})) }));
// The abroad-universities API is not reachable in tests: the pages fall back to the bundled list.
vi.mock("@/api/abroadUniversities", () => ({
  fetchAbroadUniversities: vi.fn(() => Promise.reject(new Error("offline"))),
  fetchAbroadUniversity: vi.fn(() => Promise.reject(new Error("offline"))),
  fetchFeaturedAbroadUniversities: vi.fn(() => Promise.reject(new Error("offline"))),
}));

import StudyAbroadUniversities from "@/pages/StudyAbroadUniversities";
import { ABROAD_UNIVERSITIES } from "@/data/abroadUniversities";
import {
  ABROAD_CATEGORIES,
  ART_DESIGN_SCHOOL_KEYS,
  BUSINESS_SCHOOL_KEYS,
  abroadCategoryBySlug,
  universitiesInCategory,
} from "@/lib/abroadCategories";
import { ABROAD_CATEGORY_ROUTES, ABROAD_CATEGORY_SLUGS } from "@/lib/abroadCategoryRoutes.mjs";
import { fitTitle } from "@/lib/seoTitle";
import { STATIC_ROUTES } from "../../scripts/site-routes.mjs";

/**
 * Study-abroad university categories (/study-abroad/<category>): level and
 * route pages built from each university's own data, and specialist-school
 * pages from a named list of institutions.
 */

function renderAt(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <HelmetProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/study-abroad/universities" element={<StudyAbroadUniversities />} />
            {ABROAD_CATEGORY_ROUTES.map((p) => (
              <Route key={p} path={p} element={<StudyAbroadUniversities />} />
            ))}
          </Routes>
        </MemoryRouter>
      </HelmetProvider>
    </QueryClientProvider>,
  );
}

const keys = new Set(ABROAD_UNIVERSITIES.map((u) => `${u.country}/${u.slug}`));

describe("category data", () => {
  it("has one definition per route, and every route is prerendered and in the sitemap", () => {
    expect(ABROAD_CATEGORIES.map((c) => c.slug)).toEqual([...ABROAD_CATEGORY_SLUGS]);
    for (const p of ABROAD_CATEGORY_ROUTES) expect(STATIC_ROUTES).toContain(p);
  });

  it("names only universities that are on the list", () => {
    for (const k of [...BUSINESS_SCHOOL_KEYS, ...ART_DESIGN_SCHOOL_KEYS]) expect(keys.has(k), k).toBe(true);
    expect(universitiesInCategory(abroadCategoryBySlug("business-schools")!)).toHaveLength(BUSINESS_SCHOOL_KEYS.size);
    expect(universitiesInCategory(abroadCategoryBySlug("art-design-schools")!)).toHaveLength(ART_DESIGN_SCHOOL_KEYS.size);
  });

  it("every category lists at least one university", () => {
    for (const c of ABROAD_CATEGORIES) expect(universitiesInCategory(c).length, c.slug).toBeGreaterThan(0);
  });

  it("level pages follow the list's filter rule; diplomas count only when listed", () => {
    const ug = universitiesInCategory(abroadCategoryBySlug("undergraduate-universities")!);
    expect(ug.every((u) => u.levels.includes("Undergraduate") || u.levels.includes("All study levels"))).toBe(true);
    const dip = universitiesInCategory(abroadCategoryBySlug("diploma-certificate-colleges")!);
    expect(dip.every((u) => u.levels.includes("Diploma / certificate"))).toBe(true);
  });

  it("titles fit the 60-character limit with the brand", () => {
    for (const c of ABROAD_CATEGORIES) expect(`${c.title} | ProCounsel`.length, c.slug).toBeLessThanOrEqual(60);
    for (const c of ABROAD_CATEGORIES) expect(fitTitle(c.title)).toBe(c.title);
  });
});

describe("category pages", () => {
  it("the business-schools page lists exactly the named schools, with an A to Z link to each", async () => {
    renderAt("/study-abroad/business-schools");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Business and management schools abroad");
    expect(screen.getByRole("combobox", { name: "Country" })).toBeInTheDocument();
    const az = screen.getByRole("navigation", { name: "All universities: Business and management schools" });
    expect(within(az).getAllByRole("link")).toHaveLength(BUSINESS_SCHOOL_KEYS.size);
    expect(within(az).getByRole("link", { name: "Dublin Business School (Ireland)" })).toHaveAttribute(
      "href",
      "/study-abroad/universities/ireland/dublin-business-school",
    );
  });

  it("a level page hides the redundant level filter and says how many universities it lists", () => {
    renderAt("/study-abroad/phd-universities");
    expect(screen.queryByRole("combobox", { name: "Study level" })).not.toBeInTheDocument();
    const n = universitiesInCategory(abroadCategoryBySlug("phd-universities")!).length;
    // In the hero and again in the page's FAQ answer.
    expect(screen.getAllByText(new RegExp(`${n} on our list`)).length).toBeGreaterThan(0);
  });

  it("carries its own title, canonical and an ItemList of every university", async () => {
    renderAt("/study-abroad/art-design-schools");
    await waitFor(() => expect(document.title).toContain("Art and Design Schools Abroad"));
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toMatch(/\/study-abroad\/art-design-schools\/?$/);
    const lists = [...document.querySelectorAll('script[type="application/ld+json"]')]
      .map((s) => JSON.parse(s.textContent || "{}"))
      .flatMap((j) => (Array.isArray(j) ? j : [j]))
      .filter((j) => j["@type"] === "ItemList");
    expect(lists[0].numberOfItems).toBe(ART_DESIGN_SCHOOL_KEYS.size);
  });

  it("the universities hub links to every category", () => {
    renderAt("/study-abroad/universities");
    const section = screen.getByRole("heading", { name: "Browse universities by category" }).closest("section")!;
    for (const c of ABROAD_CATEGORIES) {
      expect(within(section).getByRole("link", { name: new RegExp(c.label.replace(/[()]/g, "\\$&")) })).toHaveAttribute("href", c.path);
    }
  });
});
