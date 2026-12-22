import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { render } from "@testing-library/react";
import { STALE_AFTER_RESULT, WRAPPED, catSeasonSwitchReaders, matching, renderRoute, seenText } from "./catResultDayHarness";

/**
 * Result day rehearsal, the day after the switch: RESULT_DECLARED_ON
 * (src/lib/catSeason.ts) set to a made-up date. Every key CAT page must say the
 * result was declared, with that date, and carry no "expected" / "awaited" /
 * "will be released" wording. The date here is a test value, not a forecast.
 */

const { DECLARED, TODAY } = vi.hoisted(() => ({ DECLARED: "2027-01-05", TODAY: "2027-01-06" }));

vi.mock("@/lib/catSeason", async (importOriginal) => {
  const { withDeclared } = await import("./catResultDayHarness");
  return withDeclared(await importOriginal(), DECLARED);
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
import { RESULT_DECLARED_ON, catPhase, catResultSentence } from "@/lib/catSeason";
import { homeFaqs } from "@/components/SEO/homeSeoContent";
import { catWhenAnswer, examFaqs } from "@/data/homeExams";
import { catResultAlertCopy } from "@/lib/catResultAlert";
import { MBA_GUIDES } from "@/content/mbaGuides";

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${TODAY}T06:00:00Z`));
});
afterAll(() => vi.useRealTimers());
// Never a real request (no lead, no API call) from these renders.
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

describe("the rehearsal itself", () => {
  it("wraps every catSeason function that reads the switch", () => {
    expect(catSeasonSwitchReaders()).toEqual([...WRAPPED].sort());
  });

  it("sees the switch set", () => {
    expect(RESULT_DECLARED_ON).toBe(DECLARED);
    expect(catPhase("2027-01-04")).toBe("resultAwaited");
    expect(catPhase(DECLARED)).toBe("selection");
    expect(catResultSentence()).toMatch(/was declared on 5 Jan 2027/);
  });
});

describe("the day after the CAT 2026 result is declared", () => {
  it.each(PAGES)("%s says it was declared and has no stale result wording", (path, element) => {
    renderRoute(path, element);
    const text = seenText();
    expect(matching(text, STALE_AFTER_RESULT)).toEqual([]);
  });

  it.each([
    ["/cat-2026-result", <Cat2026Result />],
    ["/mba-entrance-exams/cat", <CatExamPattern />],
    ["/cat-2026-answer-key", <Cat2026AnswerKey />],
  ] as const)("%s names the declared date", (path, element) => {
    renderRoute(path, element);
    expect(seenText()).toMatch(/declared on 5 Jan(uary)? 2027/i);
  });

  it("the result page's title, timeline and alert move on", () => {
    renderRoute("/cat-2026-result", <Cat2026Result />);
    expect(document.title).not.toMatch(/Expected/);
    const row = [...document.querySelectorAll("tr")].find((tr) => tr.textContent?.startsWith("CAT 2026 result"))!;
    expect(row.textContent).toMatch(/5 Jan 2027/);
    expect(row.textContent).toMatch(/Done/);
    expect(document.body.textContent).toMatch(/Get IIM shortlist alerts on WhatsApp/);
    expect(document.body.textContent).not.toMatch(/WhatsApp me when the CAT result is out/);
  });

  it("home strip and home answers carry no stale result wording", () => {
    render(
      <MemoryRouter>
        <ExamSeasonStrip exam="mba" />
      </MemoryRouter>,
    );
    const corpus = `${document.body.textContent}\n${JSON.stringify([homeFaqs, examFaqs(), catWhenAnswer(TODAY)])}`;
    expect(matching(corpus, STALE_AFTER_RESULT)).toEqual([]);
  });

  it("no MBA guide carries stale result wording", () => {
    const hits = MBA_GUIDES.flatMap((g) => matching(JSON.stringify(g), STALE_AFTER_RESULT).map((h) => `${g.path} ${h}`));
    expect(hits).toEqual([]);
  });

  it("the WhatsApp alert is about IIM shortlists", () => {
    const copy = catResultAlertCopy(TODAY);
    expect(copy.topic).toBe("iim_shortlists");
    expect(copy.heading).toBe("Get IIM shortlist alerts on WhatsApp");
    expect(JSON.stringify(copy)).not.toMatch(/when the CAT 2026 result is declared/);
  });
});
