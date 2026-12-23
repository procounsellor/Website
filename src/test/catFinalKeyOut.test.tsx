import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { render } from "@testing-library/react";
import {
  CLAIMS_BEFORE_RESULT,
  FINAL_KEY_WRAPPED,
  STALE_AFTER_FINAL_KEY,
  catSeasonSwitchReaders,
  matching,
  renderRoute,
  seenText,
} from "./catResultDayHarness";

/**
 * THE FINAL KEY SWITCH, set: FINAL_KEY_SEEN_ON (src/lib/catSeason.ts) is the
 * day the CAT 2026 final answer key was seen on iimcat.ac.in (23 Dec 2026).
 * No CAT page may still call the final key awaited or "next", none may give it
 * a release date, and the result stays awaited (it has not been declared).
 */

const { SEEN, TODAY } = vi.hoisted(() => ({ SEEN: "2026-12-23", TODAY: "2026-12-24" }));

vi.mock("@/lib/catSeason", async (importOriginal) => {
  // Pinned to the hours between the final key and the result (both 23 Dec 2026):
  // the result switch is set too now; its state is tested in catResultDeclared.
  const { withDeclared, withFinalKey } = await import("./catResultDayHarness");
  return withDeclared(withFinalKey(await importOriginal(), SEEN), null);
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
import { CAT_2026_AFTER_EXAM, FINAL_KEY_SEEN_ON, RESULT_DECLARED_ON, catFinalKeySentence, finalKeyOut, withFinalKeyDate } from "@/lib/catSeason";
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

const ldDateModified = () =>
  [...document.querySelectorAll('script[type="application/ld+json"]')]
    .map((s) => s.textContent ?? "")
    .join("\n")
    .match(/"dateModified":\s*"(\d{4}-\d{2}-\d{2})/)?.[1];

describe("the final key switch itself", () => {
  it("wraps every catSeason export that reads FINAL_KEY_SEEN_ON", () => {
    expect(catSeasonSwitchReaders("FINAL_KEY_SEEN_ON")).toEqual([...FINAL_KEY_WRAPPED].sort());
  });

  it("is set, and the result is still not declared", () => {
    expect(FINAL_KEY_SEEN_ON).toBe(SEEN);
    expect(RESULT_DECLARED_ON).toBeNull();
    expect(finalKeyOut(TODAY)).toBe(true);
    expect(finalKeyOut("2026-12-22")).toBe(false);
    expect(catFinalKeySentence(TODAY)).toBe(
      "The CAT 2026 final answer key is out in the candidate login on iimcat.ac.in (seen on the official site on 23 Dec 2026).",
    );
    expect(withFinalKeyDate(TODAY, "2026-12-07")).toBe(SEEN);
    expect(withFinalKeyDate(TODAY, "2026-12-30")).toBe("2026-12-30");
    const row = CAT_2026_AFTER_EXAM.find((r) => r.label === "Final answer key")!;
    expect(row.tentative).toBeUndefined();
    expect(row.value).toBe("Out in the candidate login on iimcat.ac.in (seen on the official site on 23 Dec 2026)");
  });
});

describe("once the CAT 2026 final answer key is out", () => {
  it.each(PAGES)("%s no longer calls the final key awaited, and claims no result", (path, element) => {
    renderRoute(path, element);
    const text = seenText();
    expect(matching(text, STALE_AFTER_FINAL_KEY)).toEqual([]);
    expect(matching(text, CLAIMS_BEFORE_RESULT)).toEqual([]);
  });

  it.each(PAGES)("%s is dated no earlier than the day the key was seen", (path, element) => {
    renderRoute(path, element);
    expect(ldDateModified(), "dateModified in JSON-LD").toBeTruthy();
    expect(ldDateModified()! >= SEEN, ldDateModified()).toBe(true);
  });

  it("the answer key page leads with the final key, seen on the official site, with no release date", () => {
    renderRoute("/cat-2026-answer-key", <Cat2026AnswerKey />);
    const text = document.body.textContent ?? "";
    expect(text).toMatch(/The official CAT 2026 final answer key is out in the candidate login on iimcat\.ac\.in \(seen on the official site on 23 Dec 2026\)/);
    expect(text).not.toMatch(/(released|published) on 23 Dec/i);
    expect(text).not.toMatch(/18 Dec/);
    const row = [...document.querySelectorAll("tr")].find((tr) => tr.textContent?.startsWith("Final answer key"))!;
    expect(row.textContent).toMatch(/Out in the candidate login/);
    expect(text).toMatch(/Don’t miss the result and IIM shortlists/);
    expect(text).toMatch(/likely by the first week of January 2027/);
  });

  it("the result timeline marks the final key done, dated by when it was seen", () => {
    const m = CAT_2026_TIMELINE.find((x) => x.id === "final-key")!;
    expect(m.status).toBe("done");
    expect(m.when).toBe("Out; seen on iimcat.ac.in on 23 Dec 2026");
    expect(CAT_2026_TIMELINE.find((x) => x.id === "result")!.status).toBe("awaited");
  });

  it("home strip, home answers, MBA guides and CAT counselling carry no stale final-key wording", () => {
    render(
      <MemoryRouter>
        <ExamSeasonStrip exam="mba" />
      </MemoryRouter>,
    );
    expect(document.body.textContent).toMatch(/final answer key is out/);
    expect(catWhenAnswer(TODAY)).toMatch(/final answer key is out in the candidate login on iimcat\.ac\.in \(seen on the official site on 23 Dec 2026\)/);
    const cat = COUNSELLING_EXAMS.find((c) => c.slug === "cat-counselling")!;
    expect(cat.updated).toBe(SEEN);
    const corpus = `${document.body.textContent}\n${JSON.stringify([homeFaqs, examFaqs(), catWhenAnswer(TODAY), MBA_GUIDES, cat])}`;
    expect(matching(corpus, STALE_AFTER_FINAL_KEY)).toEqual([]);
    expect(matching(corpus, CLAIMS_BEFORE_RESULT)).toEqual([]);
  });

  it("What's New has a dated, checked entry for the final key, linking to the answer key page", () => {
    const e = catWhatsNew(TODAY).find((x) => x.id === "cat-final-key")!;
    expect(e).toMatchObject({
      date: "2026-12-23",
      dateKind: "checked",
      text: "CAT 2026 final answer key available on iimcat.ac.in (candidate login).",
      href: "/cat-2026-answer-key",
    });
    expect(e.source?.url).toBe("https://iimcat.ac.in");
    expect(catWhatsNew("2026-12-22").some((x) => x.id === "cat-final-key")).toBe(false);
    expect(catWhatsNew(TODAY, null, null).some((x) => x.id === "cat-final-key")).toBe(false);
  });
});
