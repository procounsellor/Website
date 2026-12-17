import { ADMISSION_YEAR } from "@/lib/admissionYear";
import { BUILD_DATE } from "@/lib/clientReady";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * The latest year a college's date block mentions, if every year in it is
 * before the build year: e.g. "B.Tech Admissions 2025" with May–July 2025
 * dates, shown in December 2026. Those blocks come from the college record as
 * entered and are last cycle's schedule, so pages label them that way instead
 * of presenting them as this year's. So is a block whose last month ("April
 * 2026") is over once students are applying for 2027. Null when the block
 * mentions a later year, or no year at all.
 */
export function pastCycleYear(
  group: { event?: string | null; details?: { date?: string | null; stage?: string | null }[] | null },
  today: string = BUILD_DATE,
  admissionYear: number = ADMISSION_YEAR,
): number | null {
  const text = [group.event ?? "", ...(group.details ?? []).flatMap((d) => [d?.date ?? "", d?.stage ?? ""])].join(" ");
  const years = (text.match(/\b20\d{2}\b/g) ?? []).map(Number);
  if (years.length === 0) return null;
  const latest = Math.max(...years);
  if (latest < Number(today.slice(0, 4))) return latest;
  if (latest >= admissionYear) return null;
  // This calendar year's dates: past once the last month they name is over.
  const months = [...text.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+(20\d{2})\b/gi)].map(
    (m) => `${m[2]}-${String(MONTHS.indexOf(m[1].toLowerCase()) + 1).padStart(2, "0")}`,
  );
  const last = months.sort().pop();
  return last && last < today.slice(0, 7) ? latest : null;
}

export const pastCycleNote = (year: number) =>
  `These are the ${year} admission dates, shown for reference. Check the college's official website for this year's schedule.`;
