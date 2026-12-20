// Heading hygiene for author-written blog bodies.
//
// Blog bodies come from the CMS as free-form HTML, and authors nearly always
// open a post by repeating its title as an <h1>. Rendered as-is that gave every
// blog page two <h1>s — the page heading and the body heading — and printed the
// same sentence twice, which is exactly the duplicate-content pattern the
// AdSense review flagged elsewhere on the site.
//
// Kept out of BlogDetailPage.tsx so the component file only exports a
// component (react-refresh) and so these stay unit-testable on their own.

/**
 * Demotes every <h1> in a body to <h2>, preserving attributes, so the rendered
 * post keeps exactly one top-level heading (the page's own).
 */
export function demoteBodyHeadings(html: string): string {
  return html
    .replace(/<h1(\s[^>]*)?>/gi, (_m, attrs) => `<h2${attrs ?? ""}>`)
    .replace(/<\/h1>/gi, "</h2>");
}

/**
 * Removes headings with no text (`<h2><br></h2>`), which authors leave behind
 * as spacing: a screen reader or crawler sees them as unnamed sections. A
 * heading that holds an image keeps the image.
 */
export function dropEmptyHeadings(html: string): string {
  return html.replace(/<h([1-6])(?:\s[^>]*)?>([\s\S]*?)<\/h\1>/gi, (match, _level, inner: string) => {
    if (inner.replace(/<[^>]*>/g, "").replace(/&nbsp;|&#160;|\u00a0|\u200b/g, "").trim()) return match;
    return /<img\s/i.test(inner) ? inner : "";
  });
}

/** Gives every body image without alt text the post's title, the one thing known about it. */
export function fillImageAlts(html: string, title: string): string {
  const alt = title.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").trim();
  if (!alt) return html;
  return html.replace(/<img\b[^>]*>/gi, (tag) => {
    if (/\salt\s*=\s*(?:"[^"]+"|'[^']+')/i.test(tag)) return tag;
    const bare = tag.replace(/\salt(?:\s*=\s*(?:""|''))?(?=[\s/>])/i, "");
    return bare.replace(/^<img/i, () => `<img alt="${alt}"`);
  });
}

/** Links to the retired www host go straight to the live one, not through a redirect. */
export function canonicalHostLinks(html: string): string {
  return retiredPathLinks(html.replace(/(href=["'])https?:\/\/www\.procounsel\.co\.in/gi, "$1https://procounsel.co.in"));
}

/**
 * Old site paths that now 301 elsewhere (see public/_redirects). Posts written
 * before the move still link to them; pointing those links straight at the
 * destination saves crawlers a redirect hop on every such link.
 */
const RETIRED_PATHS: [RegExp, string][] = [[/^\/courses(?:\/[^"'#?]*)?\/?(?=["'#?])/i, "/counselling/"]];

export function retiredPathLinks(html: string): string {
  return html.replace(/(href=["'])(https:\/\/procounsel\.co\.in)?(\/[^"']*)(["'])/gi, (match, open, host, path, close) => {
    for (const [from, to] of RETIRED_PATHS) {
      const probe = `${path}${close}`;
      if (from.test(probe)) return `${open}${host ?? ""}${probe.replace(from, to).slice(0, -1)}${close}`;
    }
    return match;
  });
}

const normalizeHeading = (value: string) =>
  value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/[^a-z0-9 ]/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

/**
 * Drops a leading heading in the post body when it just restates the post
 * title. Only the first heading is ever considered — repeated headings deeper
 * in the article are the author's structure and are left alone.
 */
export function dropRedundantLeadingHeading(html: string, title: string): string {
  const wantedTitle = normalizeHeading(title);
  if (!wantedTitle) return html;

  return html.replace(/^\s*<h([1-6])(?:\s[^>]*)?>([\s\S]*?)<\/h\1>\s*/i, (match, _level, inner) => {
    const heading = normalizeHeading(inner);
    if (!heading) return match;
    // Authors often extend the title with a subtitle ("… : A Complete Guide"),
    // so treat a prefix match in either direction as the same heading.
    const isSame = heading.startsWith(wantedTitle) || wantedTitle.startsWith(heading);
    return isSame ? "" : match;
  });
}

const stripTags = (value: string) =>
  value
    // Inline tags join their text; block tags separate it.
    .replace(/<\/?(?:a|strong|em|b|i|u|span|code|sup|sub)(?:\s[^>]*)?>/gi, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

/**
 * The question-and-answer pairs of a post's FAQ section, for FAQPage JSON-LD.
 * The section is the first <h2> whose text mentions "frequently asked" or "FAQ";
 * each <h3> inside it is a question and the text up to the next heading is its
 * answer. Posts without such a section return [].
 */
export function extractBlogFaqs(html: string): { q: string; a: string }[] {
  const start = html.search(/<h2(?:\s[^>]*)?>(?:(?!<\/h2>)[\s\S])*?(?:frequently asked|faq)/i);
  if (start < 0) return [];
  const afterHeading = html.indexOf("</h2>", start);
  if (afterHeading < 0) return [];
  const rest = html.slice(afterHeading + 5);
  const end = rest.search(/<h2[\s>]/i);
  const section = end < 0 ? rest : rest.slice(0, end);

  const faqs: { q: string; a: string }[] = [];
  const re = /<h3(?:\s[^>]*)?>([\s\S]*?)<\/h3>([\s\S]*?)(?=<h3[\s>]|$)/gi;
  for (const m of section.matchAll(re)) {
    const q = stripTags(m[1]);
    const a = stripTags(m[2]);
    if (q && a) faqs.push({ q, a });
  }
  return faqs;
}
