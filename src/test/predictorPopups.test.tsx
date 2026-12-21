import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  flushPopupEvents,
  parseSitePopupsConfig,
  resetSiteConfigStateForTests,
  trackPopupEvent,
  type PopupConfig,
  type PopupEvent,
  type SitePopupsConfig,
} from "@/api/mbaSiteConfig";
import PredictorPopups from "@/components/mba-public/PredictorPopups";
import { PREDICTOR_POPUP_SLOT, choosePredictorPopup } from "@/lib/predictorPopupChoice";
import { LOW_CAT_SUBLINE } from "@/components/mba-public/LowCatGuidancePopup";
import { PREDICTOR_RESULTS_EVENT } from "@/lib/catCollegePredictor";
import { PARTNER_LINKS_QUERY_KEY } from "@/lib/partnerLinks";
import { canShowPopup, popupSessionKey, popupStorageKey, recordPopupShown } from "@/lib/popupFrequency";
import { claimPopupSlot, releasePopupSlot } from "@/lib/popupSlot";
import { useAuthStore } from "@/store/AuthStore";

/**
 * CAT College Predictor 2.0 pop-ups: admin config (no fallback), results-only
 * trigger, strict low-percentile threshold, shared slot, frequency limits,
 * prerender guard, consent-recorded enquiry and the fixed subline.
 */

const CONSENT = "I agree that ProCounsel may call, SMS or WhatsApp me about MBA admissions guidance.";

function popup(id: PopupConfig["id"], over: Partial<PopupConfig> = {}): PopupConfig {
  return {
    id,
    enabled: true,
    thresholdPercentile: id === "lowCatGuidance" ? 80 : null,
    collegeSlugs: id === "partnerFeatured" ? ["sp-jain-dubai", "siu-dubai"] : [],
    frequency: { cooldownHours: 24, maxPerSession: 1, maxPerDays: 3 },
    startDelayMs: 0,
    title: id === "lowCatGuidance" ? "Percentile lower than you hoped?" : "Explore partner B-schools",
    body: "Talk to a ProCounsel counsellor about options that fit your profile.",
    ctaLabel: "Get Direct Admission Guidance",
    consentText: CONSENT,
    consentVersion: "v1",
    version: 3,
    ...over,
  };
}

function config(low: Partial<PopupConfig> = {}, partner: Partial<PopupConfig> = {}): SitePopupsConfig {
  return { version: 6, popups: { lowCatGuidance: popup("lowCatGuidance", low), partnerFeatured: popup("partnerFeatured", partner) } };
}

type Route = { status: number; body: unknown } | "reject";
let configRoutes: Route[];
let enquiryRoutes: Route[];
let posted: { url: string; body: unknown }[];
let fetchMock: ReturnType<typeof vi.fn>;

const json = (r: Route) =>
  r === "reject" ? Promise.reject(new TypeError("Failed to fetch")) : Promise.resolve(new Response(JSON.stringify(r.body), { status: r.status }));

function installFetch() {
  posted = [];
  fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (init?.body) posted.push({ url, body: JSON.parse(String(init.body)) });
    if (url.includes("/site-config/popups")) return json(configRoutes.length > 1 ? configRoutes.shift()! : configRoutes[0]);
    if (url.includes("/public/enquiries")) return json(enquiryRoutes.length > 1 ? enquiryRoutes.shift()! : enquiryRoutes[0]);
    if (url.includes("/public/popup-events")) return json({ status: 200, body: { accepted: 1 } });
    return json({ status: 404, body: {} });
  });
  vi.stubGlobal("fetch", fetchMock);
}

const eventsPosted = (): PopupEvent[] =>
  posted.filter((p) => p.url.endsWith("/popup-events")).flatMap((p) => (p.body as { events: PopupEvent[] }).events);

function renderHost() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(PARTNER_LINKS_QUERY_KEY, []);
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/cat-college-predictor"]}>
        <PredictorPopups />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function results(overallPercentile: number) {
  act(() => {
    window.dispatchEvent(new CustomEvent(PREDICTOR_RESULTS_EVENT, { detail: { overallPercentile, counts: {} } }));
  });
}

/** Let the config fetch and the zero start delay run. */
const settle = () => act(() => new Promise((r) => setTimeout(r, 30)));

beforeEach(() => {
  resetSiteConfigStateForTests();
  sessionStorage.clear();
  releasePopupSlot(PREDICTOR_POPUP_SLOT);
  releasePopupSlot("enquiry");
  useAuthStore.setState({ isLoginToggle: false, user: null });
  configRoutes = [{ status: 200, body: config() }];
  enquiryRoutes = [{ status: 200, body: { id: "abc", status: "received" } }];
  installFetch();
});

afterEach(() => {
  releasePopupSlot("enquiry");
  releasePopupSlot(PREDICTOR_POPUP_SLOT);
});

describe("config", () => {
  it("shows nothing when the config cannot be fetched (no built-in fallback)", async () => {
    configRoutes = ["reject"];
    renderHost();
    results(50);
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows nothing on a server error or a malformed config", async () => {
    configRoutes = [{ status: 500, body: {} }];
    renderHost();
    results(50);
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();

    expect(parseSitePopupsConfig({ popups: { lowCatGuidance: popup("lowCatGuidance") } })).toBeNull();
    expect(parseSitePopupsConfig({ popups: { ...config().popups, partnerFeatured: { enabled: "yes" } } })).toBeNull();
    expect(parseSitePopupsConfig(config())).not.toBeNull();
  });

  it("shows nothing when both pop-ups are disabled", async () => {
    configRoutes = [{ status: 200, body: config({ enabled: false }, { enabled: false }) }];
    renderHost();
    results(50);
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("never opens on a timer alone: no results event, no fetch, no dialog", async () => {
    renderHost();
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("threshold", () => {
  it("is strict: 79.99 gets the low-percentile pop-up at 80, 80.00 does not", async () => {
    const cfg = config({ thresholdPercentile: 80 }, { enabled: false });
    expect(choosePredictorPopup(cfg, 79.99)).toBe("lowCatGuidance");
    expect(choosePredictorPopup(cfg, 80)).toBeNull();
    expect(choosePredictorPopup(config({ thresholdPercentile: 80 }), 80)).toBe("partnerFeatured");

    configRoutes = [{ status: 200, body: cfg }];
    const first = renderHost();
    results(80);
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
    first.unmount();

    renderHost();
    results(79.99);
    await settle();
    expect(await screen.findByTestId("low-cat-guidance-popup")).toBeInTheDocument();
  });

  it("only one pop-up per result: at or above the threshold the featured one", async () => {
    renderHost();
    results(92.5);
    await settle();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByTestId("featured-partner-popup")).toBeInTheDocument();
  });
});

describe("shared slot and frequency", () => {
  it("does not open while another pop-up holds the slot, and counts a suppressed event", async () => {
    expect(claimPopupSlot("enquiry")).toBe(true);
    renderHost();
    results(60);
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
    await flushPopupEvents();
    expect(eventsPosted()).toEqual([
      { popupId: "lowCatGuidance", configVersion: 3, type: "suppressed", page: "/" },
    ]);
  });

  it("holds the slot while open and frees it on close (Escape counts as a dismiss)", async () => {
    renderHost();
    results(60);
    await settle();
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(claimPopupSlot("enquiry")).toBe(false);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(claimPopupSlot("enquiry")).toBe(true);
    await flushPopupEvents();
    expect(eventsPosted().map((e) => e.type)).toEqual(["impression", "dismiss"]);
  });

  it("keeps to the session cap: a second result in the same session gets nothing", async () => {
    renderHost();
    results(60);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    results(60);
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("cooldown, session cap and the weekly cap", () => {
    const now = Date.UTC(2026, 11, 21, 12);
    const H = 3600_000;
    const freq = (f: Partial<PopupConfig["frequency"]>) => ({ enabled: true, frequency: { cooldownHours: 24, maxPerSession: 1, maxPerDays: 0, ...f } });

    expect(canShowPopup("lowCatGuidance", freq({}), now)).toBe(true);
    expect(canShowPopup("lowCatGuidance", { ...freq({}), enabled: false }, now)).toBe(false);
    expect(canShowPopup("lowCatGuidance", freq({ maxPerSession: 0 }), now)).toBe(false);

    localStorage.setItem(popupStorageKey("lowCatGuidance"), JSON.stringify([now - 2 * H]));
    expect(canShowPopup("lowCatGuidance", freq({}), now)).toBe(false); // 24 h cooldown
    expect(canShowPopup("lowCatGuidance", freq({ cooldownHours: 1 }), now)).toBe(true);

    // maxPerDays = at most N shows in any 7 days (weekly cap); shows older than 7 days don't count.
    localStorage.setItem(popupStorageKey("lowCatGuidance"), JSON.stringify([now - 8 * 24 * H, now - 5 * 24 * H, now - 3 * 24 * H, now - 49 * H]));
    expect(canShowPopup("lowCatGuidance", freq({ maxPerDays: 3 }), now)).toBe(false); // 3 shows in the last 7 days
    expect(canShowPopup("lowCatGuidance", freq({ maxPerDays: 4 }), now)).toBe(true);
    expect(canShowPopup("lowCatGuidance", freq({ maxPerDays: 0 }), now)).toBe(true); // no weekly cap
    localStorage.setItem(popupStorageKey("lowCatGuidance"), JSON.stringify([now - 7 * 24 * H, now - 49 * H]));
    expect(canShowPopup("lowCatGuidance", freq({ maxPerDays: 2 }), now)).toBe(true); // exactly 7 days old has dropped out

    localStorage.clear();
    recordPopupShown("lowCatGuidance", now - 48 * H);
    expect(sessionStorage.getItem(popupSessionKey("lowCatGuidance"))).toBe("1");
    expect(canShowPopup("lowCatGuidance", freq({}), now)).toBe(false); // 1 per session
    expect(canShowPopup("lowCatGuidance", freq({ maxPerSession: 2 }), now)).toBe(true);
    sessionStorage.clear();
    expect(canShowPopup("lowCatGuidance", freq({}), now)).toBe(true);
  });

  it("never shows during the react-snap prerender", async () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("ReactSnap");
    expect(canShowPopup("lowCatGuidance", { enabled: true, frequency: { cooldownHours: 0, maxPerSession: 5, maxPerDays: 0 } })).toBe(false);
    renderHost();
    results(60);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("waits startDelayMs after the results before opening", async () => {
    configRoutes = [{ status: 200, body: config({ startDelayMs: 300 }) }];
    renderHost();
    results(60);
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await screen.findByRole("dialog", {}, { timeout: 2000 })).toBeInTheDocument();
  });
});

async function openLowForm() {
  renderHost();
  results(79.99);
  await settle();
  fireEvent.click(screen.getByRole("button", { name: "Get Direct Admission Guidance" }));
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Asha Rao" } });
  fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "+91 98765 43210" } });
}

const submitButton = () => screen.getByRole("button", { name: /Request a call back|Try again/ });
const consentBox = () => screen.getByRole("checkbox");
const enquiryPosts = () => posted.filter((p) => p.url.endsWith("/public/enquiries")).map((p) => p.body as Record<string, unknown>);

describe("low-percentile enquiry", () => {
  it("needs the consent box ticked (unticked by default) before it can send", async () => {
    await openLowForm();
    expect(consentBox()).not.toBeChecked();
    expect(screen.getByText(CONSENT)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "/privacy-policy");
    expect(submitButton()).toBeDisabled();
    fireEvent.click(consentBox());
    expect(submitButton()).toBeEnabled();
  });

  it("sends the documented payload with the consent text and version, and never posts a submit event", async () => {
    await openLowForm();
    fireEvent.click(consentBox());
    fireEvent.click(submitButton());
    expect(await screen.findByText("Thank you")).toBeInTheDocument();
    const [body] = enquiryPosts();
    expect(body).toMatchObject({
      name: "Asha Rao",
      phone: "9876543210",
      popupId: "lowCatGuidance",
      collegeSlugs: [],
      percentile: 79.99,
      page: "/",
      consentGiven: true,
      consentText: CONSENT,
      consentVersion: "v1",
    });
    expect(body).not.toHaveProperty("email");
    // The thank-you's own Close button (the header has the X too).
    fireEvent.click(screen.getAllByRole("button", { name: "Close" }).at(-1)!);
    expect(screen.queryByRole("dialog")).toBeNull();
    await flushPopupEvents();
    const types = eventsPosted().map((e) => e.type);
    expect(types).toEqual(["impression", "click"]);
    expect(types).not.toContain("submit");
    expect(types).not.toContain("dismiss");
  });

  it("a 422 consent mismatch reloads the config and asks to tick the new wording", async () => {
    const NEW = "I agree that ProCounsel may contact me about MBA admissions guidance (updated).";
    enquiryRoutes = [
      { status: 422, body: { detail: "The consent text has changed. Please reload the page and try again." } },
      { status: 200, body: { id: "x", status: "received" } },
    ];
    configRoutes = [
      { status: 200, body: config() },
      { status: 200, body: config({ consentText: NEW, consentVersion: "v2" }) },
    ];
    await openLowForm();
    fireEvent.click(consentBox());
    fireEvent.click(submitButton());
    expect(await screen.findByText(/consent wording has been updated/)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/site-config/popups?fresh="))).toBe(true);
    expect(screen.getByText(NEW)).toBeInTheDocument();
    expect(consentBox()).not.toBeChecked();
    expect(submitButton()).toBeDisabled();
    fireEvent.click(consentBox());
    fireEvent.click(submitButton());
    expect(await screen.findByText("Thank you")).toBeInTheDocument();
    expect(enquiryPosts()[1]).toMatchObject({ consentText: NEW, consentVersion: "v2" });
  });

  it("a network error shows a retry message and keeps the form", async () => {
    enquiryRoutes = ["reject"];
    await openLowForm();
    fireEvent.click(consentBox());
    fireEvent.click(submitButton());
    expect(await screen.findByText(/couldn't send that just now/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
    expect(screen.getByLabelText("Mobile number")).toHaveValue("+91 98765 43210");
  });

  it("rejects a phone that is not an Indian mobile without sending", async () => {
    await openLowForm();
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "12345" } });
    fireEvent.click(consentBox());
    fireEvent.click(submitButton());
    expect(await screen.findByText("Enter a valid 10-digit mobile number")).toBeInTheDocument();
    expect(enquiryPosts()).toHaveLength(0);
  });

  it("always shows the fixed subline under the call to action, whatever the config says", async () => {
    configRoutes = [{ status: 200, body: config({ body: "Custom body", ctaLabel: "Talk to us" }) }];
    renderHost();
    results(40);
    await settle();
    expect(screen.getByTestId("low-cat-subline")).toHaveTextContent(LOW_CAT_SUBLINE);
    fireEvent.click(screen.getByRole("button", { name: "Talk to us" }));
    expect(screen.getByTestId("low-cat-subline")).toHaveTextContent(LOW_CAT_SUBLINE);
  });

  it("has no 'guarantee' wording except the negated subline", async () => {
    renderHost();
    results(40);
    await settle();
    const text = (screen.getByRole("dialog").textContent ?? "").replace(LOW_CAT_SUBLINE, "");
    expect(text).not.toMatch(/guarantee/i);
    expect(LOW_CAT_SUBLINE).toMatch(/no seat is guaranteed/);
  });
});

describe("featured colleges", () => {
  it("lists the configured colleges in config order, from our data", async () => {
    configRoutes = [{ status: 200, body: config({ enabled: false }, { collegeSlugs: ["siu-dubai", "no-such-college", "sp-jain-dubai"] }) }];
    renderHost();
    results(95);
    await settle();
    const cards = screen.getAllByTestId("featured-college");
    expect(cards.map((c) => c.getAttribute("data-slug"))).toEqual(["siu-dubai", "sp-jain-dubai"]);
    const spj = within(cards[1]);
    expect(spj.getByText("S P Jain School of Global Management, Dubai")).toBeInTheDocument();
    expect(spj.getByText(/USD 44,720 in total/)).toBeInTheDocument();
    expect(spj.getByText("Accepts CAT")).toBeInTheDocument();
    expect(spj.getByRole("link", { name: /View college/ })).toHaveAttribute("href", "/dubai-colleges/sp-jain-dubai");
    const siu = within(cards[0]);
    expect(siu.getByText(/AED 45,000 a year/)).toBeInTheDocument();
    expect(siu.getByText("CAT use not stated by the college")).toBeInTheDocument();
    // Both Dubai campuses are partners in src/lib/partnerLinks.ts.
    expect(siu.getByText("Featured partner")).toBeInTheDocument();
  });

  it("reversed config order reverses the cards", async () => {
    configRoutes = [{ status: 200, body: config({ enabled: false }, { collegeSlugs: ["sp-jain-dubai", "siu-dubai"] }) }];
    renderHost();
    results(95);
    await settle();
    expect(screen.getAllByTestId("featured-college").map((c) => c.getAttribute("data-slug"))).toEqual(["sp-jain-dubai", "siu-dubai"]);
  });

  it("says Featured, never Partner, for a college that is not a partner", async () => {
    configRoutes = [{ status: 200, body: config({ enabled: false }, { collegeSlugs: ["iim-ahmedabad", "sp-jain-dubai"] }) }];
    renderHost();
    results(99);
    await settle();
    const [iim] = screen.getAllByTestId("featured-college");
    expect(iim.getAttribute("data-slug")).toBe("iim-ahmedabad");
    expect(within(iim).getByText("Featured")).toBeInTheDocument();
    expect(iim.textContent).not.toMatch(/partner/i);
    expect(within(iim).getByRole("link", { name: /View college/ })).toHaveAttribute("href", "/mba-colleges/iim-ahmedabad");
  });

  it("counts a click per college and has no 'guarantee' wording", async () => {
    renderHost();
    results(95);
    await settle();
    expect(screen.getByRole("dialog").textContent).not.toMatch(/guarantee/i);
    const spj = screen.getAllByTestId("featured-college").find((c) => c.getAttribute("data-slug") === "sp-jain-dubai")!;
    fireEvent.click(within(spj).getByRole("link", { name: /View college/ }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await flushPopupEvents();
    expect(eventsPosted()).toEqual([
      { popupId: "partnerFeatured", configVersion: 3, type: "impression", page: "/" },
      { popupId: "partnerFeatured", configVersion: 3, type: "click", page: "/", collegeSlug: "sp-jain-dubai" },
    ]);
  });
});

describe("events", () => {
  it("posts at most 20 per request, drops submit, and uses sendBeacon on pagehide", async () => {
    const ev = (type: PopupEvent["type"]): PopupEvent => ({ popupId: "partnerFeatured", configVersion: 1, type, page: "/x?utm=1" });
    for (let i = 0; i < 25; i++) trackPopupEvent(ev("impression"));
    trackPopupEvent({ ...ev("impression"), type: "submit" as PopupEvent["type"] });
    await flushPopupEvents();
    const batches = posted.filter((p) => p.url.endsWith("/popup-events")).map((p) => (p.body as { events: PopupEvent[] }).events);
    expect(batches.map((b) => b.length)).toEqual([20, 5]);
    expect(batches.flat().every((e) => e.type === "impression" && e.page === "/x")).toBe(true);

    const beacon = vi.fn<(url: string, data?: BodyInit | null) => boolean>(() => true);
    Object.defineProperty(navigator, "sendBeacon", { value: beacon, configurable: true });
    trackPopupEvent(ev("dismiss"));
    window.dispatchEvent(new Event("pagehide"));
    expect(beacon).toHaveBeenCalledTimes(1);
    expect(String(beacon.mock.calls[0][0])).toMatch(/\/api\/v1\/mba\/public\/popup-events$/);
    delete (navigator as unknown as { sendBeacon?: unknown }).sendBeacon;
  });
});
