import { NEET_API_URL } from "@/api/neetApiBase";

/**
 * CAT College Predictor 2.0 pop-ups: the admin-managed config, anonymous
 * pop-up counters and the pop-up enquiry (procounsel-neet-api
 * docs/mba-api.md → "Website pop-ups"; code api/mba/site_popups.py and
 * api/mba/enquiries.py).
 *
 * There is deliberately no bundled fallback config: if the config cannot be
 * fetched or does not parse, both pop-ups are off.
 */

export type PopupId = "partnerFeatured" | "lowCatGuidance";
export const POPUP_IDS: readonly PopupId[] = ["partnerFeatured", "lowCatGuidance"];

export interface PopupFrequency {
  /** Hours before the same pop-up shows again (0-720). */
  cooldownHours: number;
  /** Shows per browser session (0-5). */
  maxPerSession: number;
  /** 0-30; see src/lib/popupFrequency.ts for how it is applied. */
  maxPerDays: number;
}

export interface PopupConfig {
  id: PopupId;
  enabled: boolean;
  /** lowCatGuidance: shows when the overall percentile is strictly below this. null for partnerFeatured. */
  thresholdPercentile: number | null;
  /** Order = priority. */
  collegeSlugs: string[];
  frequency: PopupFrequency;
  startDelayMs: number;
  title: string;
  body: string;
  ctaLabel: string;
  consentText: string;
  consentVersion: string;
  /** 0 = never saved (built-in default). */
  version: number;
}

export interface SitePopupsConfig {
  version: number;
  popups: Record<PopupId, PopupConfig>;
}

/** `submit` is not here on purpose: the server counts it when an enquiry succeeds. */
export type PopupEventType = "impression" | "click" | "dismiss" | "suppressed";

export interface PopupEvent {
  popupId: PopupId;
  configVersion: number;
  type: PopupEventType;
  /** Site path, ≤200 characters, no query or fragment. */
  page: string;
  collegeSlug?: string;
}

export interface PopupEnquiryPayload {
  name: string;
  /** 10-digit Indian mobile. */
  phone: string;
  email?: string;
  popupId: PopupId;
  collegeSlugs: string[];
  percentile?: number;
  page: string;
  utm?: Record<string, string>;
  consentGiven: true;
  consentText: string;
  consentVersion: string;
}

export type PopupEnquiryResult =
  | { ok: true; id: string }
  /** consent: the consent text/version changed (reload the config); invalid: a field was rejected. */
  | { ok: false; reason: "consent" | "invalid" | "rate" | "network"; message?: string };

const MBA_PUBLIC_BASE = `${NEET_API_URL}/api/v1/mba/public`;
const MAX_EVENTS_PER_POST = 20;
const FLUSH_DELAY_MS = 2000;

// ── Config ────────────────────────────────────────────────────────────────────

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === "string";

function parsePopup(id: PopupId, raw: unknown): PopupConfig | null {
  if (!isObj(raw)) return null;
  const f = raw.frequency;
  if (typeof raw.enabled !== "boolean") return null;
  if (!(raw.thresholdPercentile === null || isNum(raw.thresholdPercentile))) return null;
  if (!Array.isArray(raw.collegeSlugs) || !raw.collegeSlugs.every(isStr)) return null;
  if (!isObj(f) || !isNum(f.cooldownHours) || !isNum(f.maxPerSession) || !isNum(f.maxPerDays)) return null;
  if (!isNum(raw.startDelayMs) || !isNum(raw.version)) return null;
  const { title, body, ctaLabel, consentText, consentVersion } = raw;
  if (!isStr(title) || !isStr(body) || !isStr(ctaLabel) || !isStr(consentText) || !isStr(consentVersion)) return null;
  return {
    id,
    enabled: raw.enabled,
    thresholdPercentile: raw.thresholdPercentile as number | null,
    collegeSlugs: [...(raw.collegeSlugs as string[])],
    frequency: {
      cooldownHours: Math.max(0, f.cooldownHours),
      maxPerSession: Math.max(0, f.maxPerSession),
      maxPerDays: Math.max(0, f.maxPerDays),
    },
    startDelayMs: Math.min(60_000, Math.max(0, raw.startDelayMs)),
    title,
    body,
    ctaLabel,
    consentText,
    consentVersion,
    version: raw.version,
  };
}

/** The response, or null if anything about it is off (then both pop-ups stay off). */
export function parseSitePopupsConfig(body: unknown): SitePopupsConfig | null {
  if (!isObj(body) || !isObj(body.popups)) return null;
  const partnerFeatured = parsePopup("partnerFeatured", body.popups.partnerFeatured);
  const lowCatGuidance = parsePopup("lowCatGuidance", body.popups.lowCatGuidance);
  if (!partnerFeatured || !lowCatGuidance) return null;
  return { version: isNum(body.version) ? body.version : 0, popups: { partnerFeatured, lowCatGuidance } };
}

/** GET /public/site-config/popups. Never throws: any failure is null. */
export async function fetchSitePopupsConfig(opts: { fresh?: boolean } = {}): Promise<SitePopupsConfig | null> {
  if (!NEET_API_URL || typeof fetch !== "function") return null;
  try {
    // After a 422 consent mismatch the cached copy (browser and CDN keep it 5 min) is stale: bypass both.
    const url = `${MBA_PUBLIC_BASE}/site-config/popups${opts.fresh ? `?fresh=${Date.now()}` : ""}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      credentials: "omit",
      ...(opts.fresh ? { cache: "no-store" as RequestCache } : {}),
    });
    if (!res.ok) return null;
    return parseSitePopupsConfig(await res.json());
  } catch {
    return null;
  }
}

let configPromise: Promise<SitePopupsConfig | null> | null = null;

/** The config, fetched once per page load; `refresh` fetches it again past every cache. */
export function loadSitePopupsConfig(opts: { refresh?: boolean } = {}): Promise<SitePopupsConfig | null> {
  if (!configPromise || opts.refresh) configPromise = fetchSitePopupsConfig({ fresh: opts.refresh });
  return configPromise;
}

// ── Events ────────────────────────────────────────────────────────────────────

let queue: PopupEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let unloadBound = false;

/** The current path for `page`: no query, no fragment, ≤200 characters. */
export function popupPagePath(): string {
  if (typeof window === "undefined") return "/";
  return (window.location.pathname || "/").slice(0, 200);
}

function send(batch: PopupEvent[], beacon: boolean): Promise<void> {
  const url = `${MBA_PUBLIC_BASE}/popup-events`;
  const body = JSON.stringify({ events: batch });
  if (beacon && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    try {
      if (navigator.sendBeacon(url, new Blob([body], { type: "application/json" }))) return Promise.resolve();
    } catch {
      // Some browsers refuse a JSON beacon cross-origin: fall back to fetch keepalive.
    }
  }
  if (typeof fetch !== "function") return Promise.resolve();
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
    credentials: "omit",
  }).then(
    () => undefined,
    () => undefined,
  );
}

/** Send everything queued, in posts of at most 20. `beacon` when the page is going away. */
export function flushPopupEvents(beacon = false): Promise<void> {
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  const sends: Promise<void>[] = [];
  while (queue.length > 0) sends.push(send(queue.splice(0, MAX_EVENTS_PER_POST), beacon));
  return Promise.all(sends).then(() => undefined);
}

function bindUnload() {
  if (unloadBound || typeof window === "undefined") return;
  unloadBound = true;
  window.addEventListener("pagehide", () => void flushPopupEvents(true));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flushPopupEvents(true);
  });
}

/** Queue one anonymous counter event; sent in a batch shortly after, or on pagehide. */
export function trackPopupEvent(event: PopupEvent): void {
  if (typeof window === "undefined" || !NEET_API_URL) return;
  // The server adds `submit` itself when an enquiry succeeds; never post it.
  if ((event.type as string) === "submit") return;
  const clean: PopupEvent = {
    popupId: event.popupId,
    configVersion: event.configVersion,
    type: event.type,
    page: event.page.split(/[?#]/)[0].slice(0, 200) || "/",
    ...(event.collegeSlug ? { collegeSlug: event.collegeSlug } : {}),
  };
  queue.push(clean);
  bindUnload();
  if (queue.length >= MAX_EVENTS_PER_POST) {
    void flushPopupEvents();
  } else if (flushTimer === null) {
    flushTimer = setTimeout(() => void flushPopupEvents(), FLUSH_DELAY_MS);
  }
}

// ── Enquiry ───────────────────────────────────────────────────────────────────

/** POST /public/enquiries. Never throws; the phone number is never logged. */
export async function postPopupEnquiry(payload: PopupEnquiryPayload): Promise<PopupEnquiryResult> {
  if (!NEET_API_URL || typeof fetch !== "function") return { ok: false, reason: "network" };
  let res: Response;
  try {
    res = await fetch(`${MBA_PUBLIC_BASE}/enquiries`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
      credentials: "omit",
    });
  } catch {
    return { ok: false, reason: "network" };
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  const detail = isObj(body) ? body.detail : undefined;
  if (res.ok) {
    const id = isObj(body) && isStr(body.id) ? body.id : "";
    return { ok: true, id };
  }
  if (res.status === 422) {
    // The consent mismatch is a plain-string detail; field validation errors are a list.
    return isStr(detail) ? { ok: false, reason: "consent", message: detail } : { ok: false, reason: "invalid" };
  }
  if (res.status === 429) return { ok: false, reason: "rate", message: isStr(detail) ? detail : undefined };
  return { ok: false, reason: "network" };
}

/** Tests only: forget the cached config and any queued events. */
export function resetSiteConfigStateForTests(): void {
  configPromise = null;
  queue = [];
  if (flushTimer !== null) clearTimeout(flushTimer);
  flushTimer = null;
}
