import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import EnquiryPopup from "@/components/Revamp/shared/EnquiryPopup";
import LoginPromptPopup from "@/components/Revamp/shared/LoginPromptPopup";
import { isPaidLanding, persistPaidVisit } from "@/lib/leadSource";
import { useAuthStore } from "@/store/AuthStore";

/** OpenAI Ads audit: nearly every ad click was on a phone, where the enquiry form never showed. */

const stubWidth = (desktop: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: desktop,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  }));

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <EnquiryPopup />
      <LoginPromptPopup />
    </MemoryRouter>,
  );

const bar = () => document.querySelector("[data-enquiry-bar]")!;
const scrollTo = (y: number) =>
  act(() => {
    Object.defineProperty(window, "scrollY", { value: y, configurable: true });
    window.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(50); // the check runs on the next frame
  });

beforeEach(() => {
  vi.useFakeTimers();
  useAuthStore.setState({ isAuthenticated: false, isLoginToggle: false });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  sessionStorage.clear();
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
});

describe("paid landing detection", () => {
  it("counts ad click ids and paid utm_medium, not utm_source alone", () => {
    expect(isPaidLanding("?gclid=abc")).toBe(true);
    expect(isPaidLanding("?utm_source=chatgpt&utm_medium=cpc")).toBe(true);
    expect(isPaidLanding("?utm_medium=paid_social")).toBe(true);
    expect(isPaidLanding("?utm_source=chatgpt&utm_medium=cpc&utm_campaign=procounsel_admissions")).toBe(true);
    expect(isPaidLanding("?utm_source=openai")).toBe(true);
    expect(isPaidLanding("", "https://chatgpt.com/")).toBe(true);
    expect(isPaidLanding("", "https://www.google.com/")).toBe(false);
    expect(isPaidLanding("", "https://notchatgpt.com.example.org/")).toBe(false);
    expect(isPaidLanding("?utm_source=chatgpt.com")).toBe(false); // without the referrer
    expect(isPaidLanding("?utm_medium=organic")).toBe(false);
    expect(isPaidLanding("")).toBe(false);
  });
});

describe("enquiry form on phones", () => {
  it("a visitor from an ad gets the enquiry form at 10 s as a phone sheet, and never the login prompt", () => {
    stubWidth(false);
    persistPaidVisit("?utm_medium=cpc");
    renderAt("/mba-colleges");
    expect(bar().getAttribute("aria-hidden")).toBe("false"); // bar at once, no scroll needed
    act(() => {
      vi.advanceTimersByTime(9_000);
    });
    expect(screen.queryByText("Quick Enquiry")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(screen.getByText("Quick Enquiry")).toBeTruthy();
    expect(screen.getByRole("dialog", { name: "Quick Enquiry" })).toBeTruthy();
    act(() => {
      screen.getByRole("button", { name: /close enquiry/i }).click();
    });
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.queryByText("Get Free Counselling")).toBeNull();
  });

  it("other phone visitors get a call-back bar once they scroll, which opens the form", () => {
    stubWidth(false);
    renderAt("/blogs");
    expect(bar().getAttribute("aria-hidden")).toBe("true");
    scrollTo(800);
    expect(bar().getAttribute("aria-hidden")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: /talk to a counsellor/i }));
    expect(screen.getByText("Quick Enquiry")).toBeTruthy();
    expect(bar().getAttribute("aria-hidden")).toBe("true"); // steps aside while the form is open
  });

  it("the bar steps aside while the visitor types into a field on the page", () => {
    stubWidth(false);
    render(
      <MemoryRouter initialEntries={["/blogs"]}>
        <input aria-label="Search" />
        <EnquiryPopup />
      </MemoryRouter>,
    );
    scrollTo(800);
    expect(bar().getAttribute("aria-hidden")).toBe("false");
    act(() => {
      screen.getByLabelText("Search").focus();
      vi.advanceTimersByTime(500);
    });
    expect(bar().getAttribute("aria-hidden")).toBe("true");
    act(() => {
      screen.getByLabelText("Search").blur();
      vi.advanceTimersByTime(500);
    });
    expect(bar().getAttribute("aria-hidden")).toBe("false");
  });

  it("no bar on the home page, which has its own, or on a computer", () => {
    stubWidth(false);
    renderAt("/");
    scrollTo(800);
    expect(bar().getAttribute("aria-hidden")).toBe("true");
    cleanup();
    stubWidth(true);
    renderAt("/blogs");
    scrollTo(800);
    expect(bar().getAttribute("aria-hidden")).toBe("true");
  });

  it("an ad visit noted after the pop-ups mounted still keeps the login prompt away", () => {
    stubWidth(true);
    renderAt("/blogs");
    persistPaidVisit("?gclid=x");
    act(() => {
      vi.advanceTimersByTime(15_000);
    });
    act(() => {
      screen.getByRole("button", { name: /close enquiry/i }).click();
    });
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.queryByText("Get Free Counselling")).toBeNull();
  });

  it("the auto enquiry form waits while the visitor has another form open", () => {
    stubWidth(false);
    persistPaidVisit("?utm_medium=cpc");
    const page = (dialogOpen: boolean) => (
      <MemoryRouter initialEntries={["/mba-colleges"]}>
        {dialogOpen ? <div role="dialog" aria-label="Get a free counselling call" /> : null}
        <EnquiryPopup />
      </MemoryRouter>
    );
    const view = render(page(true));
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.queryByText("Quick Enquiry")).toBeNull();
    view.rerender(page(false)); // closed: the next retry opens it
    act(() => {
      vi.advanceTimersByTime(11_000);
    });
    expect(screen.getByText("Quick Enquiry")).toBeTruthy();
  });

  it("the login prompt waits while any form dialog is open", () => {
    stubWidth(true);
    sessionStorage.setItem("revamp-enquiry-auto-shown", "true"); // enquiry already seen
    render(
      <MemoryRouter initialEntries={["/blogs"]}>
        <div role="dialog" aria-label="Get a free counselling call" />
        <LoginPromptPopup />
      </MemoryRouter>,
    );
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.queryByText("Get Free Counselling")).toBeNull();
  });
});
