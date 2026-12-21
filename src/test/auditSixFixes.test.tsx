import { describe, expect, it } from "vitest";
import { clampDescription } from "@/lib/seoDescription";
import { canonicalHostLinks, dropEmptyHeadings, fillImageAlts } from "@/lib/blogHtml";
import { publicBio } from "@/lib/counsellorBio";
import { COUNSELLING_CATEGORIES } from "@/lib/counsellingCategories";
import { COUNSELLING_EXAMS } from "@/lib/counsellingExams";
import { COUNSELLOR_BIOS } from "@/data/counsellorBios";

describe("clampDescription", () => {
  it("leaves a description that fits alone", () => {
    expect(clampDescription("Short and complete.")).toBe("Short and complete.");
  });

  it("ends a long one on a finished sentence or clause, never mid-phrase", () => {
    const sentence = `${"A".repeat(60)} ${"b".repeat(50)}. ${"c ".repeat(60)}`;
    expect(clampDescription(sentence)).toBe(`${"A".repeat(60)} ${"b".repeat(50)}.`);
    const clause =
      "IIM Jammu CAT cut-off: minimum 91 overall and 72 in each section (Male); 89 overall and 71 in each section (Female); 80 overall and 60 in each section for the rest.";
    expect(clampDescription(clause)).toBe(
      "IIM Jammu CAT cut-off: minimum 91 overall and 72 in each section (Male); 89 overall and 71 in each section (Female).",
    );
  });

  it("does not cut inside brackets or inside a number", () => {
    const out = clampDescription(
      "Law colleges in India with verified fees, seats and the entrance tests that each of them accepts today (CLAT, MH-CET Law, SLAT, LNAT and a great many more) from documents.",
    );
    expect(out.split("(").length).toBe(out.split(")").length);
    const number = clampDescription(
      `${"To get Computer Science at one of the top NITs you need a JEE Main rank of roughly ".padEnd(100, "x")} 1,500 to 5,000 which is about the 99.7 percentile of all the candidates`,
    );
    expect(number).not.toMatch(/\b1\.$/);
    expect(out.length).toBeLessThanOrEqual(155);
  });
});

describe("blog bodies", () => {
  it("drops empty headings but keeps their images and real headings", () => {
    expect(dropEmptyHeadings("<h2><br></h2><p>a</p><h3>&nbsp;</h3><h2>Real</h2>")).toBe("<p>a</p><h2>Real</h2>");
    expect(dropEmptyHeadings('<h2><img src="x.jpg"></h2>')).toBe('<img src="x.jpg">');
  });

  it("fills only missing image alts, and escapes the title", () => {
    expect(fillImageAlts('<img src="x.jpg">', 'A "B" & C')).toBe('<img alt="A &quot;B&quot; &amp; C" src="x.jpg">');
    expect(fillImageAlts('<img alt="" src="x.jpg">', "T")).toBe('<img alt="T" src="x.jpg">');
    expect(fillImageAlts('<img src="x.jpg" alt="Chart">', "T")).toBe('<img src="x.jpg" alt="Chart">');
  });

  it("points www links at the live host", () => {
    expect(canonicalHostLinks('<a href="https://www.procounsel.co.in/mba-colleges/">')).toBe('<a href="https://procounsel.co.in/mba-colleges/">');
    // Retired paths are also moved to their live page (see retiredPathLinks.test.ts).
    expect(canonicalHostLinks('<a href="https://www.procounsel.co.in/courses">')).toBe('<a href="https://procounsel.co.in/counselling/">');
  });
});

describe("publicBio", () => {
  const CONTACT = /[\w.+-]+@[\w-]+\.\w+|(?<!\d)[6-9]\d{4}[\s-]?\d{5}(?!\d)/;

  it("removes phone numbers and emails with their labels", () => {
    expect(publicBio("Teacher, Dahanu | 📞 7000000000 | ✉️ someone@example.com\nTen years")).toBe("Teacher, Dahanu\nTen years");
    expect(publicBio("Helps students.\n📞 Mobile: 7000000000\n📧 Email: a.b@example.com")).toBe("Helps students.");
  });

  it("keeps ordinary text and numbers", () => {
    const text = "Contact me for CAP 2027. 14+ years, 10,000 students, since 2008.";
    expect(publicBio(text)).toBe(text);
  });

  it("leaves no contact details in any published bio", () => {
    expect(Object.values(COUNSELLOR_BIOS).filter((b) => CONTACT.test(publicBio(b)))).toHaveLength(0);
  });
});

describe("counselling pages open with an answer", () => {
  const pages = [...COUNSELLING_CATEGORIES, ...COUNSELLING_EXAMS.filter((e) => !COUNSELLING_CATEGORIES.includes(e))];

  it.each(pages.map((p) => [p.slug, p] as const))("%s", (_slug, p) => {
    expect(p.intro).not.toMatch(/^(You|Your|“|")/);
    expect(p.intro.slice(0, 120).toLowerCase()).toContain("counselling");
    expect(clampDescription(p.description)).not.toMatch(/…$/);
    if (p.slug !== "mba-counselling") expect(p.sections.some((s) => s.heading?.endsWith("?"))).toBe(true);
  });
});
