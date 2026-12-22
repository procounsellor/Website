import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AppPromoCard from "@/components/shared/AppPromoCard";
import AppInstallBanner from "@/components/shared/AppInstallBanner";
import { APP_STORE_URL, PLAY_STORE_URL } from "@/lib/appLinks";
import { MBA_GUIDES } from "@/content/mbaGuides";
import { isPublished } from "@/lib/mbaPublic";
import MbaGuidePage from "@/pages/mba-public/MbaGuidePage";
import MbaCollegeSlug from "@/pages/mba-public/MbaCollegeSlug";
import CatExamPattern from "@/pages/mba-public/CatExamPattern";
import MbaAdmissionGuide from "@/pages/mba-public/MbaAdmissionGuide";
import CatEligibilityTool from "@/pages/mba-public/CatEligibilityTool";
import IimCallPredictor from "@/pages/mba-public/IimCallPredictor";
import CatPercentilePredictor from "@/pages/mba-public/CatPercentilePredictor";
import Cat2026Result from "@/pages/mba-public/Cat2026Result";
import { renderRoute } from "./catResultDayHarness";

/** The compact app card: on MBA guides, college profiles and the CAT hub; closable; never on tool pages. */

vi.mock("@/components/leads/QuickLeadForm", () => ({ default: () => <div data-testid="quick-lead-form" /> }));

const cards = () => document.querySelectorAll("[data-app-promo-card]");
const noNetwork = () => vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("no network in tests"))));

describe("AppPromoCard", () => {
  it("links both stores, with sized images (no layout shift)", () => {
    render(<AppPromoCard page="/test" />);
    expect(screen.getByRole("link", { name: /Google Play/ }).getAttribute("href")).toBe(PLAY_STORE_URL);
    expect(screen.getByRole("link", { name: /App Store/ }).getAttribute("href")).toBe(APP_STORE_URL);
    for (const img of document.querySelectorAll("[data-app-promo-card] img")) {
      expect(img.getAttribute("width")).toBe("20");
      expect(img.getAttribute("height")).toBe("20");
    }
  });

  it("closes, and stays closed (the app popup too) for 30 days", () => {
    const { unmount } = render(<AppPromoCard page="/test" />);
    fireEvent.click(screen.getByRole("button", { name: "Close the app card" }));
    expect(cards()).toHaveLength(0);
    expect(Number(localStorage.getItem("pc_app_promo_card_dismissed_at"))).toBeGreaterThan(Date.now() - 60_000);
    expect(Number(localStorage.getItem("pc_app_banner_dismissed_at"))).toBeGreaterThan(Date.now() - 60_000);
    unmount();
    render(<AppPromoCard page="/test" />);
    expect(cards()).toHaveLength(0);
  });

  it("the app popup does not show on a page that has the card", () => {
    render(
      <MemoryRouter>
        <AppPromoCard page="/test" />
        <AppInstallBanner />
      </MemoryRouter>,
    );
    Object.defineProperty(window, "scrollY", { value: 1800, configurable: true });
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });
    expect(screen.queryByText("Exclusive Offers On App!")).not.toBeInTheDocument();
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  });
});

describe("where the card appears", () => {
  const guide = MBA_GUIDES.find((g) => g.path.startsWith("/mba-resources/") && isPublished(g.path))!;

  it.each([
    [guide.path, <MbaGuidePage />, "/mba-resources/:guide"],
    ["/mba-colleges/iim-ahmedabad", <MbaCollegeSlug />, "/mba-colleges/:slug"],
    ["/mba-entrance-exams/cat", <CatExamPattern />, "/mba-entrance-exams/cat"],
    ["/mba-admission-2027", <MbaAdmissionGuide />, "/mba-admission-2027"],
  ] as const)("once on %s", (path, element, pattern) => {
    noNetwork();
    renderRoute(path, element, pattern);
    expect(cards()).toHaveLength(1);
  });

  it.each([
    ["/cat-college-predictor", <CatEligibilityTool />],
    ["/iim-call-predictor", <IimCallPredictor />],
    ["/cat-percentile-predictor", <CatPercentilePredictor />],
    ["/cat-2026-result", <Cat2026Result />],
  ] as const)("not on the tool page %s", (path, element) => {
    noNetwork();
    renderRoute(path, element);
    expect(cards()).toHaveLength(0);
  });
});
