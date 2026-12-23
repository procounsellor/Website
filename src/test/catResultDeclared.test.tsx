import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { render } from "@testing-library/react";
import { STALE_AFTER_RESULT, matching, renderRoute, seenText } from "./catResultDayHarness";

/**
 * THE RESULT SWITCH, set for real: the CAT 2026 result was declared on
 * 23 Dec 2026 (RESULT_DECLARED_ON in src/lib/catSeason.ts). Nothing is mocked
 * in catSeason here: every page reads the real switch, on the build day of the
 * deploy. The rehearsal with a made-up date is catResultDayAfter.
 */

const { DECLARED, TODAY } = vi.hoisted(() => ({ DECLARED: "2026-12-23", TODAY: "2026-12-23" }));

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
import CatEligibilityTool from "@/pages/mba-public/CatEligibilityTool";
import MbaAdmissionGuide from "@/pages/mba-public/MbaAdmissionGuide";
import MbaExamCalendar from "@/pages/mba-public/MbaExamCalendar";
import CatScoreCalculator from "@/pages/mba-public/CatScoreCalculator";
import ExamSeasonStrip from "@/components/Revamp/home/ExamSeasonStrip";
import { RESULT_DECLARED_ON, catPhase } from "@/lib/catSeason";
import { CAT_2026_RESULT_UPDATED, CAT_2026_TIMELINE } from "@/content/cat2026Result";
import { examInfo } from "@/lib/mbaPublic";
import { COUNSELLING_EXAMS } from "@/lib/counsellingExams";
import { catWhenAnswer, examFaqs } from "@/data/homeExams";
import { homeFaqs } from "@/components/SEO/homeSeoContent";
import { catWhatsNew } from "@/content/catWhatsNew";
import { catResultAlertCopy } from "@/lib/catResultAlert";

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${TODAY}T12:00:00Z`));
});
afterAll(() => vi.useRealTimers());
beforeEach(() => vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("no network in tests")))));

describe("the CAT 2026 result switch", () => {
  it("is set to 23 Dec 2026, and the tracker was checked that day", () => {
    expect(RESULT_DECLARED_ON).toBe(DECLARED);
    expect(CAT_2026_RESULT_UPDATED).toBe(DECLARED);
    expect(catPhase(TODAY)).toBe("selection");
    expect(catPhase("2026-12-22")).toBe("resultAwaited");
    const result = CAT_2026_TIMELINE.find((m) => m.id === "result")!;
    expect(result.status).toBe("done");
    expect(result.when).toBe("Declared on 23 Dec 2026");
  });
});

describe("on the day the CAT 2026 result was declared", () => {
  it.each([
    ["/cat-2026-result", <Cat2026Result />],
    ["/mba-entrance-exams/cat", <CatExamPattern />],
    ["/cat-2026-answer-key", <Cat2026AnswerKey />],
    ["/cat-college-predictor", <CatEligibilityTool />],
    ["/mba-admission-2027", <MbaAdmissionGuide />],
    ["/mba-resources/mba-exam-calendar-2027", <MbaExamCalendar />],
    ["/cat-score-calculator", <CatScoreCalculator />],
  ] as const)("%s has no stale result wording", (path, element) => {
    renderRoute(path, element);
    expect(matching(seenText(), STALE_AFTER_RESULT)).toEqual([]);
  });

  it("the CAT exam page's dates table shows the result as declared, citing iimcat.ac.in", () => {
    const row = examInfo("cat")!.dates.find((d) => d.label === "Result")!;
    expect(row.value).toBe("Declared on 23 Dec 2026; scorecards are in the candidate login on iimcat.ac.in");
    expect(row.tentative).toBe(false);
    expect(row.iso).toBe(DECLARED);
    expect(row.source.url).toBe("https://iimcat.ac.in/");
    renderRoute("/mba-entrance-exams/cat", <CatExamPattern />);
    expect(seenText()).not.toMatch(/likely (to be declared )?by the first week of January/i);
  });

  it("CAT counselling, the home answers and What's New say the result is out", () => {
    const cat = COUNSELLING_EXAMS.find((c) => c.slug === "cat-counselling")!;
    const corpus = JSON.stringify(cat);
    expect(corpus).toMatch(/the result is out/);
    expect(corpus).not.toMatch(/before the (CAT )?result/);
    expect(corpus).toMatch(/When should I start interview preparation\?/);
    expect(matching(corpus, STALE_AFTER_RESULT)).toEqual([]);
    expect(catWhenAnswer(TODAY)).toMatch(/declared on 23 Dec 2026/);
    expect(catWhenAnswer("2026-12-22")).not.toMatch(/declared on/);
    render(
      <MemoryRouter>
        <ExamSeasonStrip exam="mba" />
      </MemoryRouter>,
    );
    expect(matching(`${document.body.textContent}\n${JSON.stringify([homeFaqs, examFaqs()])}`, STALE_AFTER_RESULT)).toEqual([]);
    const entry = catWhatsNew(TODAY).find((e) => e.id === "cat-result")!;
    expect(entry.date).toBe(DECLARED);
    expect(entry.text).toMatch(/declared on 23 Dec 2026/);
  });

  it("the WhatsApp alert moves on to IIM shortlists", () => {
    expect(catResultAlertCopy(TODAY).topic).toBe("iim_shortlists");
  });
});
