import { describe, expect, it } from "vitest";
import { webPageJsonLd } from "@/lib/webPageSchema";
import { FIRST_PUBLISHED } from "@/data/firstPublished";

const page = (path: string, dateModified?: string) => webPageJsonLd({ name: "n", description: "d", path, crumbs: [{ name: "n" }], dateModified })[0];

describe("WebPage datePublished", () => {
  const listed = "/exams/neet-ug";
  const first = FIRST_PUBLISHED[`${listed}/`];

  it("is the day the URL first went live, when that is listed", () => {
    expect(first).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(page(listed).datePublished).toBe(first);
    expect(page(listed, "2099-01-01").datePublished).toBe(first);
  });

  it("is left out when it would be later than the date the page shows", () => {
    const p = page(listed, "2000-01-01");
    expect(p.datePublished).toBeUndefined();
    expect(p.dateModified).toBe("2000-01-01");
  });

  it("is left out for URLs with no recorded first day", () => {
    expect(page("/not-a-listed-page").datePublished).toBeUndefined();
  });
});
