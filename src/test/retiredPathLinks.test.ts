import { describe, expect, it } from "vitest";
import { canonicalHostLinks } from "@/lib/blogHtml";

describe("blog links to retired paths", () => {
  it("points /courses links straight at their redirect target", () => {
    expect(canonicalHostLinks('<a href="/courses">x</a>')).toBe('<a href="/counselling/">x</a>');
    expect(canonicalHostLinks('<a href="https://www.procounsel.co.in/courses/">x</a>')).toBe('<a href="https://procounsel.co.in/counselling/">x</a>');
    expect(canonicalHostLinks('<a href="/courses/abc">x</a>')).toBe('<a href="/counselling/">x</a>');
  });
  it("leaves other links alone", () => {
    for (const html of ['<a href="/courses-list">x</a>', '<a href="/counselling/">x</a>', '<a href="https://example.org/courses">x</a>']) {
      expect(canonicalHostLinks(html)).toBe(html);
    }
  });
});
