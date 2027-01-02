import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import MethodologyPage from "@/pages/Methodology";
import { STATIC_ROUTES, SITEMAP_EXCLUDED_ROUTES, getPrerenderRoutes } from "../../scripts/site-routes.mjs";

afterEach(cleanup);

const renderPage = () =>
  render(
    <HelmetProvider>
      <MemoryRouter>
        <MethodologyPage />
      </MemoryRouter>
    </HelmetProvider>,
  );

describe("/methodology", () => {
  it("is routed, prerendered, in the sitemap, the footer and llms.txt", () => {
    expect(STATIC_ROUTES).toContain("/methodology");
    expect(new Set(getPrerenderRoutes()).has("/methodology")).toBe(true);
    expect(SITEMAP_EXCLUDED_ROUTES.has("/methodology")).toBe(false);
    expect(readFileSync("src/routes/AppRoutes.tsx", "utf8")).toContain('path="/methodology"');
    expect(readFileSync("src/components/layout/Footer.tsx", "utf8")).toContain('to="/methodology"');
    const llms = readFileSync("public/llms.txt", "utf8");
    expect(llms).toContain("https://procounsel.co.in/methodology/");
    expect(llms).toContain("https://procounsel.co.in/llms-full.txt");
  });

  it("asks its questions as headings and links every tool it describes to a real route", () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("How ProCounsel’s predictors and data work");
    expect(screen.getAllByRole("heading", { level: 2 }).every((h) => h.textContent?.trim().endsWith("?"))).toBe(true);
    const routes = readFileSync("src/routes/AppRoutes.tsx", "utf8");
    const toolLinks = screen.getAllByRole("link").map((a) => a.getAttribute("href") ?? "").filter((h) => h !== "/");
    expect(toolLinks.length).toBeGreaterThanOrEqual(12);
    for (const to of toolLinks) expect(routes.includes(`path='${to}'`) || routes.includes(`path="${to}"`) || /^\/(exams|predictors)$/.test(to)).toBe(true);
  });

  it("names no other website and makes no guarantee", () => {
    renderPage();
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/careers360|shiksha|collegedunia|cracku|insideiim|iquanta|vedantu/i);
    expect(text).toMatch(/never a\s+guarantee/);
    expect(text).toMatch(/ProCounsel never promises admission/);
  });
});
