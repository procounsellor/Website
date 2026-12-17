import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import EntranceExamsHub from "@/pages/mba-public/EntranceExamsHub";
import CatExamPattern from "@/pages/mba-public/CatExamPattern";
import CollegeTabPage from "@/pages/mba-public/CollegeTabPage";
import FreeCatMockTest from "@/pages/mba-public/FreeCatMockTest";
import { capRound, isLastCycleDeadline } from "@/lib/mbaCollegeText";

const text = (path: string, route: string, element: React.ReactElement) =>
  renderToString(
    <HelmetProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={route} element={element} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  )
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&rsquo;/g, "'")
    .replace(/\s+/g, " ");

describe("facts from a finished exam or cycle are not shown as current", () => {
  it("the exams hub never gives a held CAT as the next test", () => {
    const t = text("/mba-entrance-exams", "/mba-entrance-exams", <EntranceExamsHub />);
    expect(t).toContain("CAT 2027 dates not announced yet (CAT 2026 was held on Sunday, 29 Nov 2026)");
  });

  it("the CAT page does not invite objections and gives last year's question counts", () => {
    const t = text("/mba-entrance-exams/cat", "/mba-entrance-exams/cat", <CatExamPattern />);
    expect(t).not.toMatch(/raise objections/i);
    expect(t).toMatch(/Not published yet CAT 2025: \d+/);
  });

  it("IIEST Shibpur's 2026 deadline is called last cycle's", () => {
    const t = text("/mba-colleges/iiest-shibpur-soms/admission", "/mba-colleges/:slug/:tab", <CollegeTabPage />);
    expect(t).toContain("last cycle's deadline was 30 Mar 2026");
    expect(t).not.toContain("The last date to apply for 2027 was");
    expect(isLastCycleDeadline("2026-03-30")).toBe(true);
    expect(isLastCycleDeadline("2026-10-31")).toBe(false);
    expect(isLastCycleDeadline("2026-12")).toBe(false);
  });

  it("JBIMS's closing percentile names its CAP round", () => {
    const t = text("/mba-colleges/jbims-mumbai/cutoff", "/mba-colleges/:slug/:tab", <CollegeTabPage />);
    expect(t).toContain("allotted a seat in CAP Round I");
    expect(t).toContain("Closing, CAP Round I");
    expect(capRound({ notes: null, category: "General" })).toBeNull();
  });

  it("the CAT mock page does not talk about the weeks before a held CAT", () => {
    expect(text("/free-cat-mock-test", "/free-cat-mock-test", <FreeCatMockTest />)).not.toMatch(/last weeks before CAT/);
  });

  it("Mettle has no way to skip to a report", () => {
    expect(readFileSync("src/pages/MettleAssessment.tsx", "utf8")).not.toMatch(/devSkip|AI Report<\/button>|get\("dev"\)/);
  });
});
