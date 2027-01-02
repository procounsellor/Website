// Writes dist/llms-full.txt: the text of every page that llms.txt links to,
// taken from the prerendered HTML, so AI assistants can read the facts
// without running the app.
//
// Runs in `postbuild`, after the prerender. It only reads what the build has
// already published, so the file can never say more than the pages do:
//   - answer-key and mock-test pages contribute their title, summary and
//     headings only (answers and questions stay behind the free login);
//   - navigation, forms, buttons and scripts are dropped;
//   - any mobile number other than ProCounsel's public business lines is
//     removed.
// If anything goes wrong the build carries on without the file.

import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pageContentDate } from "./sitemap-lastmod.mjs";

const ORIGIN = "https://procounsel.co.in";
// ProCounsel's own published helplines (Organization schema, contact page).
const PUBLIC_NUMBERS = new Set(["7004789484", "7004794849", "9470988669"]);
/** Pages whose body must not be copied out: only title, summary and headings. */
const HEADINGS_ONLY = /(answer-key|mock-test|free-mock-tests|mba\/exam)/;
const MAX_WORDS_PER_PAGE = 1500;

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", rarr: "→", middot: "·", hellip: "…" };

export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** `[Title](https://procounsel.co.in/path/)` links in llms.txt, first occurrence of each path, in order. */
export function parseLlmsLinks(txt) {
  const seen = new Set();
  const out = [];
  for (const m of txt.matchAll(/\[([^\]]+)\]\((https:\/\/procounsel\.co\.in(\/[^)\s#?]*))\)/g)) {
    const p = m[3].endsWith("/") ? m[3] : `${m[3]}/`;
    if (seen.has(p) || /\.(txt|xml|pdf)\/$/.test(p)) continue;
    seen.add(p);
    out.push({ title: m[1], url: `${ORIGIN}${p}`, path: p });
  }
  return out;
}

export function redactPhones(s) {
  return s.replace(/(?<!\d)(?:\+?91[\s-]?)?([6-9]\d{9})(?!\d)/g, (m, n) => (PUBLIC_NUMBERS.has(n) ? m : "[number removed]"));
}

const meta = (html, re) => decodeEntities(html.match(re)?.[1] ?? "").trim();

/** The page's <main> as plain Markdown-ish text. */
export function pageToMarkdown(html, { headingsOnly = false } = {}) {
  // Pages without a <main> (some older templates): the app root minus the site header and footer.
  let main =
    html.match(/<main\b[^>]*>([\s\S]*)<\/main>/i)?.[1] ??
    (html.match(/<div id="root"[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? "")
      .replace(/<header\b[\s\S]*?<\/header>/gi, " ")
      .replace(/<footer\b[\s\S]*?<\/footer>/gi, " ");
  main = main
    .replace(/<(script|style|noscript|svg|nav|form|button|select|textarea|template)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  if (headingsOnly) {
    const heads = [...main.matchAll(/<h([2-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map(
      (m) => `${"#".repeat(Number(m[1]) + 1)} ${decodeEntities(m[2].replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim()}`,
    );
    return heads.filter((h) => !/^#+\s*$/.test(h)).join("\n");
  }
  const text = main
    .replace(/<h([1-4])\b[^>]*>/gi, (_, n) => `\n\n${"#".repeat(Math.min(Number(n) + 1, 5))} `)
    .replace(/<\/h[1-4]>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "\n- ")
    .replace(/<\/(td|th)>/gi, " | ")
    .replace(/<tr\b[^>]*>/gi, "\n| ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|article|ul|ol|table|tr|dl|dd|dt|figure|caption|summary|details|blockquote)>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  return decodeEntities(text)
    .split("\n")
    .map((l) => l.replace(/[ \t\u00a0]+/g, " ").trim())
    .filter((l) => l && l !== "-" && l !== "|" && !/^(\|\s*)+$/.test(l))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}

function capWords(s, max) {
  const words = s.split(/\s+/);
  if (words.length <= max) return s;
  let count = 0;
  const lines = [];
  for (const line of s.split("\n")) {
    count += line.split(/\s+/).length;
    if (count > max) break;
    lines.push(line);
  }
  return `${lines.join("\n")}\n\n(Shortened here. The full page is at the URL above.)`;
}

/** One section per page. `readPage(path)` returns its prerendered HTML or null. */
export function buildLlmsFull(llmsTxt, readPage, today) {
  const intro = llmsTxt.split(/\n## /)[0].trim();
  const sections = [];
  for (const link of parseLlmsLinks(llmsTxt)) {
    const html = readPage(link.path);
    if (!html) continue;
    const headingsOnly = HEADINGS_ONLY.test(link.path);
    const title = meta(html, /<title[^>]*>([\s\S]*?)<\/title>/i) || link.title;
    const description = meta(html, /<meta\s+name="description"\s+content="([^"]*)"/i);
    const date = pageContentDate(html);
    let body = pageToMarkdown(html, { headingsOnly });
    if (headingsOnly) body = `${body}\n\n(Answers, questions and results on this page are shown after a free login on procounsel.co.in.)`.trim();
    body = capWords(body, MAX_WORDS_PER_PAGE);
    sections.push(
      [`## ${title}`, `URL: ${link.url}`, date ? `Last updated: ${date}` : null, description ? `Summary: ${description}` : null, "", body]
        .filter((l) => l !== null)
        .join("\n"),
    );
  }
  const head = `${intro.replace(/^# ProCounsel/, "# ProCounsel: full text of the key pages")}\n\nThis file is generated at each build from the pages listed in ${ORIGIN}/llms.txt (built ${today}). Each section is one page's own text. Predictions are estimates from past data, not a guarantee of a call or admission; confirm dates and rules on the official websites.`;
  return redactPhones(`${head}\n\n${sections.join("\n\n---\n\n")}\n`);
}

async function main() {
  const dist = path.resolve(process.cwd(), process.argv[2] ?? "dist");
  const llmsTxt = await readFile(path.join(dist, "llms.txt"), "utf8");
  const cache = new Map();
  const readPage = (p) => {
    const file = path.join(dist, ...p.split("/").filter(Boolean), "index.html");
    if (!existsSync(file)) return null;
    return cache.get(file) ?? null;
  };
  // Pre-read every linked page (async), then build synchronously.
  for (const link of parseLlmsLinks(llmsTxt)) {
    const file = path.join(dist, ...link.path.split("/").filter(Boolean), "index.html");
    if (existsSync(file)) cache.set(file, await readFile(file, "utf8"));
  }
  const today = new Date().toISOString().slice(0, 10);
  const out = buildLlmsFull(llmsTxt, readPage, today);
  await writeFile(path.join(dist, "llms-full.txt"), out, "utf8");
  console.log(`llms-full.txt: ${cache.size} pages, ${Math.round(out.length / 1024)} KB`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.warn(`llms-full.txt skipped: ${err?.message ?? err}`);
  });
}
