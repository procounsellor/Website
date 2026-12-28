import type { ComponentType } from "react";
import { existsSync } from "node:fs";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { NEET_API_URL } from "@/api/neetApiBase";
import { PREDICTORS } from "@/components/predictors/predictorList";
import { EXAM_PREDICTOR_ROUTES, EXAM_PREDICTOR_SLUGS } from "@/lib/examPredictorRoutes.mjs";
import ClatCollegePredictor from "@/pages/exam-predictors/ClatCollegePredictor";

// Shows which exam a lead would be saved with, without the real form.
vi.mock("@/components/Revamp/home/LeadDialog", () => ({
  default: ({ title, exam }: { title: string; exam?: string }) => <div data-testid="lead-dialog" data-exam={exam}>{title}</div>,
}));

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

  it("never shows the browser's own error when the service can't be reached", async () => {
    vi.mocked(fetch).mockImplementation(async () => { throw new TypeError("Failed to fetch"); });
    open("/clat-college-predictor?rank=800");
    fireEvent.click(screen.getByRole("button", { name: "Predict colleges" }));
    expect(await screen.findByText("Your details are still here, so try again in a minute.")).toBeInTheDocument();
    expect(screen.queryByText(/Failed to fetch/)).toBeNull();
    expect(calls()).toHaveLength(2);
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

describe("new exam predictors: lead exam and seat types", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ ...answer, metric: "percentile" })));
    Element.prototype.scrollIntoView = vi.fn();
    Element.prototype.hasPointerCapture = vi.fn(() => false);
    Element.prototype.releasePointerCapture = vi.fn();
  });

  it("MH-CET Law leads from the admission card are saved as MH-CET Law, not CLAT", async () => {
    const { default: Page } = await import("@/pages/exam-predictors/MhCetLawCollegePredictor");
    open("/mh-cet-law-college-predictor", Page);
    const card = (await screen.findAllByTestId("predictor-apply-card"))[0];
    const action = within(card).queryAllByText("Apply now")[0] ?? within(card).getByText("Get a free counselling call");
    fireEvent.click(action.closest("button")!);
    expect(await screen.findByTestId("lead-dialog")).toHaveAttribute("data-exam", "MH-CET Law");
  });

  it("the counselling call on the card also uses the page's exam", async () => {
    const { CounsellingCall } = await import("@/components/predictors/PredictorPartnerStrip");
    render(<CounsellingCall exam="mba" page="nmat_college_predictor" placement="hero" leadExam="NMAT" />);
    fireEvent.click(screen.getByRole("button", { name: "Get a free counselling call" }));
    const dialog = screen.getByTestId("lead-dialog");
    expect(dialog).toHaveAttribute("data-exam", "NMAT");
    expect(dialog).toHaveTextContent("Free NMAT admission counselling");
  });

  it("MAH MBA CET sends one CAP seat type, and minority seats go with the Minority category", async () => {
    const user = userEvent.setup();
    const { default: Page } = await import("@/pages/exam-predictors/MahMbaCetCollegePredictor");
    open("/mah-mba-cet-college-predictor?percentile=95", Page);
    fireEvent.click(screen.getByRole("button", { name: "Predict colleges" }));
    await screen.findByText("Test Law University");
    expect(JSON.parse(String(calls()[0][1]!.body))).toMatchObject({ value: 95, category: "Open", quota: "State Level seats" });

    await user.click(screen.getByLabelText("Seat type"));
    await user.click(await screen.findByRole("option", { name: "Home University" }));
    fireEvent.click(screen.getByRole("button", { name: "Predict colleges" }));
    await waitFor(() => expect(calls()).toHaveLength(2));
    expect(JSON.parse(String(calls()[1][1]!.body)).quota).toBe("Home University seats, for home university candidates");

    await user.click(screen.getByLabelText("Seat type"));
    await user.click(await screen.findByRole("option", { name: "Minority" }));
    fireEvent.click(screen.getByRole("button", { name: "Predict colleges" }));
    await waitFor(() => expect(calls()).toHaveLength(3));
    expect(JSON.parse(String(calls()[2][1]!.body))).toMatchObject({ category: "Minority", quota: "Minority seats" });

    await user.click(screen.getByLabelText("Category"));
    await user.click(await screen.findByRole("option", { name: "OBC" }));
    fireEvent.click(screen.getByRole("button", { name: "Predict colleges" }));
    await waitFor(() => expect(calls()).toHaveLength(4));
    expect(JSON.parse(String(calls()[3][1]!.body))).toMatchObject({ category: "OBC", quota: "State Level seats" });
  });
});
