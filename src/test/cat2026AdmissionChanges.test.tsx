import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";
import Cat2026AdmissionChanges from "@/pages/mba-public/Cat2026AdmissionChanges";
import MbaAdmissionGuide from "@/pages/mba-public/MbaAdmissionGuide";
import CatExamPattern from "@/pages/mba-public/CatExamPattern";
import MbaResourcesHub from "@/pages/mba-public/MbaResourcesHub";
import IimCutoffs from "@/pages/mba-public/IimCutoffs";
import IimCallPredictor from "@/pages/mba-public/IimCallPredictor";
import {
  INSTITUTES_ON_LATEST_BATCH,
  INSTITUTES_WITH_LATEST_POLICY,
  LATEST_POLICY_BATCH,
  LATEST_POLICY_SETS_NO_MINIMUM,
  MBA_INSTITUTES,
  PREVIOUS_POLICY_BATCH,
  isPublished,
} from "@/lib/mbaPublic";
import { COMPOSITE_POLICIES, compositeNamesByStatus, latestPolicyStatusSentence } from "@/lib/iimCallPredictor";
import { INSTITUTE_CHANGES, PUBLISHED_CHANGES, changeSummary, instituteChange } from "@/lib/catPolicyChanges";
import { catResultEntry, catWhatsNew } from "@/content/catWhatsNew";
import { CAT_2026_DATES, RESULT_DECLARED_ON, catResultSentence } from "@/lib/catSeason";
import { MBA_PATHS, mbaPublishedRoutes } from "@/lib/mbaRoutes.mjs";
import { searchSite } from "@/lib/siteSearch";
import { SITEMAP_EXCLUDED_ROUTES, STATIC_ROUTES, getPrerenderRoutes } from "../../scripts/site-routes.mjs";
import ROUTES_JSON from "../../scripts/mba-routes.json";
import type { MbaCollege } from "@/data/mbaSnapshotTypes";

vi.mock("@/components/leads/QuickLeadForm", () => ({ default: () => <div data-testid="quick-lead-form" /> }));

const PATH = MBA_PATHS.admissionChanges;
const IIMB = MBA_INSTITUTES.find((i) => i.slug === "iim-bangalore")!;
const IIMB_POLICY = IIMB.cutoffs.find((c) => c.policyBatch === LATEST_POLICY_BATCH)!.source.url;

function renderPage(el: ReactElement, path = PATH) {
  return render(
    <HelmetProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[path]}>{el}</MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );
}
const hrefs = () => Array.from(document.querySelectorAll("a[href]")).map((a) => a.getAttribute("href") ?? "");
const ldTypes = () =>
  Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((n) => JSON.parse(n.textContent || "null")?.["@type"]);

afterEach(() => cleanup());

describe("route", () => {
  it("is published, in the route list, prerendered and in the sitemap's route list", () => {
    expect(PATH).toBe("/mba-resources/cat-2026-admission-changes");
    expect(mbaPublishedRoutes(MBA_SNAPSHOT)).toContain(PATH);
    expect(ROUTES_JSON).toContain(PATH);
    expect(isPublished(PATH)).toBe(true);
    expect(STATIC_ROUTES).toContain(PATH);
    expect(getPrerenderRoutes()).toContain(PATH);
    expect(SITEMAP_EXCLUDED_ROUTES.has(PATH)).toBe(false);
  });

  it("is gated on IIM minimums from two policy batches", () => {
    const oneBatch = {
      ...MBA_SNAPSHOT,
      institutes: MBA_SNAPSHOT.institutes.map((i) => ({ ...i, cutoffs: i.cutoffs.filter((c) => c.policyBatch === LATEST_POLICY_BATCH) })),
    };
    expect(mbaPublishedRoutes(oneBatch)).not.toContain(PATH);
  });

  it("site search finds it", () => {
    expect(searchSite("cat 2026 admission changes").flatMap((g) => g.hits.map((h) => h.url))).toContain(PATH);
  });
});

describe("changes worked out from the snapshot", () => {
  it("IIM Bangalore: the 2027-29 policy sets no percentile minimum, against last batch's cut-offs", () => {
    const c = INSTITUTE_CHANGES.find((x) => x.inst.slug === "iim-bangalore")!;
    expect(c.state).toBe("latest-no-minimum");
    expect(c.minimums.kind).toBe("removed");
    if (c.minimums.kind !== "removed") return;
    const prevGeneral = IIMB.cutoffs.find((r) => r.policyBatch === PREVIOUS_POLICY_BATCH && r.category === "General" && !r.pwd)!;
    const general = c.minimums.previous.find((r) => r.group === "General")!;
    expect(general.previous).toContain(`${prevGeneral.overall} overall`);
    expect(c.minimums.previous).toHaveLength(IIMB.cutoffs.filter((r) => r.policyBatch === PREVIOUS_POLICY_BATCH).length);
    expect(c.latestSource?.url).toBe(IIMB_POLICY);
    expect(changeSummary(c)).toMatch(/no CAT 2026 percentile minimum/);
  });

  it("unchanged minimums are claimed only where the record's own note says so", () => {
    const unchanged = INSTITUTE_CHANGES.filter((c) => c.minimums.kind === "unchanged-per-policy").map((c) => c.inst.slug);
    const fromNotes = MBA_INSTITUTES.filter((i) =>
      i.cutoffs.some((c) => c.policyBatch === LATEST_POLICY_BATCH && new RegExp(`unchanged from the ${PREVIOUS_POLICY_BATCH} policy`).test(c.notes ?? "")),
    ).map((i) => i.slug);
    expect(unchanged).toEqual(fromNotes);
    expect(unchanged.length).toBeGreaterThan(0);
  });

  it("an IIM with only latest-batch minimums and no such note is shown, not compared", () => {
    for (const c of INSTITUTE_CHANGES.filter((x) => x.minimums.kind === "latest-only")) {
      expect(changeSummary(c)).toMatch(/no change is claimed/);
      expect(c.inst.cutoffs.some((r) => r.policyBatch === PREVIOUS_POLICY_BATCH)).toBe(false);
    }
  });

  it("compares figure by figure when both batches are held", () => {
    const base = MBA_INSTITUTES.find((i) => i.slug === "iim-ahmedabad")!;
    const prev = base.cutoffs.map((c) => ({ ...c, policyBatch: PREVIOUS_POLICY_BATCH, overall: c.category === "General" && !c.pwd ? 99 : c.overall }));
    const fake: MbaCollege = { ...base, slug: "test-iim", shortName: "Test IIM", cutoffs: [...base.cutoffs, ...prev] };
    const c = instituteChange(fake);
    expect(c.minimums).toEqual({
      kind: "changed",
      changes: [{ programCode: base.cutoffs[0].programCode, group: "General", field: "overall", from: 99, to: 95 }],
    });
    const same = instituteChange({ ...base, slug: "test-iim-2", cutoffs: [...base.cutoffs, ...base.cutoffs.map((x) => ({ ...x, policyBatch: PREVIOUS_POLICY_BATCH }))] });
    expect(same.minimums.kind).toBe("same");
  });

  it("an IIM with no latest-batch policy says so", () => {
    for (const c of INSTITUTE_CHANGES.filter((x) => x.state === "previous")) {
      expect(changeSummary(c)).toMatch(new RegExp(`had not published a ${LATEST_POLICY_BATCH} policy`));
      expect(c.latestSource).toBeNull();
    }
  });
});

describe("the page", () => {
  it("renders the IIM Bangalore change with its official source, with an Article, FAQ and breadcrumb head", () => {
    renderPage(<Cat2026AdmissionChanges />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(`What Changed for CAT 2026 Admissions`);
    const card = screen.getByRole("article", { name: "IIM Bangalore" });
    expect(within(card).getByText(/no CAT 2026 percentile minimum/)).toBeInTheDocument();
    expect(within(card).getAllByText("No percentile minimum").length).toBeGreaterThan(0);
    expect(within(card).getByRole("link", { name: /2027-29 Admission Procedure/ })).toHaveAttribute("href", IIMB_POLICY);
    expect(screen.getByText(/Reviewed by ProCounsel counselling team/)).toBeInTheDocument();
    expect(screen.getByText(/Official sources only/)).toBeInTheDocument();
    expect(screen.getByText(/Last updated/)).toBeInTheDocument();
    expect(ldTypes()).toEqual(expect.arrayContaining(["Article", "BreadcrumbList", "FAQPage"]));
    expect(hrefs()).toEqual(expect.arrayContaining([MBA_PATHS.predictor, MBA_PATHS.callPredictor, MBA_PATHS.iimCutoffs, MBA_PATHS.counselling]));
  });

  it("the status table has one row per IIM and its counts match the data", () => {
    renderPage(<Cat2026AdmissionChanges />);
    const table = screen.getByRole("table", { name: `IIM admission policy status for the ${LATEST_POLICY_BATCH} batch` });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(MBA_INSTITUTES.length);
    const state = (s: string) => rows.filter((r) => r.getAttribute("data-state") === s).length;
    expect(state("latest")).toBe(INSTITUTES_ON_LATEST_BATCH.length);
    expect(state("latest-no-minimum")).toBe(LATEST_POLICY_SETS_NO_MINIMUM.length);
    expect(rows.length - state("previous")).toBe(INSTITUTES_WITH_LATEST_POLICY.length);
    expect(PUBLISHED_CHANGES.length).toBe(INSTITUTES_WITH_LATEST_POLICY.length);
    // The same count as the call predictor's formula labels.
    expect(INSTITUTES_WITH_LATEST_POLICY.length).toBe(compositeNamesByStatus("published").length);
    expect(state("previous")).toBe(COMPOSITE_POLICIES.filter((c) => c.status !== "published").length);
    // Every row links to an official document.
    for (const r of rows) expect(within(r).getByRole("link", { name: /policy$/ }).getAttribute("href")).toMatch(/^https?:\/\//);
  });

  it("reuses the call predictor's sentence on who has published", () => {
    renderPage(<Cat2026AdmissionChanges />);
    expect(screen.getAllByText(latestPolicyStatusSentence("the IIM call predictor")).length).toBeGreaterThan(0);
    for (const name of compositeNamesByStatus("published")) expect(latestPolicyStatusSentence()).toContain(name);
  });

  it("guarantees nothing and names no other website", () => {
    renderPage(<Cat2026AdmissionChanges />);
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/\bwe guarantee|guaranteed (call|admission|seat)/i);
    expect(text).not.toMatch(/careers360|shiksha|collegedunia|collegedekho|jagran|pagalguy|cracku|2iim|unacademy|byju/i);
  });
});

describe("What's New", () => {
  const today = "2026-12-22";
  const entries = catWhatsNew(today);

  it("every entry is dated and has a link; the rest follow the pinned one newest first", () => {
    for (const e of entries) {
      expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(e.href).toMatch(/^(\/|https:\/\/)/);
      if (e.source) expect(e.source.url).toMatch(/^https?:\/\//);
    }
    const rest = entries.filter((e) => !e.pinned);
    expect(rest.map((e) => e.date)).toEqual([...rest.map((e) => e.date)].sort().reverse());
    expect(entries.findIndex((e) => !e.pinned)).toBe(entries.filter((e) => e.pinned).length);
    expect(entries.map((e) => e.id)).toEqual(expect.arrayContaining(["cat-exam", "cat-response-sheet", "cat-objections", "xat-2027", "iim-policies", "no-minimum-iim-bangalore"]));
    expect(entries.find((e) => e.id === "cat-exam")!.date).toBe(CAT_2026_DATES.exam);
  });

  it("the result entry follows the catSeason switch", () => {
    // Today's switch, on this block's day: a result declared later is not out yet.
    const outOnDay = !!RESULT_DECLARED_ON && today >= RESULT_DECLARED_ON;
    expect(entries.find((e) => e.id === "cat-result")!.text).toBe(outOnDay ? catResultSentence() : catResultSentence(null));
    // Awaited: the bulletin's words, pinned, no invented date.
    const awaited = catResultEntry("2026-12-22", null);
    expect(awaited).toMatchObject({ pinned: true, dateKind: "checked", text: catResultSentence(null) });
    expect(catWhatsNew("2026-12-22", null)[0].id).toBe("cat-result");
    // Past the bulletin's week, still not flipped: neutral wording.
    expect(catResultEntry("2027-01-10", null).text).not.toMatch(/not announced/);
    // Declared: dated on the day, sorted with the rest.
    const declared = catWhatsNew("2027-01-05", "2027-01-04");
    const r = declared.find((e) => e.id === "cat-result")!;
    expect(r).toMatchObject({ date: "2027-01-04", dateKind: "event", text: catResultSentence("2027-01-04") });
    expect(r.pinned).toBeFalsy();
    expect(declared[0].id).toBe("cat-result");
  });

  it("XAT 2027 turns from upcoming to held on its date", () => {
    expect(catWhatsNew("2027-01-02").find((e) => e.id === "xat-2027")!.text).toMatch(/^XAT 2027 is on/);
    expect(catWhatsNew("2027-01-04").find((e) => e.id === "xat-2027")!.text).toMatch(/^XAT 2027 was held on/);
  });

  it.each([
    ["the CAT hub", <MbaAdmissionGuide />, MBA_PATHS.hub],
    ["the CAT exam page", <CatExamPattern />, "/mba-entrance-exams/cat"],
  ])("shows on %s and links to the changes page", (_name, el, path) => {
    renderPage(el, path);
    const box = screen.getByRole("region", { name: "What’s new for CAT 2026 admissions" });
    expect(within(box).getAllByRole("listitem").length).toBeGreaterThanOrEqual(5);
    expect(within(box).getByRole("link", { name: /What changed for CAT 2026 admissions/ })).toHaveAttribute("href", PATH);
  });
});

describe("links to the page", () => {
  it.each([
    ["MBA resources hub", <MbaResourcesHub />, MBA_PATHS.resources],
    ["IIM cut-offs", <IimCutoffs />, MBA_PATHS.iimCutoffs],
    ["IIM call predictor", <IimCallPredictor />, MBA_PATHS.callPredictor],
  ])("%s links to it", (_name, el, path) => {
    renderPage(el, path);
    expect(hrefs()).toContain(PATH);
  });
});
