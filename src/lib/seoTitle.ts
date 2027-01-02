/** Title length for search results (see PageSEO). */
const TRAILING_FILLER = /\s+(?:a|an|the|and|&|or|for|from|to|of|in|on|with|at|by|is|are|your)$/i;

/**
 * Templates fed by long names (a counsellor with six cities, a blog headline,
 * a campus with "Courses, Fees, Admission") produced titles of 70–90
 * characters that search results cut mid-word. Shorten to <= 60 at the most
 * natural point: drop trailing list items after a comma, else keep the part
 * before (or, for a question headline, after) a separator, else stop at a
 * word boundary without a dangling filler word.
 */
export function fitTitle(title: string, max = 60): string {
  const t = title.trim();
  if (t.length <= max) return t;
  const min = 30;
  // 1. "A: Courses, Fees, Admission 2027" -> "A: Courses, Fees"
  const comma = t.lastIndexOf(", ", max);
  if (comma >= min) return t.slice(0, comma);
  // 2. "Name — Admission Counsellor in ..." / "Headline: subhead"
  for (const sep of [" — ", " – ", ": ", " | ", " - "]) {
    const i = t.lastIndexOf(sep, max);
    if (i >= min) return t.slice(0, i).trim();
  }
  // 3. "Confused About Your Career? How Career Counseling Can Help ..." -> the answer half
  const q = t.indexOf("? ");
  if (q > 0) {
    const after = t.slice(q + 2).trim();
    if (after.length >= min && after.length <= max) return after;
  }
  // 4. Word boundary.
  let cut = t.slice(0, max + 1);
  cut = cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,:;—–-]+$/, "");
  while (TRAILING_FILLER.test(cut)) cut = cut.replace(TRAILING_FILLER, "");
  return cut;
}
