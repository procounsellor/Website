import { describe, expect, it } from "vitest";
import { splitLeadParagraph } from "@/lib/blogHtml";

const words = (n: number, w = "word") => Array.from({ length: n }, () => w).join(" ");
const textOf = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const paragraphs = (html: string) => html.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) ?? [];
const wordCount = (html: string) => textOf(html).split(" ").length;

describe("blog opening paragraph (answer-first)", () => {
  const answer = `A CAT 2026 percentile between 50 and 85 will not clear the published minimum of most IIMs, but it is not a dead end.`;
  const more = `Several good programmes publish GD-PI shortlists at lower percentiles ${words(30)}. Apply early to the ones that fit.`;

  it("splits a long first paragraph after the last full sentence within 45 words, keeping every word", () => {
    const html = `<p class="lead">${answer} ${more}</p><h2>Options</h2><p>${words(80)}.</p>`;
    const out = splitLeadParagraph(html);
    const ps = paragraphs(out);
    expect(ps[0]).toBe(`<p class="lead">${answer}</p>`);
    expect(ps[1]).toBe(`<p class="lead">${more}</p>`);
    expect(wordCount(ps[0] ?? "")).toBeLessThanOrEqual(45);
    expect(textOf(out)).toBe(textOf(html));
    // The rest of the post is untouched, and running it again changes nothing.
    expect(out.endsWith(`<h2>Options</h2><p>${words(80)}.</p>`)).toBe(true);
    expect(splitLeadParagraph(out)).toBe(out);
  });

  it("never splits inside a link or bold text", () => {
    const html = `<p>${answer} <strong>Shortlists come in February. ${words(30)} here.</strong> ${words(10)}.</p>`;
    const out = splitLeadParagraph(html);
    expect(paragraphs(out)[0]).toBe(`<p>${answer}</p>`);
    expect(paragraphs(out)[1]).toContain("<strong>Shortlists come in February.");
    const linkOnly = `<p><a href="/x">${words(20)}. Next ${words(40)}.</a></p>`;
    expect(splitLeadParagraph(linkOnly)).toBe(linkOnly);
  });

  it("leaves short openings, one long sentence, block content and paragraphs after a heading alone", () => {
    const cases = [
      `<p>${answer}</p><p>${words(60)}.</p>`,
      `<p>${words(70)}.</p>`,
      `<p>${answer} <ul><li>${words(60)}.</li></ul></p>`,
      `<h2>Intro</h2><p>${answer} ${more}</p>`,
      `<div>No paragraph at all. ${words(60)}.</div>`,
    ];
    for (const html of cases) expect(splitLeadParagraph(html)).toBe(html);
  });

  it("does not take an abbreviation or a decimal for a sentence end", () => {
    const html = `<p>${words(5)} the fee is approx. Rs. 25.5 lakh at IIM A. ${words(10)} ends here. Then ${words(40)}.</p>`;
    const out = splitLeadParagraph(html);
    expect(paragraphs(out)[0]).toBe(`<p>${words(5)} the fee is approx. Rs. 25.5 lakh at IIM A. ${words(10)} ends here.</p>`);
  });
});
