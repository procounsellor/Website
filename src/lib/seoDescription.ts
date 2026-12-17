const MAX_DESCRIPTION = 155;
/** A shorter cut than this wastes the snippet; prefer a later clause over an earlier sentence. */
const MIN_CUT = 90;

const balanced = (s: string) => s.split("(").length === s.split(")").length;

/**
 * Search results show about 155–160 characters of a description and cut the
 * rest mid-word. A longer one ends at the last full sentence that fits, or
 * else at the last whole clause, so the snippet reads as a finished sentence.
 * The ellipsis is the last resort, for text with no break to end on.
 */
export function clampDescription(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= MAX_DESCRIPTION) return t;
  // One extra character, so a break that falls exactly on the limit is seen.
  const head = t.slice(0, MAX_DESCRIPTION + 1);

  const sentences = [...head.matchAll(/[.!?](?=\s)/g)].map((m) => m.index + 1);
  const sentence = sentences.at(-1) ?? 0;
  if (sentence >= MIN_CUT) return head.slice(0, sentence);

  const clauses = [...head.matchAll(/[,;:](?=\s)|\s[–—|-](?=\s)/g)].map((m) => m.index).reverse();
  for (const at of clauses) {
    if (at < MIN_CUT || at >= MAX_DESCRIPTION) continue;
    const clause = head.slice(0, at).trimEnd();
    if (balanced(clause)) return `${clause}.`;
  }
  const cut = t.slice(0, MAX_DESCRIPTION - 1);
  // The cut would land inside brackets: end just before them.
  const bracket = balanced(cut) ? -1 : cut.lastIndexOf(" (");
  if (bracket >= MIN_CUT) return `${cut.slice(0, bracket).trimEnd()}.`;
  if (sentence >= 60) return head.slice(0, sentence);

  const space = cut.lastIndexOf(" ");
  return `${cut.slice(0, space > 100 ? space : cut.length).replace(/[\s,;:–—-]+$/, "")}…`;
}
