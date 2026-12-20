/* eslint-disable react-refresh/only-export-components -- the lead helpers and their one component belong together; this module is not hot-reloaded on its own */
// Answer-first leads, kept short.
//
// Answer engines (featured snippets, People Also Ask, AI overviews) lift the
// first paragraph under the H1, and they favour one that answers in roughly 40
// to 50 words. Many of our leads carry the answer *and* its caveats, sources
// and next steps in one paragraph of 60 to 100 words. Rather than cutting any
// of that, a long lead is split at a sentence boundary: the first paragraph
// keeps the opening sentences (the answer) up to the word budget, and the rest
// follows as a second paragraph. Nothing is reworded or dropped.
//
// It works on React children, not just strings, so a lead built from JSX
// (<strong>, links, interpolated figures) splits the same way: the split point
// is only ever chosen inside a plain-text run, never inside an element.
import { Children, Fragment, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

/** Word budget for the first paragraph. Kept under 50 to leave a margin. */
export const LEAD_MAX_WORDS = 45;
/** A first paragraph shorter than this is not worth splitting off. */
const LEAD_MIN_WORDS = 8;

// Words that end in a full stop without ending a sentence.
const ABBREVIATIONS = new Set(
  [
    "no", "nos", "rs", "vs", "dr", "mr", "mrs", "ms", "st", "prof", "sr", "jr", "lt", "col", "gen", "fig", "approx",
    "jan", "feb", "mar", "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec",
    "e.g", "i.e", "etc", "inc", "ltd", "pvt", "govt", "univ", "b.tech", "m.tech", "b.e", "m.e", "b.sc", "m.sc",
    "b.com", "m.com", "b.a", "m.a", "ph.d", "u.s", "u.k", "est", "ca", "max", "min",
  ],
);

function countWords(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

/** Plain text of a React node, as it would read on the page. */
export function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

/**
 * Character offsets in `text` just after each sentence end: ".", "?" or "!"
 * (plus any closing quote or bracket), followed by a space and a capital,
 * digit, rupee sign or opening quote. Abbreviations, initials ("S. P. Jain")
 * and decimals are not sentence ends.
 */
export function sentenceEnds(text: string): number[] {
  const ends: number[] = [];
  const re = /([.?!])["'”’)\]]*(\s+)(?=[A-Z0-9₹"“‘(])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const at = m.index;
    if (m[1] === ".") {
      const before = text.slice(0, at);
      const word = (before.match(/([A-Za-z][A-Za-z.]*)$/)?.[1] ?? "").toLowerCase();
      if (ABBREVIATIONS.has(word)) continue;
      if (/^[a-z]$/.test(word)) continue; // an initial: "S. P. Jain"
    }
    ends.push(at + m[0].length - m[2].length);
  }
  return ends;
}

type Segment = string | ReactElement;

function segmentsOf(children: ReactNode): Segment[] {
  const out: Segment[] = [];
  const push = (n: ReactNode) => {
    if (n === null || n === undefined || typeof n === "boolean") return;
    if (typeof n === "string" || typeof n === "number") {
      const s = String(n);
      if (typeof out[out.length - 1] === "string") out[out.length - 1] = (out[out.length - 1] as string) + s;
      else out.push(s);
      return;
    }
    if (Array.isArray(n)) return n.forEach(push);
    if (isValidElement<{ children?: ReactNode }>(n) && n.type === Fragment) return push(n.props.children);
    if (isValidElement(n)) out.push(n);
  };
  push(children);
  return out;
}

/**
 * Split lead content into [first, rest]. `rest` is null when the lead is
 * already short enough or has no usable sentence boundary.
 */
export function splitLeadChildren(children: ReactNode, maxWords = LEAD_MAX_WORDS): [ReactNode, ReactNode | null] {
  const segs = segmentsOf(children);
  const total = countWords(segs.map(textOf).join(""));
  if (total <= maxWords) return [children, null];

  // Every sentence end that falls in a text run: segment index, offset and
  // the number of words before it.
  const candidates: { seg: number; at: number; words: number }[] = [];
  let before = "";
  segs.forEach((s, i) => {
    if (typeof s === "string") {
      for (const at of sentenceEnds(s)) candidates.push({ seg: i, at, words: countWords(before + s.slice(0, at)) });
      // A run that ends a sentence right before an element ("…stage. <span>")
      // can split there too, as long as the run itself is not an abbreviation.
      const trimmed = s.trimEnd();
      if (i < segs.length - 1 && sentenceEnds(`${trimmed} X`).includes(trimmed.length)) {
        candidates.push({ seg: i, at: s.length, words: countWords(before + s) });
      }
    }
    before += textOf(s);
  });
  const usable = candidates.filter((c) => c.words >= LEAD_MIN_WORDS && total - c.words >= 4);
  if (!usable.length) return [children, null];
  const within = usable.filter((c) => c.words <= maxWords);
  const pick = within.length ? within[within.length - 1] : usable[0];

  const cut = segs[pick.seg] as string;
  const head = [...segs.slice(0, pick.seg), cut.slice(0, pick.at).trimEnd()];
  const tail = [cut.slice(pick.at).trimStart(), ...segs.slice(pick.seg + 1)];
  const keyed = (list: Segment[], prefix: string) =>
    list.filter((s) => s !== "").map((s, i) => (typeof s === "string" ? s : cloneElement(s, { key: `${prefix}${i}` })));
  return [keyed(head, "a"), keyed(tail, "b")];
}

/**
 * A lead paragraph that splits itself when it runs long. Takes the same
 * className as the <p> it replaces; the second paragraph gets `restClassName`
 * (default: the same classes plus a top margin).
 */
export function LeadParagraphs({
  children,
  className,
  restClassName,
  maxWords,
}: {
  children: ReactNode;
  className?: string;
  restClassName?: string;
  maxWords?: number;
}) {
  const [first, rest] = splitLeadChildren(children, maxWords);
  return (
    <>
      <p className={className}>{first}</p>
      {rest !== null && <p className={restClassName ?? [className, "mt-3"].filter(Boolean).join(" ")}>{rest}</p>}
    </>
  );
}

/**
 * For components that take a lead as a ReactNode (a hero's `answer` prop):
 * a single <p> element is replaced by LeadParagraphs with the same className;
 * anything else is returned untouched.
 */
export function splitLeadNode(node: ReactNode, maxWords?: number): ReactNode {
  if (isValidElement<{ children?: ReactNode; className?: string }>(node) && node.type === "p") {
    return (
      <LeadParagraphs className={node.props.className} maxWords={maxWords}>
        {node.props.children}
      </LeadParagraphs>
    );
  }
  if (isValidElement<{ children?: ReactNode }>(node) && node.type === Fragment) {
    return splitLeadNode(node.props.children, maxWords);
  }
  const arr = Children.toArray(node);
  if (arr.length > 1 && isValidElement(arr[0]) && (arr[0] as ReactElement).type === "p") {
    return [<Fragment key="lead">{splitLeadNode(arr[0], maxWords)}</Fragment>, ...arr.slice(1)];
  }
  return node;
}
