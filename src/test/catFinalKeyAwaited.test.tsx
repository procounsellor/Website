import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { render } from "@testing-library/react";
import { CLAIMS_FINAL_KEY, STALE_AFTER_FINAL_KEY, matching, renderRoute, seenText } from "./catResultDayHarness";

/**
 * THE FINAL KEY SWITCH, unset: FINAL_KEY_SEEN_ON is null, as before the CAT
 * Centre put the final answer key up. The old wording comes back (the final
 * key is awaited and follows the objections) and nothing claims it is out.
 */

const { TODAY } = vi.hoisted(() => ({ TODAY: "2026-12-24" }));

vi.mock("@/lib/catSeason", async (importOriginal) => {
  // The result is pinned awaited too: this file is about the days before 23 Dec 2026.
  const { withDeclared, withFinalKey } = await import("./catResultDayHarness");
  return withDeclared(withFinalKey(await importOriginal(), null), null);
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
import CatScoreCalculator from "@/pages/mba-public/CatScoreCalculator";
import MbaAdmissionGuide from "@/pages/mba-public/MbaAdmissionGuide";
import ExamSeasonStrip from "@/components/Revamp/home/ExamSeasonStrip";
import { FINAL_KEY_SEEN_ON, finalKeyOut } from "@/lib/catSeason";
import { homeFaqs } from "@/components/SEO/homeSeoContent";
import { catWhenAnswer, examFaqs } from "@/data/homeExams";
import { MBA_GUIDES } from "@/content/mbaGuides";
import { COUNSELLING_EXAMS } from "@/lib/counsellingExams";
import { CAT_2026_TIMELINE } from "@/content/cat2026Result";
import { catWhatsNew } from "@/content/catWhatsNew";

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${TODAY}T06:00:00Z`));
});
afterAll(() => vi.useRealTimers());
beforeEach(() => vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("no network in tests")))));

const PAGES = [
  ["/cat-2026-answer-key", <Cat2026AnswerKey />],
  ["/cat-2026-result", <Cat2026Result />],
  ["/mba-entrance-exams/cat", <CatExamPattern />],
  ["/cat-score-calculator", <CatScoreCalculator />],
  ["/mba-admission-2027", <MbaAdmissionGuide />],
] as const;

describe("while the CAT 2026 final answer key is awaited", () => {
  it("the switch is unset", () => {
    expect(FINAL_KEY_SEEN_ON).toBeNull();
    expect(finalKeyOut(TODAY)).toBe(false);
  });

  it.each(PAGES)("%s claims no final key", (path, element) => {
    renderRoute(path, element);
    expect(matching(seenText(), CLAIMS_FINAL_KEY)).toEqual([]);
  });

  it("the answer key page has its old wording back", () => {
    renderRoute("/cat-2026-answer-key", <Cat2026AnswerKey />);
    const text = document.body.textContent ?? "";
    expect(text).toMatch(/The final key and the result are awaited, likely by the first week of January 2027 per the bulletin\./);
    expect(text).toMatch(/Awaited; published after objections are reviewed/);
    expect(text).toMatch(/Don’t miss the final key and the result/);
    expect(matching(text, STALE_AFTER_FINAL_KEY).length).toBeGreaterThan(0);
  });

  it("the result timeline still has the final key awaited", () => {
    const m = CAT_2026_TIMELINE.find((x) => x.id === "final-key")!;
    expect(m).toMatchObject({ status: "awaited", when: "Not announced" });
  });

  it("home answers, guides and CAT counselling say awaited, and What's New has no final-key entry", () => {
    render(
      <MemoryRouter>
        <ExamSeasonStrip exam="mba" />
      </MemoryRouter>,
    );
    expect(document.body.textContent).toMatch(/result awaited/);
    expect(catWhenAnswer(TODAY)).toMatch(/the final key and the result are awaited/);
    const cat = COUNSELLING_EXAMS.find((c) => c.slug === "cat-counselling")!;
    expect(cat.updated).toBe("2026-12-12");
    const corpus = `${document.body.textContent}\n${JSON.stringify([homeFaqs, examFaqs(), catWhenAnswer(TODAY), MBA_GUIDES, cat])}`;
    expect(matching(corpus, CLAIMS_FINAL_KEY)).toEqual([]);
    expect(catWhatsNew(TODAY).some((e) => e.id === "cat-final-key")).toBe(false);
  });
});
