import type { RatingKey } from "@/api/mbaCollegeCommunity";

/** Plain helpers for the college reviews and Q&A components. */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-22T…" → "22 Dec 2026" (no time zone maths: the API sends ISO dates). */
export function shortDate(iso: string | null | undefined): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return "";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export const RATING_LABELS: Record<RatingKey, string> = {
  overall: "Overall",
  placements: "Placements",
  faculty: "Faculty",
  infrastructure: "Infrastructure",
  hostel: "Hostel",
  roi: "Return on investment",
};
