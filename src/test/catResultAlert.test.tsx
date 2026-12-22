import { afterEach, describe, expect, it, vi } from "vitest";
const noteLeadActivity = vi.hoisted(() => vi.fn());
vi.mock("@/api/leads", async (original) => ({ ...(await original<typeof import("@/api/leads")>()), noteLeadActivity }));
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useAuthStore } from "@/store/AuthStore";
import { BUILD_DATE } from "@/lib/clientReady";
import { ResultAlertCard } from "@/components/mba-public/ResultAlertCard";
import { catResultAlertCopy } from "@/lib/catResultAlert";
import Cat2026Result from "@/pages/mba-public/Cat2026Result";
import CatEligibilityTool from "@/pages/mba-public/CatEligibilityTool";
import IimCallPredictor from "@/pages/mba-public/IimCallPredictor";
import MbaAdmissionGuide from "@/pages/mba-public/MbaAdmissionGuide";
import CatExamPattern from "@/pages/mba-public/CatExamPattern";
import { renderRoute } from "./catResultDayHarness";

/**
 * "WhatsApp me when the CAT result is out": behind the free login, consent
 * never pre-ticked, the messages spelled out, and after the result it becomes
 * an IIM shortlist alert. No real request is ever sent from these tests:
 * noteLeadActivity is mocked and fetch rejects.
 */

vi.mock("@/components/leads/QuickLeadForm", () => ({ default: () => <div data-testid="quick-lead-form" /> }));

afterEach(() => {
  useAuthStore.setState({ isAuthenticated: false, isLoginToggle: false, role: null, userId: null, returnToPath: null });
  noteLeadActivity.mockClear();
});

const card = () => screen.getByRole("heading", { name: catResultAlertCopy(BUILD_DATE).heading }).closest("[data-track-location]") as HTMLElement;

function renderCard() {
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("no network in tests"))));
  return render(
    <MemoryRouter>
      <ResultAlertCard page="/cat-2026-result" />
    </MemoryRouter>,
  );
}

describe("alert wording follows the CAT season switch", () => {
  it("is a result alert while the result is awaited", () => {
    const c = catResultAlertCopy("2026-12-22", null);
    expect(c.topic).toBe("cat_result");
    expect(c.heading).toBe("WhatsApp me when the CAT result is out");
    expect(c.messages.join(" ")).toMatch(/CAT 2026 result is declared/);
    expect(c.consent).toMatch(/WhatsApp messages about the CAT 2026 result and IIM interview shortlists/);
    expect(c.whatsappText).toMatch(/when the CAT 2026 result is declared/);
  });

  it("becomes an IIM shortlist alert on result day, or after the bulletin's first week of January", () => {
    expect(catResultAlertCopy("2027-01-03", "2027-01-03").heading).toBe("Get IIM shortlist alerts on WhatsApp");
    expect(catResultAlertCopy("2027-01-02", "2027-01-03").topic).toBe("cat_result");
    expect(catResultAlertCopy("2027-01-07", null).topic).toBe("cat_result");
    const after = catResultAlertCopy("2027-01-08", null);
    expect(after.topic).toBe("iim_shortlists");
    expect(JSON.stringify(after)).not.toMatch(/CAT 2026 result is declared|when the CAT result is out/);
  });
});

describe("the alert card", () => {
  it("signed out: says what messages they would get and opens the login; no consent box or WhatsApp link yet", () => {
    renderCard();
    const c = card();
    for (const m of catResultAlertCopy(BUILD_DATE).messages) expect(within(c).getByText(m)).toBeInTheDocument();
    expect(within(c).queryByRole("checkbox")).toBeNull();
    expect(c.querySelector('a[href*="wa.me"]')).toBeNull();
    fireEvent.click(within(c).getByRole("button", { name: "Log in free to turn on alerts" }));
    expect(useAuthStore.getState().isLoginToggle).toBe(true);
    expect(noteLeadActivity).not.toHaveBeenCalled();
  });

  it("signed in: consent starts unticked and the WhatsApp button is disabled until it is ticked", () => {
    useAuthStore.setState({ isAuthenticated: true });
    renderCard();
    const c = card();
    const box = within(c).getByRole("checkbox", { name: catResultAlertCopy(BUILD_DATE).consent });
    expect(box).not.toBeChecked();
    expect(within(c).getByRole("button", { name: catResultAlertCopy(BUILD_DATE).button })).toBeDisabled();
    expect(c.querySelector('a[href*="wa.me"]')).toBeNull();

    fireEvent.click(box);
    const link = within(c).getByRole("link", { name: catResultAlertCopy(BUILD_DATE).button });
    const href = link.getAttribute("href")!;
    expect(href).toMatch(/^https:\/\/wa\.me\/\d{10,}\?text=/);
    expect(decodeURIComponent(href.split("text=")[1])).toBe(catResultAlertCopy(BUILD_DATE).whatsappText);
    expect(noteLeadActivity).not.toHaveBeenCalled();

    fireEvent.click(link);
    expect(noteLeadActivity).toHaveBeenCalledTimes(1);
    const [activity, extra] = noteLeadActivity.mock.calls[0];
    expect(activity).toMatch(new RegExp(`^${catResultAlertCopy(BUILD_DATE).activity}`));
    expect(activity).toMatch(/consent box ticked/);
    expect(activity).toMatch(/\/cat-2026-result/);
    expect(extra).toEqual({ interestedExamName: "CAT", interestedCourseName: "MBA" });
    expect(within(c).getByRole("status").textContent).toMatch(/Tap send in WhatsApp/);
  });

  it("signing out again hides the consent box", () => {
    useAuthStore.setState({ isAuthenticated: true });
    renderCard();
    expect(within(card()).getByRole("checkbox")).toBeInTheDocument();
    act(() => useAuthStore.setState({ isAuthenticated: false }));
    expect(within(card()).queryByRole("checkbox")).toBeNull();
  });
});

describe("the alert is on every key CAT page, once, outside the tool results", () => {
  it.each([
    ["/cat-2026-result", <Cat2026Result />],
    ["/cat-college-predictor", <CatEligibilityTool />],
    ["/iim-call-predictor", <IimCallPredictor />],
    ["/mba-admission-2027", <MbaAdmissionGuide />],
    ["/mba-entrance-exams/cat", <CatExamPattern />],
  ] as const)("%s", (path, element) => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("no network in tests"))));
    renderRoute(path, element);
    const alerts = document.querySelectorAll('[data-track-location="cat_result_alert"]');
    expect(alerts).toHaveLength(1);
    expect(alerts[0].closest("[inert]")).toBeNull();
    expect(screen.getByRole("heading", { name: catResultAlertCopy(BUILD_DATE).heading })).toBeInTheDocument();
  });
});
