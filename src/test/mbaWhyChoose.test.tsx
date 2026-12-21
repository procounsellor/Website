import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { OfficialSource, ProgramDetail } from "@/api/mba";
import type { MbaCollege, NirfRanking, SpecialisationListing } from "@/data/mbaSnapshotTypes";
import { WhyChooseSection } from "@/components/mba-public/CollegeSections";
import MbaCollegeSlug from "@/pages/mba-public/MbaCollegeSlug";
import { ALL_COLLEGES } from "@/lib/mbaPublic";
import { salaryKind, whyChooseBullets, whyChooseSection, type WhyChooseContext } from "@/lib/mbaWhyChoose";

const src = (title: string, year: number | null = 2026): OfficialSource => ({
  kind: "official",
  title,
  url: `https://example.ac.in/${title.toLowerCase().replace(/\W+/g, "-")}`,
  year,
  retrievedAt: "2026-12-20",
});

const program = (over: Partial<ProgramDetail> = {}): ProgramDetail => ({
  code: "PGDM",
  name: "Post Graduate Diploma in Management (PGDM)",
  durationYears: 2,
  feeTotal: 1500000,
  intake: 240,
  medianSalary: 1200000,
  medianSalaryYear: 2026,
  feeNote: null,
  feeSource: src("Fee notice", 2026),
  intakeNote: null,
  intakeSource: src("Admission brochure"),
  salaryNote: "Median CTC, final placement report 2024-26.",
  salarySource: src("Final placement report"),
  ...over,
});

const college = (over: Partial<MbaCollege> = {}): MbaCollege => ({
  slug: "test-school",
  name: "Test School of Management",
  shortName: "TSM",
  city: "Pune",
  state: "Maharashtra",
  website: "https://example.ac.in",
  programs: [program()],
  hasCutoffs: false,
  dataFreshness: { retrievedAt: "2026-12-20", cutoffPolicyBatches: [], note: "" },
  cutoffs: [],
  cutoffNotes: null,
  sources: [],
  group: "Other",
  ownership: null,
  acceptedExams: ["cat", "xat", "unknown-exam"],
  acceptedExamsSource: src("Admission policy"),
  specialisations: ["Finance", "Marketing"],
  facts: [],
  establishedYear: null,
  selectionProcess: [],
  selectionSource: null,
  nirfInstituteId: null,
  keyDates: null,
  ...over,
});

const nirfRanking: NirfRanking = {
  year: 2025,
  edition: "India Rankings 2025: Management",
  releasedOn: null,
  source: src("India Rankings 2025: Management (NIRF)", 2025),
  releaseSource: null,
  rankings: [{ rank: 42, name: "Test School of Management", city: "Pune", state: "Maharashtra", score: 50, slug: "test-school", nirfInstituteId: null }],
};

const listing = (over: Partial<SpecialisationListing> = {}): SpecialisationListing => ({
  spec: "information-technology",
  slug: "test-school",
  profileSlug: "test-school",
  institute: "TSM",
  programme: "PGDM - Full Time",
  basis: "named specialisation",
  evidence: null,
  source: src("PGDM programme page"),
  ...over,
});

const ctx = (over: Partial<WhyChooseContext> = {}): WhyChooseContext => ({
  nirf: nirfRanking,
  nirfRow: (c) => nirfRanking.rankings.find((r) => r.slug === c.slug) ?? null,
  listings: [listing(), listing({ spec: "entrepreneurship" })],
  ...over,
});

const NO_CONTEXT: WhyChooseContext = { nirf: null, nirfRow: () => null, listings: [] };

describe("whyChooseBullets (fixtures)", () => {
  it("builds one sourced bullet per field when every field and source is present", () => {
    const bullets = whyChooseBullets(college(), ctx());
    expect(bullets.map((b) => b.id)).toEqual(["nirf", "salary", "fee", "intake", "exams", "specialisations"]);
    for (const b of bullets) {
      expect(b.source.kind).toBe("official");
      expect(b.source.url).toMatch(/^https:\/\//);
      expect(b.text.length).toBeGreaterThan(10);
    }
    const byId = Object.fromEntries(bullets.map((b) => [b.id, b]));
    expect(byId.nirf.text).toBe("Ranked 42 in the NIRF 2025 Management ranking.");
    expect(byId.nirf.source).toBe(nirfRanking.source);
    expect(byId.salary.text).toBe("Reported median salary for the 2026 graduating class: ₹12,00,000 a year.");
    expect(byId.fee.text).toBe("Total fee for the PGDM: ₹15,00,000 for the whole programme (per a 2026 official document).");
    expect(byId.intake.text).toBe("Intake of 240 seats in the PGDM.");
    // Ids map to MBA_EXAMS names; an id it does not know is left out rather than guessed.
    expect(byId.exams.text).toBe("Accepts CAT or XAT scores for admission.");
    expect(byId.specialisations.text).toBe(
      "Lists IT and Systems Management and Entrepreneurship as specialisations in its PGDM - Full Time.",
    );
    expect(byId.specialisations.source.title).toBe("PGDM programme page");
  });

  it("skips a field whose source (or value) is missing", () => {
    const inst = college({
      programs: [program({ feeSource: null, intakeSource: null, salarySource: null })],
      acceptedExamsSource: null,
    });
    expect(whyChooseBullets(inst, ctx()).map((b) => b.id)).toEqual(["nirf", "specialisations"]);
    const noValues = college({ programs: [program({ feeTotal: null, intake: null, medianSalary: null })], acceptedExams: [] });
    expect(whyChooseBullets(noValues, NO_CONTEXT)).toEqual([]);
    // A salary without its year, and a NIRF row without the ranking's year, are skipped too.
    const noYear = college({ programs: [program({ medianSalaryYear: null })] });
    expect(whyChooseBullets(noYear, ctx({ nirf: { ...nirfRanking, year: null } })).map((b) => b.id)).not.toContain("salary");
    expect(whyChooseBullets(noYear, ctx({ nirf: { ...nirfRanking, year: null } })).map((b) => b.id)).not.toContain("nirf");
  });

  it("never calls an average a median", () => {
    const avg = college({ programs: [program({ salaryNote: "Average CTC 9.18 LPA for the 2024-26 batch." })] });
    const text = whyChooseBullets(avg, NO_CONTEXT).find((b) => b.id === "salary")!.text;
    expect(text).toContain("average salary");
    expect(text).not.toMatch(/median/i);
    expect(salaryKind({ salaryNote: "Mean CTC of the batch" })).toBe("average");
    // A note that names the median alongside the average describes a median.
    expect(salaryKind({ salaryNote: "median 12.54 LPA, average 13.69 LPA" })).toBe("median");
  });

  it("names a combined NIRF intake as combined, never as one programme's seats", () => {
    const inst = college({
      programs: [program({ intakeNote: "NIRF sanctioned intake for all 2-year PG programmes combined." })],
    });
    const text = whyChooseBullets(inst, NO_CONTEXT).find((b) => b.id === "intake")!.text;
    expect(text).toBe("Intake of 240 seats across all its two-year PG programmes combined.");
  });

  it("uses the flagship (first) programme only", () => {
    const inst = college({ programs: [program({ feeTotal: null }), program({ code: "PGDM-B", feeTotal: 999 })] });
    expect(whyChooseBullets(inst, NO_CONTEXT).map((b) => b.id)).not.toContain("fee");
  });

  it("keeps one document per specialisation bullet", () => {
    const other = listing({ spec: "international-business", basis: "dedicated programme", programme: "PGDM-IB", source: src("PGDM-IB page") });
    const b = whyChooseBullets(college(), ctx({ listings: [listing(), other] })).find((x) => x.id === "specialisations")!;
    // Two groups of one: the first wins; the other document's specialisation is not attributed to it.
    expect(b.text).not.toContain("International Business");
    expect(b.source.title).toBe("PGDM programme page");
    const dedicated = whyChooseBullets(college(), ctx({ listings: [other] })).find((x) => x.id === "specialisations")!;
    expect(dedicated.text).toBe("Runs a separate programme in International Business: PGDM-IB.");
  });

  it("states facts without superlatives or guarantees", () => {
    const text = whyChooseBullets(college(), ctx()).map((b) => b.text).join(" ");
    expect(text).not.toMatch(/\b(best|top|leading|premier|guarantee|assured|excellent|renowned|finest)\b/i);
  });
});

describe("WhyChooseSection", () => {
  it("renders nothing with fewer than two bullets", () => {
    const one = whyChooseBullets(college({ programs: [], acceptedExams: [] }), ctx({ listings: [] }));
    expect(one).toHaveLength(1);
    expect(whyChooseSection(college({ programs: [], acceptedExams: [] }), ctx({ listings: [] }))).toEqual([]);
    const { container } = render(<WhyChooseSection shortName="TSM" bullets={one} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders each bullet with its own source link", () => {
    const bullets = whyChooseBullets(college(), ctx());
    render(<WhyChooseSection shortName="TSM" bullets={bullets} />);
    const section = screen.getByRole("heading", { name: "Why should you choose TSM?" }).closest("section")!;
    const items = within(section).getAllByRole("listitem");
    expect(items).toHaveLength(bullets.length);
    items.forEach((li, i) => {
      expect(li).toHaveTextContent(bullets[i].text);
      expect(within(li).getByRole("link")).toHaveAttribute("href", bullets[i].source.url);
    });
  });
});

describe("snapshot colleges", () => {
  it("every bullet on every profile carries an official source with a URL", () => {
    for (const c of ALL_COLLEGES) {
      for (const b of whyChooseBullets(c)) {
        expect(b.source.kind, `${c.slug} ${b.id}`).toBe("official");
        expect(b.source.url, `${c.slug} ${b.id}`).toMatch(/^https?:\/\//);
      }
    }
  });

  it("renders the section on a real profile page", () => {
    const inst = ALL_COLLEGES.find((c) => c.slug === "iim-ahmedabad")!;
    const bullets = whyChooseSection(inst);
    expect(bullets.length).toBeGreaterThanOrEqual(2);
    render(
      <HelmetProvider>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter initialEntries={[`/mba-colleges/${inst.slug}`]}>
            <Routes>
              <Route path="/mba-colleges/:slug" element={<MbaCollegeSlug />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </HelmetProvider>,
    );
    const heading = screen.getByRole("heading", { name: `Why should you choose ${inst.shortName}?` });
    const section = heading.closest("section")!;
    expect(section).toHaveAttribute("id", "why-choose");
    const items = within(section).getAllByRole("listitem");
    expect(items).toHaveLength(bullets.length);
    expect(within(section).getByText(/NIRF \d{4} Management ranking/)).toBeInTheDocument();
    for (const li of items) expect(within(li).getByRole("link")).toHaveAttribute("href", expect.stringMatching(/^https?:\/\//));
  });
});
