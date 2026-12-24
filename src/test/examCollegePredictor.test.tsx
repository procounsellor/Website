import type { ComponentType } from "react";
import { existsSync } from "node:fs";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NEET_API_URL } from "@/api/neetApiBase";
import { PREDICTORS } from "@/components/predictors/predictorList";
import { EXAM_PREDICTOR_ROUTES, EXAM_PREDICTOR_SLUGS } from "@/lib/examPredictorRoutes.mjs";
import ClatCollegePredictor from "@/pages/exam-predictors/ClatCollegePredictor";

const answer = {
  metric: "rank", year: "2026", round: "final", total: 1,
  colleges: [{
    college: "Test Law University", city: "Pune", state: "Maharashtra", chance: "High", cutoff: 900,
    courses: ["BA LLB", "BBA LLB"].map((course) => ({ course, quota: "Maharashtra", gender: null, cutoff: 900, maxScore: null, kind: "closing", note: null, chance: "High", year: "2026", round: "final", sourceUrl: "https://x" })),
  }],
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function open(path = "/clat-college-predictor", Page: ComponentType = ClatCollegePredictor) {
  window.history.replaceState(null, "", path);
  return render(
    <HelmetProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[path]}><Page /></MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );
}
const calls = () => vi.mocked(fetch).mock.calls.filter(([url]) => String(url).includes("/exam-predictors/"));

describe("exam college predictor", () => {
  beforeEach(() => vi.stubGlobal("fetch", vi.fn(async () => json(answer))));

  it("asks for a rank before it calls the service", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Predict colleges" }));
    expect(screen.getByText("Enter your rank")).toBeInTheDocument();
    expect(calls()).toHaveLength(0);
  });

  it("sends the rank and category, and lists the colleges", async () => {
    open("/clat-college-predictor?rank=800");
    expect(screen.getByLabelText("CLAT All India Rank")).toHaveValue(800);
    fireEvent.click(screen.getByRole("button", { name: "Predict colleges" }));
    expect(await screen.findByText("Test Law University")).toBeInTheDocument();
    const [url, init] = calls()[0];
    expect(String(url)).toBe(`${NEET_API_URL}/api/v1/exam-predictors/clat/predict`);
    expect(JSON.parse(String(init!.body))).toEqual({ value: 800, category: "General", limit: 500 });
  });

  it("filters the list by chance", async () => {
    const [first] = answer.colleges;
    const reach = { ...first, college: "Reach Law University", chance: "Low", courses: [{ ...first.courses[0], chance: "Low" }] };
    vi.mocked(fetch).mockImplementation(async () => json({ ...answer, total: 2, colleges: [first, reach] }));
    open("/clat-college-predictor?rank=800");
    fireEvent.click(screen.getByRole("button", { name: "Predict colleges" }));
    fireEvent.click(await screen.findByRole("button", { name: /Reach\s*1/, hidden: true }));
    expect(screen.getByText("Reach Law University")).toBeInTheDocument();
    expect(screen.queryByText("Test Law University")).toBeNull();
  });

  it("retries once, then offers a retry with the details kept", async () => {
    vi.mocked(fetch).mockImplementation(async () => json({}, 503));
    open("/clat-college-predictor?rank=800");
    fireEvent.click(screen.getByRole("button", { name: "Predict colleges" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("couldn't load your college list"));
    expect(calls()).toHaveLength(2);
    expect(screen.getByLabelText("CLAT All India Rank")).toHaveValue(800);
  });

  it("every predictor has its data file and is on the predictors page", () => {
    for (const slug of EXAM_PREDICTOR_SLUGS) expect(existsSync(`src/data/examPredictors/${slug}.json`)).toBe(true);
    const listed = PREDICTORS.map((p) => p.path);
    for (const path of EXAM_PREDICTOR_ROUTES) expect(listed).toContain(path);
  });
});

it("MH-CET Law always sends the course and seat type, whose percentiles can't be mixed", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => json(answer)));
  const { default: Page } = await import("@/pages/exam-predictors/MhCetLawCollegePredictor");
  open("/mh-cet-law-college-predictor?percentile=94", Page);
  fireEvent.click(screen.getByRole("button", { name: "Predict colleges" }));
  await screen.findByText("Test Law University");
  expect(JSON.parse(String(calls()[0][1]!.body))).toMatchObject({ value: 94, course: "(5 years)", quota: "Maharashtra", gender: "Male" });
});

it("CUET PG needs the course the paper was for", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => json({ ...answer, metric: "score" })));
  const { default: Page } = await import("@/pages/exam-predictors/CuetPgCollegePredictor");
  open("/cuet-pg-college-predictor?score=180", Page);
  fireEvent.click(screen.getByRole("button", { name: "Predict colleges" }));
  expect(screen.getByText("Enter the course you took the paper for")).toBeInTheDocument();
  expect(calls()).toHaveLength(0);
  fireEvent.change(screen.getByLabelText("Course"), { target: { value: "Economics" } });
  fireEvent.click(screen.getByRole("button", { name: "Predict colleges" }));
  await screen.findByText("Test Law University");
  expect(JSON.parse(String(calls()[0][1]!.body))).toMatchObject({ value: 180, max_score: 300, university: "Delhi University", course: "Economics" });
});
