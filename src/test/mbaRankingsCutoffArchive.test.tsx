import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { existsSync, mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ReactElement } from "react";
import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";
import { MBA_ARCHIVE_SNAPSHOT } from "@/data/mbaArchiveSnapshot";
import NirfManagementRanking from "@/pages/mba-public/NirfManagementRanking";
import IimCutoffsPastYears from "@/pages/mba-public/IimCutoffsPastYears";
import CollegeTabPage from "@/pages/mba-public/CollegeTabPage";
import MbaCollegeSlug from "@/pages/mba-public/MbaCollegeSlug";
import IimCutoffs from "@/pages/mba-public/IimCutoffs";
import PercentileColleges from "@/pages/mba-public/PercentileColleges";
import Cat2026AdmissionChanges from "@/pages/mba-public/Cat2026AdmissionChanges";
import IimCallPredictorCollege from "@/pages/mba-public/IimCallPredictorCollege";
import MbaCollegesHub from "@/pages/mba-public/MbaCollegesHub";
import {
  ARCHIVE_BATCHES,
  buildCutoffArchive,
  buildMbaSnapshot,
  buildNirfEdition,
  main,
  stripQuotes,
} from "../../scripts/generate-mba-snapshot.mjs";
import {
  CUTOFF_ARCHIVE,
  NIRF_LATEST,
  NIRF_PREVIOUS,
  archiveRecords,
  headlineOverall,
  parentMatchLabel,
  rankingGroup,
  rankingRows,
} from "@/lib/mbaArchive";
import { isPublished } from "@/lib/mbaPublic";
import { MBA_PATHS, collegeTabPath, iimCallPredictorPath, mbaPublishedRoutes, percentilePath } from "@/lib/mbaRoutes.mjs";
import { searchSite } from "@/lib/siteSearch";
import { STATIC_ROUTES, getPrerenderRoutes, SITEMAP_EXCLUDED_ROUTES } from "../../scripts/site-routes.mjs";
import ROUTES_JSON from "../../scripts/mba-routes.json";

vi.mock("@/components/leads/QuickLeadForm", () => ({ default: () => <div data-testid="quick-lead-form" /> }));

/**
 * NIRF Management editions (rankings/) and the IIM cut-off archive
 * (cutoff-archive/), from the snapshot generator to the pages that show them:
 * figures as in the data, missing batches shown as not found (never estimated),
 * tentative tables labelled, parent-institution ranks labelled.
 */

const RANKING = MBA_PATHS.nirfRanking;
const PAST = MBA_PATHS.iimCutoffsPastYears;

function renderAt(el: ReactElement, path: string, pattern = path) {
  return render(
    <HelmetProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={pattern} element={el} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );
}
const hrefs = () => Array.from(document.querySelectorAll("a[href]")).map((a) => a.getAttribute("href") ?? "");
const ldTypes = () =>
  Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((n) => JSON.parse(n.textContent || "null")?.["@type"]);
const archive = (slug: string) => CUTOFF_ARCHIVE.find((a) => a.slug === slug)!;
const batch = (slug: string, b: string) => archive(slug).batches.find((x) => x.batch === b)!;
const general = (slug: string, b: string) => archiveRecords(batch(slug, b), "General", false);

afterEach(() => cleanup());

// ── Generator ────────────────────────────────────────────────────────────────

const DATA_DIR = process.env.MBA_DATA_DIR ?? join(process.cwd(), "../procounsel-neet-api-cutoffs/data/mba");
const hasData = existsSync(join(DATA_DIR, "cutoff-archive")) && existsSync(join(DATA_DIR, "rankings"));

const nirfSource = (year: number) => ({
  kind: "official",
  title: `India Rankings ${year}: Management (NIRF, Ministry of Education)`,
  url: `https://www.nirfindia.org/Rankings/${year}/ManagementRanking.html`,
  archiveUrl: `https://web.archive.org/web/20260710130717/https://www.nirfindia.org/Rankings/${year}/ManagementRanking.html`,
  year,
  retrievedAt: "2026-12-22",
  quote: `India Rankings ${year}: Management`,
});
const nirfRow = (rank: number, id: number, extra: Record<string, unknown> = {}) => ({
  rank,
  nirfInstituteId: `IR-M-S-${id}`,
  name: `Institute ${id}`,
  city: "Pune",
  state: "Maharashtra",
  score: 60 - rank / 10,
  parameters: { TLR: 1, RPC: 1, GO: 1, OI: 1, PERCEPTION: 1 },
  slugs: [],
  match: null,
  matchNote: null,
  ...extra,
});
const edition = (rows: unknown[], year = 2025) => ({
  year,
  edition: `India Rankings ${year}: Management`,
  releasedOn: "2025-09-04",
  source: nirfSource(year),
  releaseSource: null,
  note: "research note",
  count: rows.length,
  rankings: rows,
});

const iimSource = (title: string) => ({
  kind: "official",
  title,
  url: `https://www.iimtest.ac.in/${encodeURIComponent(title)}.pdf`,
  archiveUrl: `https://web.archive.org/web/20220103000000/https://www.iimtest.ac.in/${encodeURIComponent(title)}.pdf`,
  year: 2021,
  retrievedAt: "2026-12-22",
  quote: `VERBATIM ${title}`,
});
const archiveFile = (over: (b: Record<string, unknown>) => Record<string, unknown> = (b) => b) => ({
  slug: "iim-test",
  name: "Indian Institute of Management Test",
  note: "research note with Internet Archive details",
  batches: ARCHIVE_BATCHES.map((b, i) =>
    over({
      batch: b,
      catYear: Number(b.slice(0, 4)) - 1,
      status: "found",
      cutoffType: "published_minimum",
      records: [
        { category: "General", pwd: false, overall: 90 + i, varc: 70, dilr: 70, qa: 70, notes: "Row printed as 'General'" },
        { category: "General", pwd: true, overall: 50, varc: null, dilr: null, qa: null },
      ],
      source: iimSource(`Policy ${b}`),
      notes: "research notes",
    }),
  ),
});

describe("generator: rankings/nirf-management-<year>.json", () => {
  it("keeps rank, score, ties and the parent label; links only published profiles; strips quotes", () => {
    const out = buildNirfEdition(
      edition([
        nirfRow(1, 1, { slugs: ["iim-test"], match: "institute" }),
        nirfRow(2, 2, { slugs: ["dms-test", "dms-test-cutoffs"], match: "parent", matchNote: "Ranked entity is IIT Test." }),
        nirfRow(2, 3),
        nirfRow(4, 4, { slugs: ["no-profile"], match: "institute" }),
      ]),
      "nirf-management-2025",
      new Set(["iim-test", "dms-test"]),
    );
    expect(out.year).toBe(2025);
    expect(out.source.archiveUrl).toContain("web.archive.org");
    expect(JSON.stringify(out)).not.toContain("quote");
    expect(out.rankings.map((r) => [r.rank, r.profileSlug, r.match])).toEqual([
      [1, "iim-test", "institute"],
      [2, "dms-test", "parent"],
      [2, null, null],
      [4, null, "institute"],
    ]);
    expect(out.rankings[1].matchNote).toBe("Ranked entity is IIT Test.");
    expect(out.rankings[0]).not.toHaveProperty("parameters");
  });

  it("rejects a parent match without a note, a broken tie, a non-NIRF source and a wrong file name", () => {
    expect(() => buildNirfEdition(edition([nirfRow(1, 1, { slugs: ["x"], match: "parent" })]))).toThrow(/matchNote/);
    expect(() => buildNirfEdition(edition([nirfRow(1, 1), nirfRow(1, 2), nirfRow(2, 3)]))).toThrow(/tie/);
    expect(() => buildNirfEdition({ ...edition([nirfRow(1, 1)]), source: { ...nirfSource(2025), url: "https://example.com/2025" } })).toThrow(
      /nirfindia/,
    );
    expect(() => buildNirfEdition(edition([nirfRow(1, 1)]), "nirf-management-2024")).toThrow(/file name/);
    expect(() =>
      buildNirfEdition({ ...edition([nirfRow(1, 1)]), source: { ...nirfSource(2025), archiveUrl: "https://web.archive.org/web/20260710130717/https://example.com/" } }),
    ).toThrow(/archived copy/);
  });
});

describe("generator: cutoff-archive/<slug>.json", () => {
  it("keeps every batch in order, writes only the keys a row sets, and strips notes and quotes", () => {
    const out = buildCutoffArchive(archiveFile(), "iim-test");
    expect(out.batches.map((b) => b.batch)).toEqual(ARCHIVE_BATCHES);
    expect(out.batches[0].records[0]).toEqual({ category: "General", overall: 90, varc: 70, dilr: 70, qa: 70 });
    expect(out.batches[0].records[1]).toEqual({ category: "General", pwd: true, overall: 50, varc: null, dilr: null, qa: null });
    const text = JSON.stringify(out);
    expect(text).not.toMatch(/quote|VERBATIM|research note|Row printed/);
    expect(out.batches[0].source?.archiveUrl).toContain("web.archive.org");
  });

  it("keeps a missing batch with no figures, and marks a table its notes or title call tentative", () => {
    const out = buildCutoffArchive(
      archiveFile((b) =>
        b.batch === "2021-23"
          ? { batch: b.batch, catYear: b.catYear, status: "missing", missingReason: "No official document found." }
          : b.batch === "2022-24"
            ? { ...b, source: iimSource("Table 1: Tentative Minimum Cut-offs") }
            : b.batch === "2023-25"
              ? { ...b, notes: "Table titled 'Tentative'." }
              : b,
      ),
      "iim-test",
    );
    expect(out.batches[0]).toMatchObject({ status: "missing", records: [], source: null, cutoffType: null, tentative: false });
    expect(out.batches[0]).not.toHaveProperty("missingReason");
    expect(out.batches.map((b) => b.tentative)).toEqual([false, true, true, false, false, false]);
  });

  it("rejects figures on a missing batch, a non-IIM source, a batch out of order and a duplicate row", () => {
    expect(() =>
      buildCutoffArchive(archiveFile((b) => (b.batch === "2021-23" ? { ...b, status: "missing", missingReason: "x", cutoffType: undefined } : b))),
    ).toThrow(/missing batch/);
    expect(() =>
      buildCutoffArchive(archiveFile((b) => ({ ...b, source: { ...iimSource("x"), url: "https://coaching.example.com/x.pdf", archiveUrl: undefined } }))),
    ).toThrow(/official IIM host/);
    const swapped = archiveFile();
    swapped.batches.reverse();
    expect(() => buildCutoffArchive(swapped)).toThrow(/in order/);
    expect(() =>
      buildCutoffArchive(
        archiveFile((b) => ({ ...b, records: [...(b.records as unknown[]), { category: "General", pwd: false, overall: 1, varc: 1, dilr: 1, qa: 1 }] })),
      ),
    ).toThrow(/duplicate/);
  });

  it("buildMbaSnapshot adds both sections (IIMs only) without re-dating the snapshot", () => {
    const base = {
      catExam: {
        id: "cat",
        name: "CAT",
        conductingBody: "IIMs",
        officialUrl: "https://iimcat.ac.in",
        versions: [
          {
            year: 2026,
            sections: [{ id: "VARC", name: "Verbal", questionCount: null, durationMinutes: 40 }],
            marking: [{ type: "MCQ", correct: 3, incorrect: -1, unanswered: 0 }],
            totalDurationMinutes: 120,
            sectionOrderLocked: true,
            source: { ...iimSource("CAT"), url: "https://iimcat.ac.in/x", retrievedAt: "2026-11-01" },
          },
        ],
      },
      programs: [
        {
          slug: "iim-test",
          data: {
            slug: "iim-test",
            name: "Indian Institute of Management Test",
            shortName: "IIM Test",
            city: "Test",
            state: "Test",
            website: "https://www.iimtest.ac.in",
            programs: [{ code: "MBA", name: "MBA" }],
            cutoffs: [
              {
                policyBatch: "2026-28",
                category: "General",
                pwd: false,
                gender: null,
                overall: 90,
                varc: null,
                dilr: null,
                qa: null,
                source: { ...iimSource("Policy"), retrievedAt: "2026-11-01" },
              },
            ],
          },
        },
      ],
      asOf: "2026-12-22",
    };
    const snap = buildMbaSnapshot({
      ...base,
      nirfEditions: [
        { slug: "nirf-management-2024", data: edition([nirfRow(1, 1)], 2024) },
        { slug: "nirf-management-2025", data: edition([nirfRow(1, 1, { slugs: ["iim-test"], match: "institute" })]) },
      ],
      cutoffArchives: [
        { slug: "iim-test", data: archiveFile() },
        { slug: "iim-unknown", data: { ...archiveFile(), slug: "iim-unknown" } },
      ],
    });
    expect(snap.nirfRankings.map((e) => e.year)).toEqual([2025, 2024]);
    expect(snap.nirfRankings[0].rankings[0].profileSlug).toBe("iim-test");
    expect(snap.cutoffArchive.map((a) => a.slug)).toEqual(["iim-test"]);
    expect(snap.retrievedAt).toBe("2026-11-01");
    expect(snap.archiveIndex).toEqual({
      nirfYears: [2025, 2024],
      nirfRows: 1,
      batches: ARCHIVE_BATCHES,
      iims: [{ slug: "iim-test", missing: [], applied: false }],
    });
    const without = buildMbaSnapshot(base);
    expect(without.nirfRankings).toEqual([]);
    expect(without.cutoffArchive).toEqual([]);
    expect(without.archiveIndex.iims).toEqual([]);
  });

  it("main() writes the archive to its own module next to the snapshot, never into it", async () => {
    const out = mkdtempSync(join(tmpdir(), "mba-archive-"));
    const res = await main({
      dataDir: DATA_DIR,
      tsPath: join(out, "mbaSnapshot.ts"),
      routesPath: join(out, "routes.json"),
      capPath: join(out, "cap.ts"),
    });
    if (!hasData) return expect(res.written).toBe(false);
    const snapText = readFileSync(join(out, "mbaSnapshot.ts"), "utf8");
    const archiveText = readFileSync(join(out, "mbaArchiveSnapshot.ts"), "utf8");
    expect(snapText).toContain('"archiveIndex"');
    expect(snapText).not.toMatch(/"nirfRankings"|"cutoffArchive"/);
    expect(archiveText).toContain("export const MBA_ARCHIVE_SNAPSHOT: MbaArchiveSnapshot");
    expect(archiveText).toMatch(/"nirfRankings"[\s\S]*"cutoffArchive"/);
  });
});

// ── The committed snapshot against the data ──────────────────────────────────

describe("committed snapshot", () => {
  it("has both NIRF editions (100 rows each) and 21 IIM archives of six batches", () => {
    expect(NIRF_LATEST?.year).toBe(2025);
    expect(NIRF_PREVIOUS?.year).toBe(2024);
    expect(NIRF_LATEST?.rankings).toHaveLength(100);
    expect(NIRF_PREVIOUS?.rankings).toHaveLength(100);
    expect(CUTOFF_ARCHIVE).toHaveLength(21);
    for (const a of CUTOFF_ARCHIVE) expect(a.batches.map((b) => b.batch)).toEqual(ARCHIVE_BATCHES);
  });

  it("figures as in the official documents (spot checks)", () => {
    const rows = rankingRows();
    expect(rows.slice(0, 5).map((r) => [r.rank, r.name, r.score, r.previousRank])).toEqual([
      [1, "Indian Institute of Management Ahmedabad", 83.29, 1],
      [2, "Indian Institute of Management Bangalore", 81.56, 2],
      [3, "Indian Institute of Management Kozhikode", 79.85, 3],
      [4, "Indian Institute of Technology Delhi", 78.94, 4],
      [5, "Indian Institute of Management Lucknow", 77.97, 7],
    ]);
    expect(rows.find((r) => r.rank === 12)).toMatchObject({ name: "Indian Institute of Technology Kharagpur", previousRank: 19, change: 7 });
    expect(rows.filter((r) => rankingGroup(r.name) === "IIM")).toHaveLength(21);
    expect(general("iim-kashipur", "2022-24")).toEqual([{ overall: 93, varc: 70, dilr: 70, qa: 70, gender: null, minWorkExMonths: null }]);
    expect(headlineOverall(batch("iim-rohtak", "2025-27"))).toBe(97);
    expect(headlineOverall(batch("iim-ranchi", "2026-28"))).toBe(95.25);
    expect(headlineOverall(batch("iim-jammu", "2023-25"))).toBe(90); // men's row where minimums differ by gender
    expect(headlineOverall(batch("iim-shillong", "2024-26"))).toBeNull(); // sectional minimums only
    expect(batch("iim-ranchi", "2026-28").source?.url).toBe("https://iimranchi.ac.in/media/2026/04/Admission-Criteria-2026.pdf");
  });

  it("missing batches are exactly the five the data records, with no figures and no source", () => {
    const missing = CUTOFF_ARCHIVE.flatMap((a) => a.batches.filter((b) => b.status === "missing").map((b) => `${a.slug} ${b.batch}`));
    expect(missing).toEqual(["iim-kozhikode 2021-23", "iim-mumbai 2021-23", "iim-mumbai 2022-24", "iim-mumbai 2023-25", "iim-sambalpur 2022-24"]);
    for (const a of CUTOFF_ARCHIVE) for (const b of a.batches.filter((x) => x.status === "missing")) expect([b.records, b.source]).toEqual([[], null]);
  });

  it("tentative tables are Kashipur 2022-24 and Raipur 2023-25, 2024-26; IIM Bangalore alone is applied cut-offs", () => {
    const tentative = CUTOFF_ARCHIVE.flatMap((a) => a.batches.filter((b) => b.tentative).map((b) => `${a.slug} ${b.batch}`));
    expect(tentative).toEqual(["iim-kashipur 2022-24", "iim-raipur 2023-25", "iim-raipur 2024-26"]);
    const applied = CUTOFF_ARCHIVE.filter((a) => a.batches.some((b) => b.cutoffType === "applied_cutoff")).map((a) => a.slug);
    expect(applied).toEqual(["iim-bangalore"]);
    expect(archive("iim-bangalore").batches.every((b) => b.cutoffType === "applied_cutoff")).toBe(true);
  });

  it("every found batch links an official IIM document; no notes or quotes ship", () => {
    for (const a of CUTOFF_ARCHIVE) {
      for (const b of a.batches.filter((x) => x.status === "found")) {
        expect(b.source?.url, `${a.slug} ${b.batch}`).toMatch(/^https?:\/\/([a-z0-9-]+\.)*(iim[a-z]*|nitie)\.(ac|edu)\.in\//);
        expect(b.records.length).toBeGreaterThan(0);
      }
    }
    const text = JSON.stringify(MBA_ARCHIVE_SNAPSHOT);
    expect(text).not.toMatch(/"quote"|"notes"|"missingReason"|"note"/);
  });

  it.skipIf(!hasData)("equals the data repo's files, figure for figure", () => {
    for (const file of readdirSync(join(DATA_DIR, "cutoff-archive")).filter((f) => f.endsWith(".json"))) {
      const raw = JSON.parse(readFileSync(join(DATA_DIR, "cutoff-archive", file), "utf8"));
      expect(archive(raw.slug), raw.slug).toEqual(buildCutoffArchive(raw, raw.slug));
      for (const b of raw.batches) {
        const mine = batch(raw.slug, b.batch);
        expect(mine.status).toBe(b.status);
        expect(mine.records.map((r) => [r.category, r.overall, r.varc, r.dilr, r.qa])).toEqual(
          (b.records ?? []).map((r: { category: string; overall: number | null; varc: number | null; dilr: number | null; qa: number | null }) => [
            r.category,
            r.overall,
            r.varc ?? null,
            r.dilr ?? null,
            r.qa ?? null,
          ]),
        );
      }
    }
    for (const year of [2025, 2024]) {
      const raw = stripQuotes(JSON.parse(readFileSync(join(DATA_DIR, "rankings", `nirf-management-${year}.json`), "utf8")));
      const mine = MBA_ARCHIVE_SNAPSHOT.nirfRankings.find((e) => e.year === year)!;
      expect(mine.rankings.map((r) => [r.rank, r.nirfInstituteId, r.name, r.city, r.state, r.score, r.match])).toEqual(
        raw.rankings.map((r: Record<string, unknown>) => [r.rank, r.nirfInstituteId, r.name, r.city, r.state, r.score, r.match]),
      );
    }
  });
});

// ── Routes ───────────────────────────────────────────────────────────────────

describe("routes", () => {
  it.each([[RANKING], [PAST]])("%s is published, in the route list, prerendered, in the sitemap and llms.txt", (path) => {
    expect(mbaPublishedRoutes(MBA_SNAPSHOT)).toContain(path);
    expect(ROUTES_JSON).toContain(path);
    expect(isPublished(path)).toBe(true);
    expect(STATIC_ROUTES).toContain(path);
    expect(getPrerenderRoutes()).toContain(path);
    expect(SITEMAP_EXCLUDED_ROUTES.has(path)).toBe(false);
    expect(readFileSync("public/sitemap.xml", "utf8")).toContain(`<loc>https://procounsel.co.in${path}/</loc>`);
    expect(readFileSync("public/llms.txt", "utf8")).toContain(`https://procounsel.co.in${path}/`);
    expect(readFileSync("src/routes/AppRoutes.tsx", "utf8")).toContain(`path='${path}'`);
  });

  it("the bundled snapshot carries only the archive index; the data is its own module, kept out of the shared pages", () => {
    const text = readFileSync("src/data/mbaSnapshot.ts", "utf8");
    expect(text).not.toMatch(/"nirfRankings"|"cutoffArchive"/);
    expect(MBA_SNAPSHOT.archiveIndex.iims.map((i) => i.slug)).toEqual(CUTOFF_ARCHIVE.map((a) => a.slug));
    expect(MBA_SNAPSHOT.archiveIndex.nirfRows).toBe(100);
    // Only the two archive pages, the lazily loaded tab section and the heavy lib may reach the data.
    const heavy = /from "@\/lib\/mbaArchive"|from "@\/data\/mbaArchiveSnapshot"|from "@\/components\/mba-public\/CutoffArchive"/;
    for (const f of [
      "src/pages/mba-public/CollegeTabPage.tsx",
      "src/pages/mba-public/CollegeProfile.tsx",
      "src/pages/mba-public/MbaCollegesHub.tsx",
      "src/pages/mba-public/IimCutoffs.tsx",
      "src/pages/mba-public/PercentileColleges.tsx",
      "src/pages/mba-public/Cat2026AdmissionChanges.tsx",
      "src/pages/mba-public/IimCallPredictorCollege.tsx",
      "src/lib/mbaPublic.ts",
    ]) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(heavy);
    }
    expect(readFileSync("src/pages/mba-public/CollegeTabPage.tsx", "utf8")).toMatch(/lazy\(\(\) => import\("@\/components\/mba-public\/CutoffArchive"\)/);
  });

  it("is gated on the data", () => {
    const without = { ...MBA_SNAPSHOT, archiveIndex: { ...MBA_SNAPSHOT.archiveIndex, nirfRows: 0, iims: [] } };
    expect(mbaPublishedRoutes(without)).not.toContain(RANKING);
    expect(mbaPublishedRoutes(without)).not.toContain(PAST);
  });

  it("site search finds both", () => {
    const urls = (q: string) => searchSite(q).flatMap((g) => g.hits.map((h) => h.url));
    expect(urls("nirf management ranking")).toContain(RANKING);
    expect(urls("iim cutoff previous year")).toContain(PAST);
  });
});

// ── Pages ────────────────────────────────────────────────────────────────────

const NO_OTHER_SITE = /careers360|shiksha|collegedunia|collegedekho|jagran|pagalguy|cracku|2iim|unacademy|byju|internet archive|wayback/i;
const NO_GUARANTEE = /\bwe guarantee|guaranteed (call|admission|seat)/i;

describe("NIRF ranking page", () => {
  it("lists the top 100 with scores, 2024 ranks and changes, cites NIRF and its archived copy", () => {
    renderAt(<NirfManagementRanking />, RANKING);
    const table = screen.getByRole("table", { name: /NIRF 2025 Management ranking, top 100, with 2024 ranks/ });
    const rows = within(table).getAllByRole("row").filter((r) => r.querySelector("td"));
    expect(rows).toHaveLength(100);
    expect(rows[4].textContent).toContain("Indian Institute of Management Lucknow");
    expect(rows[4].textContent).toMatch(/77\.97/);
    expect(rows[4].textContent).toMatch(/up 2/);
    expect(rows[6].textContent).toMatch(/down 2/); // IIM Calcutta, 5 → 7
    expect(within(rows[0]).getByRole("link", { name: "Indian Institute of Management Ahmedabad" })).toHaveAttribute("href", "/mba-colleges/iim-ahmedabad");
    expect(hrefs()).toContain(NIRF_LATEST!.source.url);
    expect(hrefs()).toContain(NIRF_LATEST!.source.archiveUrl);
    expect(hrefs()).toContain(NIRF_PREVIOUS!.source.url);
  });

  it("labels rows where NIRF ranks the parent institution", () => {
    renderAt(<NirfManagementRanking />, RANKING);
    expect(screen.getByText("Rank is for Indian Institute of Technology Delhi as a whole.")).toBeInTheDocument();
    const parents = NIRF_LATEST!.rankings.filter((r) => r.match === "parent");
    expect(parents.length).toBe(12);
    for (const r of parents) expect(screen.getByText(`${parentMatchLabel(r)}.`)).toBeInTheDocument();
  });

  it("says the next edition is not published as of the check date", () => {
    renderAt(<NirfManagementRanking />, RANKING);
    expect(screen.getByRole("heading", { name: "Is the NIRF 2026 management ranking out?" })).toBeInTheDocument();
    expect(screen.getByText(/NIRF had not published India Rankings 2026: Management/)).toHaveTextContent("22 Dec 2026");
  });

  it("filters to IIMs and to a state", () => {
    renderAt(<NirfManagementRanking />, RANKING);
    const table = () => screen.getByRole("table");
    const bodyRows = () => within(table()).getAllByRole("row").filter((r) => r.querySelector("td"));
    fireEvent.click(screen.getByRole("button", { name: "IIMs" }));
    expect(bodyRows()).toHaveLength(21);
    for (const r of bodyRows()) expect(r.textContent).toMatch(/Indian Institute of Management/);
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    fireEvent.change(screen.getByRole("combobox", { name: /State/ }), { target: { value: "Maharashtra" } });
    expect(bodyRows()).toHaveLength(NIRF_LATEST!.rankings.filter((r) => r.state === "Maharashtra").length);
  });

  it("has ItemList, breadcrumb and FAQ schema; guarantees nothing; names no other website", () => {
    renderAt(<NirfManagementRanking />, RANKING);
    expect(ldTypes()).toEqual(expect.arrayContaining(["ItemList", "BreadcrumbList", "FAQPage"]));
    const list = Array.from(document.querySelectorAll('script[type="application/ld+json"]'))
      .map((n) => JSON.parse(n.textContent || "null"))
      .find((n) => n?.["@type"] === "ItemList");
    expect(list.numberOfItems).toBe(100);
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(NO_GUARANTEE);
    expect(text).not.toMatch(NO_OTHER_SITE);
  });
});

describe("IIM cut-offs past years hub", () => {
  it("one row per IIM, General figures per batch, each linked to its document", () => {
    renderAt(<IimCutoffsPastYears />, PAST);
    const table = screen.getByRole("table", { name: /IIM General CAT percentiles by batch, 2021-23 to 2026-28/ });
    const rows = within(table).getAllByRole("row").filter((r) => r.querySelector("td"));
    expect(rows).toHaveLength(21);
    const rohtak = rows.find((r) => r.textContent?.startsWith("IIM Rohtak"))!;
    expect(rohtak.textContent).toMatch(/97/);
    const links = hrefs();
    for (const a of CUTOFF_ARCHIVE) for (const b of a.batches) if (b.source) expect(links).toContain(b.source.url);
  });

  it("shows the five missing batches as not found, the three tentative tables and IIM Bangalore as applied cut-offs", () => {
    renderAt(<IimCutoffsPastYears />, PAST);
    const table = screen.getByRole("table");
    expect(within(table).getAllByText("Not found in official documents")).toHaveLength(5);
    expect(within(table).getAllByText("Tentative")).toHaveLength(3);
    const iimb = within(table).getAllByRole("row").find((r) => r.textContent?.startsWith("IIM Bangalore"))!;
    expect(iimb.textContent).toContain("Applied cut-offs");
    expect(within(table).getAllByText("Applied cut-offs")).toHaveLength(1);
    expect(hrefs()).toContain("/mba-colleges/iim-mumbai/cutoff#past-years");
  });

  it("has breadcrumb and FAQ schema; guarantees nothing; names no other website", () => {
    renderAt(<IimCutoffsPastYears />, PAST);
    expect(ldTypes()).toEqual(expect.arrayContaining(["BreadcrumbList", "FAQPage"]));
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(NO_GUARANTEE);
    expect(text).not.toMatch(NO_OTHER_SITE);
    expect(text).toMatch(/never estimates a missing year/);
  });
});

describe("an IIM's cut-off tab: past years", () => {
  const tab = (slug: string) => renderAt(<CollegeTabPage />, collegeTabPath(slug, "cutoff"), "/mba-colleges/:slug/:tab");

  const loaded = async () => {
    const section = document.getElementById("past-years")!;
    expect(section).not.toBeNull();
    await within(section).findByRole("heading", { name: /General category trend/ }, { timeout: 20_000 });
    return section;
  };

  it("IIM Mumbai: three batches not found, three with figures and sources", async () => {
    tab("iim-mumbai");
    const section = await loaded();
    expect(section).not.toBeNull();
    expect(within(section).getByRole("heading", { level: 2 })).toHaveTextContent("IIM Mumbai cut-offs in past years: 2021-23 to 2026-28");
    const trend = within(section).getByRole("table", { name: /IIM Mumbai General \(non-PwD\)/ });
    expect(within(trend).getAllByText("Not found in official documents")).toHaveLength(3);
    for (const b of archive("iim-mumbai").batches.filter((x) => x.source)) expect(hrefs()).toContain(b.source!.url);
  });

  it("IIM Kashipur: the 2022-24 table is labelled tentative; every category shown", async () => {
    tab("iim-kashipur");
    const section = await loaded();
    expect(within(section).getAllByText("Tentative").length).toBeGreaterThan(0);
    expect(within(section).getByText("The official document marks this table as tentative.")).toBeInTheDocument();
    const t = within(section).getByRole("table", { name: /IIM Kashipur CAT percentiles, 2022-24 batch, by category/ });
    expect(within(t).getAllByRole("row").filter((r) => r.querySelector("td"))).toHaveLength(5);
    expect(t.textContent).toMatch(/SC.*54/);
  });

  it("IIM Bangalore: says these are the cut-offs it applied, not published minimums", async () => {
    tab("iim-bangalore");
    const section = await loaded();
    expect(section.textContent).toMatch(/cut-offs IIM Bangalore says it applied/);
    expect(within(section).getAllByText("Applied cut-offs").length).toBeGreaterThan(0);
    expect(section.textContent).not.toMatch(/Published minimums/);
  });

  it("IIM Lucknow: one table per programme in a batch", async () => {
    tab("iim-lucknow");
    const section = await loaded();
    expect(within(section).getAllByRole("table", { name: /IIM Lucknow .*2026-28 batch, by category/ })).toHaveLength(3);
  });

  it("a non-IIM cut-off tab has no past-years section", () => {
    const other = MBA_SNAPSHOT.colleges.find((c) => isPublished(collegeTabPath(c.slug, "cutoff")))!;
    tab(other.slug);
    expect(document.getElementById("past-years")).toBeNull();
  });
});

describe("links to the new pages", () => {
  it("IIM profile → its past years and the NIRF ranking page", () => {
    renderAt(<MbaCollegeSlug />, "/mba-colleges/iim-ahmedabad", "/mba-colleges/:slug");
    expect(hrefs()).toEqual(expect.arrayContaining(["/mba-colleges/iim-ahmedabad/cutoff#past-years", PAST, RANKING]));
  });

  it("IIM cut-offs, a percentile band, CAT 2026 admission changes and a per-IIM call predictor → past years", () => {
    for (const [el, path, pattern] of [
      [<IimCutoffs key="a" />, MBA_PATHS.iimCutoffs, MBA_PATHS.iimCutoffs],
      [<PercentileColleges key="b" p={90} />, percentilePath(90), "/mba-colleges/:slug"],
      [<Cat2026AdmissionChanges key="c" />, MBA_PATHS.admissionChanges, MBA_PATHS.admissionChanges],
      [<IimCallPredictorCollege key="d" />, iimCallPredictorPath("iim-indore"), "/iim-call-predictor/:slug"],
    ] as const) {
      renderAt(el, path, pattern);
      expect(hrefs(), path).toContain(PAST);
      cleanup();
    }
    renderAt(<IimCallPredictorCollege />, iimCallPredictorPath("iim-indore"), "/iim-call-predictor/:slug");
    expect(hrefs()).toContain("/mba-colleges/iim-indore/cutoff#past-years");
  });

  it("the MBA colleges hub shows the NIRF top 10 and links the full ranking", () => {
    renderAt(<MbaCollegesHub />, MBA_PATHS.colleges);
    const table = screen.getByRole("table", { name: /NIRF 2025 Management ranking, top 10/ });
    expect(within(table).getAllByRole("row").filter((r) => r.querySelector("td"))).toHaveLength(10);
    expect(hrefs()).toContain(RANKING);
  });
});
