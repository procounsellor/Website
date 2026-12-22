import { afterEach, describe, expect, it, vi } from "vitest";
const captureLeadFromUser = vi.hoisted(() => vi.fn());
vi.mock("@/api/leads", async (original) => ({ ...(await original<typeof import("@/api/leads")>()), captureLeadFromUser }));
import { readFileSync } from "node:fs";
import path from "node:path";
import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAuthStore } from "@/store/AuthStore";
import CatAfterResultPack from "@/pages/mba-public/CatAfterResultPack";
import Cat2026Result from "@/pages/mba-public/Cat2026Result";
import IimCallPredictor from "@/pages/mba-public/IimCallPredictor";
import IimShortlistingCriteria from "@/pages/mba-public/IimShortlistingCriteria";
import MbaAdmissionGuide from "@/pages/mba-public/MbaAdmissionGuide";
import MbaResourcesHub from "@/pages/mba-public/MbaResourcesHub";
import { CHECKLIST, PACK_PATH, criteriaRows, minimumRows } from "@/content/catAfterResultPack";
import { GD_TOPICS, GD_TOPIC_COUNT, PI_PRACTICE_QUESTIONS, WAT_PRACTICE_TOPICS, WAT_TOPIC_COUNT } from "@/content/mbaWatPiGuides";
import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";
import { MBA_PATHS, mbaPublishedRoutes } from "@/lib/mbaRoutes.mjs";
import { STATIC_ROUTES } from "../../scripts/site-routes.mjs";
import ROUTES_JSON from "../../scripts/mba-routes.json";

/**
 * /mba-resources/cat-2026-after-result-pack: a public, prerendered landing page
 * whose pack (IIM shortlisting weights, minimum percentiles by category, WAT/GD/PI
 * practice topics, checklist) opens only after the phone-OTP login. The figures
 * come from the snapshot with their sources; topics are never said to have been asked.
 */

vi.mock("@/components/leads/QuickLeadForm", () => ({ default: () => <div data-testid="quick-lead-form" /> }));

function renderAt(el: ReactNode, at = PACK_PATH) {
  return render(
    <HelmetProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[at]}>{el}</MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );
}

const canonical = () => document.head.querySelector('link[rel="canonical"]')?.getAttribute("href");
const hrefs = () => Array.from(document.querySelectorAll("a[href]")).map((a) => a.getAttribute("href") ?? "");
const ld = () =>
  Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((n) => JSON.parse(n.textContent || "null"));
const signIn = () => act(() => useAuthStore.setState({ isAuthenticated: true, role: "student", userId: "test-user", isLoginToggle: false }));
/** "Was asked", "were asked", "has been asked": claims the repo has no official source for. */
const ASKED_CLAIM = /\b(was|were|been|is|are) (actually )?asked\b/i;

afterEach(() => {
  cleanup();
  useAuthStore.setState({ isAuthenticated: false, isLoginToggle: false, role: null, userId: null });
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("registration", () => {
  it("is a published MBA route, in the route list, prerendered and in the committed sitemap", () => {
    expect(mbaPublishedRoutes(MBA_SNAPSHOT)).toContain(PACK_PATH);
    expect(ROUTES_JSON).toContain(PACK_PATH);
    expect(STATIC_ROUTES).toContain(PACK_PATH);
    const sitemap = readFileSync(path.resolve(process.cwd(), "public/sitemap.xml"), "utf8");
    expect(sitemap).toContain(`<loc>https://procounsel.co.in${PACK_PATH}/</loc>`);
  });

  it("is linked from the result page, the MBA hub, the IIM call predictor, the shortlisting criteria page and the resources hub", () => {
    for (const [el, at] of [
      [<Cat2026Result key="r" />, MBA_PATHS.catResult],
      [<MbaAdmissionGuide key="h" />, MBA_PATHS.hub],
      [<IimCallPredictor key="p" />, MBA_PATHS.callPredictor],
      [<IimShortlistingCriteria key="c" />, MBA_PATHS.shortlistingCriteria],
      [<MbaResourcesHub key="x" />, MBA_PATHS.resources],
    ] as const) {
      renderAt(el, at);
      expect(hrefs(), at).toContain(PACK_PATH);
      cleanup();
    }
  }, 60_000);
});

describe("landing page", () => {
  it("has one H1, a short title, self-canonical, Article, BreadcrumbList and FAQ schema matching the visible FAQ", async () => {
    renderAt(<CatAfterResultPack />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    await waitFor(() => expect(canonical()).toBe(`https://procounsel.co.in${PACK_PATH}/`));
    expect(document.title.length).toBeLessThanOrEqual(60);
    const article = ld().find((n) => n?.["@type"] === "Article");
    expect(article.datePublished).toBe("2026-12-22");
    expect(article.dateModified).toBe("2026-12-22");
    expect(ld().map((n) => n?.["@type"])).toEqual(expect.arrayContaining(["BreadcrumbList", "FAQPage"]));
    const faq = ld().find((n) => n?.["@type"] === "FAQPage");
    const section = screen.getByRole("heading", { name: "Frequently asked questions" }).closest("section")!;
    const qs = within(section).getAllByRole("heading", { level: 3 });
    expect(faq.mainEntity.map((e: { name: string }) => e.name)).toEqual(qs.map((h) => h.textContent));
    for (const [i, h] of qs.entries()) expect(h.nextElementSibling?.textContent).toBe(faq.mainEntity[i].acceptedAnswer.text);
  });

  it("describes all four parts publicly and never promises a call or admission", () => {
    renderAt(<CatAfterResultPack />);
    const inside = screen.getByRole("heading", { name: "What is inside the pack?" }).closest("section")!;
    for (const part of ["IIM shortlisting criteria", "Minimum CAT percentiles by category", "WAT, GD and PI practice topics", "After-result checklist"]) {
      expect(within(inside).getByRole("heading", { name: part })).toBeInTheDocument();
    }
    expect(document.body.textContent).not.toMatch(/guaranteed (call|admission)|assured (call|admission)|100% (call|admission)/i);
  });
});

describe("login gate", () => {
  it("signed out: the pack's figures, topics and PDF button are not in the page at all, only the outline and the login button", () => {
    renderAt(<CatAfterResultPack />);
    expect(screen.getByRole("button", { name: "Log in to get the pack" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Download PDF/ })).toBeNull();
    expect(screen.queryByRole("table", { name: /composite score weights/ })).toBeNull();
    expect(screen.queryByRole("table", { name: /Minimum CAT percentiles by category/ })).toBeNull();
    expect(document.getElementById("cat-after-result-pack")).toBeNull();
    const text = document.body.textContent ?? "";
    for (const [, topic] of WAT_PRACTICE_TOPICS.slice(-3)) expect(text).not.toContain(topic);
    for (const t of GD_TOPICS.slice(-3)) expect(text).not.toContain(t);
    // Clicking the lock opens the login dialog.
    fireEvent.click(screen.getByRole("button", { name: "Log in to get the pack" }));
    expect(useAuthStore.getState().isLoginToggle).toBe(true);
  });

  it("signed in: the pack opens with every IIM's weights and minimums matching the snapshot, each with its source", () => {
    renderAt(<CatAfterResultPack />);
    signIn();
    expect(screen.queryByRole("button", { name: "Log in to get the pack" })).toBeNull();
    const pack = document.getElementById("cat-after-result-pack")!;
    expect(pack).not.toBeNull();
    const links = Array.from(pack.querySelectorAll("a[href]")).map((a) => a.getAttribute("href"));

    // Part A: one row per IIM; weights straight from the snapshot's formula; source linked; batch labelled.
    const criteria = within(pack).getByRole("table", { name: "IIM interview-shortlisting composite score weights" });
    const rows = within(criteria).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(MBA_SNAPSHOT.institutes.length);
    for (const c of MBA_SNAPSHOT.composite) {
      const row = rows.find((r) => r.querySelector("td")?.textContent === c.shortName)!;
      expect(row, c.slug).toBeTruthy();
      expect(row.textContent).toContain(c.policyBatch);
      const scale = c.parts.reduce((s, p) => s + p.weight, 0);
      for (const p of c.parts) expect(row.textContent).toContain(`${p.label} ${scale === 100 ? `${p.weight}%` : `${p.weight} of ${scale}`}`);
      expect(links).toContain(c.source.url);
    }
    const iima = rows.find((r) => r.querySelector("td")?.textContent === "IIM Ahmedabad")!;
    expect(iima.textContent).toContain("CAT 2026 total percentile 65%");
    expect(iima.textContent).toContain("Application rating (AR) 35%");

    // Part B: every IIM's latest General overall minimum, with the policy linked.
    const mins = within(pack).getByRole("table", { name: "Minimum CAT percentiles by category, non-PwD candidates" });
    const minRows = within(mins).getAllByRole("row").slice(1);
    expect(minRows).toHaveLength(minimumRows(false).length);
    for (const inst of MBA_SNAPSHOT.institutes) {
      const latest = inst.cutoffs.map((c) => c.policyBatch).sort().pop()!;
      const general = inst.cutoffs.find((c) => c.policyBatch === latest && c.category === "General" && !c.pwd && !c.noPercentileMinimum && c.overall !== null);
      const instRows = minRows.filter((r) => r.querySelector("td")?.textContent?.startsWith(inst.shortName));
      expect(instRows.length, inst.slug).toBeGreaterThan(0);
      if (general) expect(instRows.some((r) => r.textContent!.includes(String(general.overall))), inst.slug).toBe(true);
      expect(links).toContain(inst.cutoffs.find((c) => c.policyBatch === latest)!.source.url);
    }
    expect(within(pack).getByRole("table", { name: "Minimum CAT percentiles by category, PwD candidates" })).toBeInTheDocument();
    // Every row of either table shows its batch; older policies are labelled as last year's.
    expect(within(mins).getAllByText(/last year’s policy/).length).toBe(minimumRows(false).filter((r) => r.lastYear).length);

    // Part C and D are there, and the PDF button.
    for (const [, topic] of WAT_PRACTICE_TOPICS) expect(pack.textContent).toContain(topic);
    for (const t of GD_TOPICS) expect(pack.textContent).toContain(t);
    for (const q of PI_PRACTICE_QUESTIONS) expect(pack.textContent).toContain(q.question);
    for (const item of CHECKLIST) expect(pack.textContent).toContain(item.text);
    expect(screen.getByRole("button", { name: /Download PDF/ })).toBeInTheDocument();
  });

  it("the pack never says a topic was asked, labels the topics as practice and cites every dated checklist step", () => {
    renderAt(<CatAfterResultPack />);
    signIn();
    const pack = document.getElementById("cat-after-result-pack")!;
    expect(pack.textContent).not.toMatch(ASKED_CLAIM);
    expect(pack.textContent).toMatch(/not topics or questions any IIM has announced, set or asked/);
    for (const t of [...WAT_PRACTICE_TOPICS.map(([, x]) => x), ...GD_TOPICS, ...PI_PRACTICE_QUESTIONS.map((q) => q.question)]) {
      expect(t).not.toMatch(ASKED_CLAIM);
    }
    for (const item of CHECKLIST.filter((i) => i.when)) {
      expect(item.source?.url, item.text).toBeTruthy();
      expect(Array.from(pack.querySelectorAll("a[href]")).map((a) => a.getAttribute("href"))).toContain(item.source!.url);
    }
  });

  it("Download PDF opens a print window with only the pack in it", () => {
    const write = vi.fn();
    const print = vi.fn();
    const fake = {
      document: { open: vi.fn(), write, close: vi.fn() },
      focus: vi.fn(),
      print,
      setTimeout: (fn: () => void) => fn(),
    };
    const open = vi.spyOn(window, "open").mockReturnValue(fake as unknown as Window);
    renderAt(<CatAfterResultPack />);
    signIn();
    fireEvent.click(screen.getByRole("button", { name: /Download PDF/ }));
    expect(open).toHaveBeenCalled();
    const html = write.mock.calls[0][0] as string;
    expect(html).toContain("ProCounsel CAT 2026 After-Result Pack");
    expect(html).toContain("Part A. IIM shortlisting criteria");
    expect(html).toContain("Part D. After-result checklist");
    expect(html).not.toContain("Download PDF");
    expect(html).not.toContain("Log in");
    expect(print).toHaveBeenCalled();
  });
});

describe("pack data", () => {
  it("criteria rows say 'Not verified' only where the snapshot has no formula, and carry a source otherwise", () => {
    for (const r of criteriaRows()) {
      const c = MBA_SNAPSHOT.composite.find((x) => x.slug === r.slug);
      if (c) {
        expect(r.source?.url).toBe(c.source.url);
        expect(r.batch).toBe(c.policyBatch);
      } else {
        expect(r.weights).toBe("Not verified");
      }
    }
  });

  it("the WAT practice set is refreshed for 2027: 50 topics including an ethics theme, and 20 GD topics", () => {
    expect(WAT_TOPIC_COUNT).toBe(50);
    expect(new Set(WAT_PRACTICE_TOPICS.map(([theme]) => theme))).toEqual(
      new Set(["Economy", "Technology and AI", "Business", "Society", "Policy and governance", "Ethics", "Abstract"]),
    );
    expect(GD_TOPIC_COUNT).toBe(20);
    expect(new Set(GD_TOPICS).size).toBe(GD_TOPICS.length);
    expect(new Set(WAT_PRACTICE_TOPICS.map(([, t]) => t)).size).toBe(WAT_PRACTICE_TOPICS.length);
  });
});
