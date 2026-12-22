import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { render } from "@testing-library/react";
import { CLAIMS_BEFORE_RESULT, matching, renderRoute, seenText } from "./catResultDayHarness";

/**
 * Result day rehearsal, the day before: RESULT_DECLARED_ON is still null (as
 * in src/lib/catSeason.ts today) and the build day is inside the bulletin's
 * "first week of January". No key CAT page may claim the result is out or name
 * a result date; the WhatsApp alert offers the result alert.
 */

const { TODAY } = vi.hoisted(() => ({ TODAY: "2027-01-04" }));

vi.mock("@/lib/catSeason", async (importOriginal) => {
  const { withDeclared } = await import("./catResultDayHarness");
  return withDeclared(await importOriginal(), null);
});
vi.mock("@/lib/clientReady", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/clientReady")>()),
  BUILD_DATE: TODAY,
  useToday: () => TODAY,
}));
vi.mock("@/components/leads/QuickLeadForm", () => ({ default: () => <div data-testid="quick-lead-form" /> }));
vi.mock("@/api/procounselApi", () => ({ procounselApi: { get: vi.fn(async () => ({ data: { answers: {} } })) } }));

import Cat2026Result from "@/pages/mba-public/Cat2026Result";
import CatExamPattern from "@/pages/mba-public/CatExamPattern";
import Cat2026AnswerKey from "@/pages/mba-public/Cat2026AnswerKey";
import CatPercentilePredictor from "@/pages/mba-public/CatPercentilePredictor";
import CatEligibilityTool from "@/pages/mba-public/CatEligibilityTool";
import IimCallPredictor from "@/pages/mba-public/IimCallPredictor";
import CatScoreCalculator from "@/pages/mba-public/CatScoreCalculator";
import MbaAdmissionGuide from "@/pages/mba-public/MbaAdmissionGuide";
import IimShortlists2027 from "@/pages/mba-public/IimShortlists2027";
import ExamSeasonStrip from "@/components/Revamp/home/ExamSeasonStrip";
import { RESULT_DECLARED_ON, catPhase } from "@/lib/catSeason";
import { homeFaqs } from "@/components/SEO/homeSeoContent";
import { catWhenAnswer, examFaqs } from "@/data/homeExams";
import { MBA_GUIDES } from "@/content/mbaGuides";
import { catResultAlertCopy } from "@/lib/catResultAlert";

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${TODAY}T06:00:00Z`));
});
afterAll(() => vi.useRealTimers());
beforeEach(() => vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("no network in tests")))));

const PAGES = [
  ["/cat-2026-result", <Cat2026Result />],
  ["/mba-entrance-exams/cat", <CatExamPattern />],
  ["/cat-2026-answer-key", <Cat2026AnswerKey />],
  ["/cat-percentile-predictor", <CatPercentilePredictor />],
  ["/cat-college-predictor", <CatEligibilityTool />],
  ["/iim-call-predictor", <IimCallPredictor />],
  ["/cat-score-calculator", <CatScoreCalculator />],
  ["/mba-admission-2027", <MbaAdmissionGuide />],
  ["/iim-shortlists-2027", <IimShortlists2027 />],
] as const;

describe("the day before the CAT 2026 result is declared", () => {
  it("the switch is unset and the result is awaited", () => {
    expect(RESULT_DECLARED_ON).toBeNull();
    expect(catPhase(TODAY)).toBe("resultAwaited");
  });

  it.each(PAGES)("%s claims no result and no result date", (path, element) => {
    renderRoute(path, element);
    expect(matching(seenText(), CLAIMS_BEFORE_RESULT)).toEqual([]);
  });

  it("the result page still says awaited, with the bulletin's words and no date of its own", () => {
    renderRoute("/cat-2026-result", <Cat2026Result />);
    expect(document.title).toBe("CAT 2026 Result: Expected Date & Scorecard | ProCounsel");
    const row = [...document.querySelectorAll("tr")].find((tr) => tr.textContent?.startsWith("CAT 2026 result"))!;
    expect(row.textContent).toMatch(/Awaited/);
    expect(row.textContent).toMatch(/no exact date announced/);
    expect(document.body.textContent).toMatch(/WhatsApp me when the CAT result is out/);
  });

  it("home strip, home answers and MBA guides claim no result", () => {
    render(
      <MemoryRouter>
        <ExamSeasonStrip exam="mba" />
      </MemoryRouter>,
    );
    const corpus = `${document.body.textContent}\n${JSON.stringify([homeFaqs, examFaqs(), catWhenAnswer(TODAY), MBA_GUIDES])}`;
    expect(matching(corpus, CLAIMS_BEFORE_RESULT)).toEqual([]);
  });

  it("the WhatsApp alert offers the result alert", () => {
    const copy = catResultAlertCopy(TODAY);
    expect(copy.topic).toBe("cat_result");
    expect(copy.heading).toBe("WhatsApp me when the CAT result is out");
  });
});
