import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AIIMS_INSTITUTES, NIT_INSTITUTES, engineeringCollegePath, medicalCollegePath } from "@/lib/engMedCollegeRoutes.mjs";
import EngineeringCollegePage from "@/pages/eng-med/EngineeringCollegePage";
import MedicalCollegePage from "@/pages/eng-med/MedicalCollegePage";
import { AfterResultReading } from "@/components/mba-public/MbaPublicUi";
import { FaqSection, faqPageJsonLd } from "@/components/common/FaqSection";
import { counsellorsContent, probuddiesContent } from "@/components/SEO/seoContent";
import { isPublished } from "@/lib/mbaPublic";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderAt(path: string, routes: Record<string, ReactElement>) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("[]", { status: 200 })));
  return render(
    <HelmetProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            {Object.entries(routes).map(([p, el]) => (
              <Route key={p} path={p} element={el} />
            ))}
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );
}

const peerLinks = (heading: RegExp) => {
  const section = screen.getByRole("heading", { name: heading }).closest("section") as HTMLElement;
  return within(section).getAllByRole("link").map((a) => a.getAttribute("href") ?? "");
};

describe("college pages link to their peers, not only to the hub", () => {
  it("an NIT page links to six other NIT pages", () => {
    const slug = NIT_INSTITUTES[0].slug;
    renderAt(engineeringCollegePath(slug), { "/engineering-colleges/:slug": <EngineeringCollegePage /> });
    const links = peerLinks(/Compare similar NITs/);
    expect(links).toHaveLength(6);
    expect(new Set(links).size).toBe(6);
    expect(links).not.toContain(engineeringCollegePath(slug));
    for (const l of links) expect(l).toMatch(/^\/engineering-colleges\/[a-z-]+$/);
  });

  it("an AIIMS page links to six other AIIMS pages", () => {
    const slug = AIIMS_INSTITUTES[0].slug;
    renderAt(medicalCollegePath(slug), { "/medical-colleges/:slug": <MedicalCollegePage /> });
    const links = peerLinks(/Compare other AIIMS/);
    expect(links).toHaveLength(6);
    expect(links).not.toContain(medicalCollegePath(slug));
    for (const l of links) expect(l).toMatch(/^\/medical-colleges\/aiims-[a-z-]+$/);
  });

  it("East city pages link to Guwahati, the only Northeast city", async () => {
    const { default: CounsellingCityPage } = await import("@/pages/counselling/CounsellingCityPage");
    renderAt("/counselling/patna", { "/counselling/:city": <CounsellingCityPage /> });
    expect(screen.getByRole("link", { name: "Counselling in Guwahati" })).toHaveAttribute("href", "/counselling/guwahati");
  });
});

describe("after-result reading links", () => {
  it("lists only published guides and never the current page", () => {
    const current = "/mba-resources/good-cat-percentile";
    render(
      <MemoryRouter>
        <AfterResultReading current={current} />
      </MemoryRouter>,
    );
    const links = screen.getAllByRole("link").map((a) => a.getAttribute("href") ?? "");
    expect(links.length).toBeGreaterThanOrEqual(5);
    expect(links).not.toContain(current);
    for (const l of links) expect(isPublished(l)).toBe(true);
  });
});

describe("FAQ schema matches the visible FAQs", () => {
  it("FaqSection renders every question that faqPageJsonLd marks up", () => {
    const faqs = [
      { q: "How does it work?", a: "It compares your rank with last year's closing ranks." },
      { q: "Is it free?", a: "Yes. The full result needs a free login." },
    ];
    render(<FaqSection faqs={faqs} />);
    const schema = faqPageJsonLd(faqs);
    expect(schema["@type"]).toBe("FAQPage");
    for (const item of schema.mainEntity) {
      expect(screen.getByRole("heading", { level: 3, name: item.name })).toBeInTheDocument();
      expect(screen.getByText(item.acceptedAnswer.text)).toBeInTheDocument();
    }
  });

  it("the counsellor-listing and ProBuddies guides have FAQs to mark up", () => {
    expect(counsellorsContent.faqs?.length).toBeGreaterThan(0);
    expect(probuddiesContent.faqs?.length).toBeGreaterThan(0);
  });
});
