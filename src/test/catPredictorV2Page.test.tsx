import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAuthStore } from "@/store/AuthStore";
import { mbaApi, type EligibilityResponse } from "@/api/mba";
import { procounselApi } from "@/api/procounselApi";
import CatEligibilityTool from "@/pages/mba-public/CatEligibilityTool";
import PredictorTierResults from "@/components/mba-public/PredictorTierResults";
import { PREDICTOR_RESULTS_EVENT, predictColleges, type PredictorOutput } from "@/lib/catCollegePredictor";
import type { PredictorProfile } from "@/lib/mbaProfileInput";

/**
 * /cat-college-predictor with CAT College Predictor 2.0: the same form also
 * collects academics, the IIM check still posts to the API (and is remembered),
 * and the all-colleges tiers render behind the same login gate.
 */

vi.mock("@/components/leads/QuickLeadForm", () => ({
  default: ({ heading }: { heading?: string }) => <div data-testid="quick-lead-form">{heading}</div>,
}));

const RESPONSE: EligibilityResponse = {
  input: { category: "General", pwd: false, overall: 95.5 },
  results: [],
  counts: { meets_minimum: 0, unknown: 0, below_minimum: 0 },
  methodology: "API methodology text",
  limitations: "API limitations text",
  dataFreshness: { retrievedAt: "2026-12-20", cutoffPolicyBatches: ["2026-28", "2027-29"], note: "n" },
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <HelmetProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/cat-college-predictor"]}>
          <CatEligibilityTool />
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  useAuthStore.setState({ isAuthenticated: false });
  Element.prototype.scrollIntoView = vi.fn();
});

describe("CAT College Predictor 2.0 on /cat-college-predictor", () => {
  it("shows the profile fields in the prerendered form without any network call", () => {
    const post = vi.spyOn(procounselApi, "post");
    renderPage();
    expect(screen.getByLabelText("Graduation %")).toBeInTheDocument();
    expect(screen.getByLabelText("Graduation stream")).toBeInTheDocument();
    expect(screen.getByLabelText(/final year of my degree/)).toBeInTheDocument();
    expect(screen.getByLabelText(/4-year degree/)).toBeInTheDocument();
    expect(screen.queryByText("All colleges: IIMs, IITs, FMS, private B-schools and Dubai")).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("posts the IIM check, remembers it, and renders the tiers behind the login gate; announces only when visible", async () => {
    const check = vi.spyOn(mbaApi, "checkEligibility").mockResolvedValue(RESPONSE);
    const events: number[] = [];
    const listener = (e: Event) => events.push((e as CustomEvent).detail.overallPercentile);
    window.addEventListener(PREDICTOR_RESULTS_EVENT, listener);
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText("Overall percentile *"), "95.5");
    await user.type(screen.getByLabelText("VARC percentile"), "90");
    await user.type(screen.getByLabelText("DILR percentile"), "88");
    await user.type(screen.getByLabelText("QA percentile"), "92");
    await user.selectOptions(screen.getByLabelText(/^Gender/), "Male");
    await user.type(screen.getByLabelText("Graduation %"), "80");
    await user.selectOptions(screen.getByLabelText("Graduation stream"), "commerce");
    await user.click(screen.getByRole("button", { name: "Check IIMs and all colleges" }));

    await waitFor(() => expect(check).toHaveBeenCalled());
    expect(check.mock.calls[0][0]).toEqual({ category: "General", pwd: false, gender: "Male", overall: 95.5, varc: 90, dilr: 88, qa: 92 });
    expect(JSON.parse(localStorage.getItem("pc:mbaEligibilityInput") || "null")).toMatchObject({ overall: 95.5 });

    const section = (await screen.findByText("All colleges: IIMs, IITs, FMS, private B-schools and Dubai")).closest("section")!;
    // Signed out: blurred behind the gate, and no pop-up event yet.
    expect(screen.getByRole("button", { name: "Log in to see my IIM list" })).toBeInTheDocument();
    expect(section.closest("[inert]")).not.toBeNull();
    expect(events).toEqual([]);

    act(() => useAuthStore.setState({ isAuthenticated: true }));
    const open = screen.getByText("All colleges: IIMs, IITs, FMS, private B-schools and Dubai").closest("section")!;
    expect(open.closest("[inert]")).toBeNull();
    await waitFor(() => expect(events).toEqual([95.5]));
    expect(within(open).getByRole("heading", { name: /^Profile-based \(\d+\)$/ })).toBeInTheDocument();
    expect(within(open).getByRole("heading", { name: /^International \(2\)$/ })).toBeInTheDocument();
    expect(within(open).getByRole("heading", { name: /^Below minimum \(\d+\)$/ })).toBeInTheDocument();
    expect(within(open).getByText("Not a guarantee of a call or admission. No probabilities are estimated.")).toBeInTheDocument();
    expect(open.textContent).not.toMatch(/chance|probability of|guaranteed/i);
    window.removeEventListener(PREDICTOR_RESULTS_EVENT, listener);
  });

  it("still shows the all-colleges tiers when the IIM checker cannot be reached", async () => {
    vi.spyOn(mbaApi, "checkEligibility").mockRejectedValue(new Error("offline"));
    useAuthStore.setState({ isAuthenticated: true });
    const user = userEvent.setup();
    renderPage();
    await user.type(screen.getByLabelText("Overall percentile *"), "72.3");
    await user.click(screen.getByRole("button", { name: "Check IIMs and all colleges" }));
    expect(await screen.findByText("All colleges: IIMs, IITs, FMS, private B-schools and Dubai")).toBeInTheDocument();
    expect(await screen.findByText(/The checker could not be reached/)).toBeInTheDocument();
  });

  it("asks how to convert a CGPA and blocks the check until chosen", async () => {
    const check = vi.spyOn(mbaApi, "checkEligibility").mockResolvedValue(RESPONSE);
    const user = userEvent.setup();
    renderPage();
    await user.type(screen.getByLabelText("Overall percentile *"), "90");
    await user.selectOptions(screen.getByLabelText("Graduation marks as"), "cgpa");
    await user.type(screen.getByLabelText("CGPA"), "8.2");
    await user.click(screen.getByRole("button", { name: "Check IIMs and all colleges" }));
    expect(await screen.findByText(/Choose how to convert your CGPA/)).toBeInTheDocument();
    expect(check).not.toHaveBeenCalled();
    await user.selectOptions(screen.getByLabelText("Convert CGPA to % using"), "cbse");
    await user.click(screen.getByRole("button", { name: "Check IIMs and all colleges" }));
    await waitFor(() => expect(check).toHaveBeenCalled());
    expect(await screen.findByText(/Graduation used: CGPA 8\.2 × 9\.5 \(CBSE-style formula, chosen by you\) = 77\.9%/)).toBeInTheDocument();
  });
});

describe("PredictorTierResults", () => {
  const profile: PredictorProfile = {
    overall: 95.5, varc: 90, dilr: 88, qa: 92, category: "General", pwd: false, gender: "Male", workexMonths: 0,
    class10: 85, class12: 80, graduationPct: 80, graduationBasis: null, finalYear: false, stream: "commerce", fourYearDegree: false,
  };
  const renderResults = (output: PredictorOutput, onResults = vi.fn()) =>
    render(
      <MemoryRouter>
        <PredictorTierResults output={output} overallPercentile={95.5} onResults={onResults} />
      </MemoryRouter>,
    );

  it("every row shows the admission batch, the gate, a source link and its badges", () => {
    const onResults = vi.fn();
    const output = predictColleges(profile);
    const { container } = renderResults(output, onResults);
    expect(onResults).toHaveBeenCalledWith(expect.objectContaining({ overallPercentile: 95.5 }));
    const rows = container.querySelectorAll("li[data-slug]");
    expect(rows).toHaveLength(output.rows.length);
    for (const row of rows) {
      expect(row.textContent).toMatch(/Admission batch2027-29/);
      expect(row.textContent).toMatch(/Gate/);
      expect(row.querySelector('a[href^="http"]')).not.toBeNull();
    }
    const mumbai = container.querySelector('li[data-slug="iim-mumbai"]')!;
    expect(mumbai.textContent).toContain("2026-28 figures; 2027-29 policy not yet published");
    const liba = container.querySelector('li[data-slug="liba-chennai"]')!;
    expect(within(liba as HTMLElement).getAllByText("Not Verified").length).toBeGreaterThan(0);
    const bimtech = container.querySelector('li[data-slug="bimtech-greater-noida"]')!;
    expect(within(bimtech as HTMLElement).getAllByText("Stale").length).toBeGreaterThan(0);
  });

  it("an empty roster shows a notice, not an empty list", () => {
    const onResults = vi.fn();
    renderResults({ admissionBatch: null, asOf: null, rows: [], groups: predictColleges(profile, { criteria: [], roster: [], asOf: null }).groups, available: false }, onResults);
    expect(screen.getByText(/all-colleges list is being updated/)).toBeInTheDocument();
    expect(onResults).not.toHaveBeenCalled();
  });
});
