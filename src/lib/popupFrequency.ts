import type { PopupFrequency, PopupId } from "@/api/mbaSiteConfig";

/**
 * How often the predictor pop-ups may show, from the admin config's
 * `frequency` (procounsel-neet-api docs/mba-api.md → "Website pop-ups").
 *
 * - localStorage `pc:popup:<id>`: the times (ms) the pop-up was shown, newest last.
 * - sessionStorage `pc:popup:<id>:session`: shows in this browser session.
 *
 * A pop-up may show when it is enabled and all of these hold:
 * - `cooldownHours` have passed since it was last shown;
 * - it has shown fewer than `maxPerSession` times this session (0 = never);
 * - `maxPerDays` > 0: it has shown fewer than `maxPerDays` times in the last
 *   7 days, a weekly cap (0 = no weekly cap). Same definition as the backend
 *   docs and the admin form ("Max per 7 days").
 *
 * Never during server rendering or react-snap prerender, and never when the
 * browser's storage cannot be read (the limits could not be kept).
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
/** The window `maxPerDays` counts over. */
export const WEEK_MS = 7 * DAY_MS;
/** Kept history: the longest window any setting can ask about (30 days), at most 50 entries. */
const KEEP_MS = 31 * DAY_MS;
const KEEP_MAX = 50;

export const popupStorageKey = (id: PopupId) => `pc:popup:${id}`;
export const popupSessionKey = (id: PopupId) => `pc:popup:${id}:session`;

/** react-snap renders with this exact user agent (see src/lib/clientReady.ts); read at call time. */
export function isPrerenderEnv(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return true;
  return navigator.userAgent === "ReactSnap";
}

/** Shown timestamps, oldest first; null when storage cannot be read. */
export function readPopupShows(id: PopupId): number[] | null {
  try {
    const raw = window.localStorage.getItem(popupStorageKey(id));
    if (!raw) return [];
    const list: unknown = JSON.parse(raw);
    return Array.isArray(list) ? list.filter((t): t is number => typeof t === "number" && Number.isFinite(t)) : [];
  } catch {
    return null;
  }
}

function readSessionCount(id: PopupId): number | null {
  try {
    const n = Number(window.sessionStorage.getItem(popupSessionKey(id)) ?? "0");
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return null;
  }
}

export function canShowPopup(
  id: PopupId,
  config: { enabled: boolean; frequency: PopupFrequency },
  now: number = Date.now(),
): boolean {
  if (isPrerenderEnv() || !config.enabled) return false;
  const { cooldownHours, maxPerSession, maxPerDays } = config.frequency;
  const shows = readPopupShows(id);
  const session = readSessionCount(id);
  if (shows === null || session === null) return false;
  if (session >= maxPerSession) return false;
  const last = shows.length > 0 ? Math.max(...shows) : null;
  if (last !== null && now - last < cooldownHours * HOUR_MS) return false;
  if (maxPerDays > 0 && shows.filter((t) => now - t < WEEK_MS).length >= maxPerDays) return false;
  return true;
}

/** Note one show (call when the pop-up actually opens). */
export function recordPopupShown(id: PopupId, now: number = Date.now()): void {
  try {
    const shows = (readPopupShows(id) ?? []).filter((t) => now - t < KEEP_MS);
    shows.push(now);
    window.localStorage.setItem(popupStorageKey(id), JSON.stringify(shows.slice(-KEEP_MAX)));
    window.sessionStorage.setItem(popupSessionKey(id), String((readSessionCount(id) ?? 0) + 1));
  } catch {
    // Storage full: nothing more to record.
  }
}
