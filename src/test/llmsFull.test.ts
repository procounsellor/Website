import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildLlmsFull, pageToMarkdown, parseLlmsLinks, redactPhones } from "../../scripts/generate-llms-full.mjs";

const page = (main: string, extra = "") =>
  `<html><head><title>T</title><meta name="description" content="D &amp; more">${extra}</head><body><header>menu</header><main>${main}</main><footer>foot</footer></body></html>`;

describe("llms-full.txt generator", () => {
  it("reads every procounsel.co.in link in llms.txt once, in order", () => {
    const links = parseLlmsLinks(readFileSync("public/llms.txt", "utf8"));
    expect(links.length).toBeGreaterThan(50);
    expect(new Set(links.map((l) => l.path)).size).toBe(links.length);
    for (const l of links) expect(l.url.startsWith("https://procounsel.co.in/")).toBe(true);
  });

  it("keeps the page text and drops navigation, forms, buttons and scripts", () => {
    const md = pageToMarkdown(
      page(
        `<h1>Title</h1><nav><a>Skip me</a></nav><p>First fact.</p><ul><li>One</li><li>Two</li></ul><form><input/><button>Send</button></form><script>x=1</script><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>`,
      ),
    );
    expect(md).toContain("## Title");
    expect(md).toContain("First fact.");
    expect(md).toContain("- One");
    expect(md).toContain("| A | B |");
    expect(md).not.toMatch(/Skip me|Send|x=1|menu|foot/);
  });

  it("copies only headings from answer-key and mock-test pages", () => {
    const llms = "# ProCounsel\n\n> intro\n\n## After CAT\n\n- [Key](https://procounsel.co.in/cat-2026-answer-key/): key\n";
    const html = page(`<h1>CAT key</h1><h2>Slot 1</h2><p>Question 1 answer is B</p>`);
    const out = buildLlmsFull(llms, () => html, "2027-01-02");
    expect(out).toContain("### Slot 1");
    expect(out).not.toContain("answer is B");
    expect(out).toContain("free login");
  });

  it("removes private mobile numbers but keeps the public business lines", () => {
    expect(redactPhones("Call 9876543210 or +91 7004789484")).toBe("Call [number removed] or +91 7004789484");
  });

  it("writes one section per page with its URL, date and summary", () => {
    const llms = "# ProCounsel\n\n> intro\n\n## Tools\n\n- [A](https://procounsel.co.in/a/): a\n- [B](https://procounsel.co.in/b/): b\n";
    const ld = `<script type="application/ld+json">{"@type":"WebPage","dateModified":"2026-12-30"}</script>`;
    const out = buildLlmsFull(llms, (p) => (p === "/a/" ? page("<p>Alpha</p>", ld) : null), "2027-01-02");
    expect(out).toContain("URL: https://procounsel.co.in/a/");
    expect(out).toContain("Last updated: 2026-12-30");
    expect(out).toContain("Summary: D & more");
    expect(out).toContain("Alpha");
    expect(out).not.toContain("procounsel.co.in/b/\n");
  });
});
