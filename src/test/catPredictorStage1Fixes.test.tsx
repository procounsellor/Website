import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { mbaApi, type Cutoff, type EligibilityResponse, type EligibilityResult } from "@/api/mba";
import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";
import type { MbaCollege } from "@/data/mbaSnapshotTypes";
import CatEligibilityTool from "@/pages/mba-public/CatEligibilityTool";
import { bandCount, bandFigure, bandInstitutes } from "@/lib/mbaRoutes.mjs";
import {
  LATEST_POLICY_BATCH,
  PREVIOUS_POLICY_BATCH,
  bandStatus,
  catYearForBatch,
  percentileRows,
  previousBatch,
} from "@/lib/mbaPublic";
import { STATUS_LABEL, checkMinimum, pickByWorkEx, type Profile } from "@/lib/iimCallPredictor";
import {
  EMPTY_DRAFT,
  MAX_WORK_EX_MONTHS,
  draftFromInput,
  instituteEligibility,
  loadLastEligibilityInput,
  resultsBySlug,
  validateDraft,
} from "@/lib/mbaEligibilityInput";

/**
 * Stage 1 fixes to the CAT predictors:
 *  1. the band figure ignores a work-ex-only row (IIM Sambalpur: 90, not 85);
 *  2. the CAT college predictor asks for work experience and sends it;
 *  3. a college card shows the flagship programme's status, never the best one;
 *  4. a group of work-ex-only minimums gives no record to a student who lacks the months;
 *  5. batch labels come from the data, not literals.
 */

vi.mock("@/components/leads/QuickLeadForm", () => ({
  default: ({ heading }: { heading?: string }) => <div data-testid="quick-lead-form">{heading}</div>,
}));

const sambalpur = MBA_SNAPSHOT.institutes.find((i) => i.slug === "iim-sambalpur")!;

const BASE: Profile = {
  overall: 99,
  varc: 98,
  dilr: 98,
  qa: 98,
  category: "General",
  pwd: false,
  gender: "Male",
  class10: 92,
  class12: 85,
  graduation: 75,
  discipline: "engineering",
  workexMonths: 0,
};

const row = (over: Partial<Cutoff>): Cutoff =>
  ({
    policyBatch: "2026-28",
    stage: "shortlisting",
    programCode: "MBA",
    category: "General",
    pwd: false,
    gender: null,
    overall: 90,
    varc: null,
    dilr: null,
    qa: null,
    notes: null,
    source: sambalpur.cutoffs[0].source,
    ...over,
  }) as Cutoff;

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
});

// ── 1. Band figure ──────────────────────────────────────────────────────────

describe("bandFigure ignores a row that applies only with work experience", () => {
  it("IIM Sambalpur's General figure is 90 (men without work-ex), not 85", () => {
    // The data still has the 85-with-12-months row and the 85 female row.
    const general = sambalpur.cutoffs.filter((c) => c.category === "General" && !c.pwd);
    expect(general.some((c) => c.minWorkExMonths === 12 && c.overall === 85)).toBe(true);
    expect(general.some((c) => c.gender === "Female" && c.overall === 85)).toBe(true);
    expect(bandFigure(sambalpur.cutoffs)).toBe(90);
    expect(bandInstitutes(MBA_SNAPSHOT).find((x) => x.slug === "iim-sambalpur")?.overall).toBe(90);
  });

  it("keeps the lowest unconditional figure; falls back to the work-ex rows only when nothing else is published", () => {
    expect(bandFigure([row({ gender: "Male", overall: 90 }), row({ gender: "Male", minWorkExMonths: 12, overall: 85 })])).toBe(90);
    expect(bandFigure([row({ overall: 88 }), row({ minWorkExMonths: 24, overall: 80 })])).toBe(88);
    // A lower figure for women never sets the band either.
    expect(bandFigure([row({ gender: "Male", overall: 90 }), row({ gender: "Female", overall: 85 })])).toBe(90);
    // PwD rows are not the General figure.
    expect(bandFigure([row({ overall: 90 }), row({ pwd: true, overall: 40 })])).toBe(90);
    // Only conditional rows: the figure is still published, so use it rather than drop the institute.
    expect(bandFigure([row({ minWorkExMonths: 12, overall: 85 })])).toBe(85);
    expect(bandFigure([])).toBeNull();
  });

  it("the percentile pages place Sambalpur at 90: exactly 90 clears it, 89.99 does not", () => {
    const r = percentileRows("General").find((x) => x.slug === "iim-sambalpur")!;
    expect(r.figure).toBe(90);
    expect(bandStatus(r, 90)).toBe("meets");
    expect(bandStatus(r, 90.0)).toBe("meets");
    expect(bandStatus(r, 89.99)).toBe("below");
    expect(bandStatus(r, 85)).toBe("below");
    // The row still lists the lower figures (with who they apply to) for the table to show.
    expect(r.records.map((x) => x.overall).sort()).toEqual([85, 85, 90]);
  });

  it("the 85 percentile band no longer counts Sambalpur; the 90 band does", () => {
    const at = (p: number) => bandInstitutes(MBA_SNAPSHOT).filter((x) => x.overall <= p).map((x) => x.slug);
    expect(at(85)).not.toContain("iim-sambalpur");
    expect(at(90)).toContain("iim-sambalpur");
    expect(bandCount(MBA_SNAPSHOT, 90)).toBeGreaterThanOrEqual(bandCount(MBA_SNAPSHOT, 85) + 1);
  });
});

// ── 4. pickByWorkEx / checkMinimum ──────────────────────────────────────────

describe("pickByWorkEx never applies a work-ex condition the student does not meet", () => {
  const plain = row({ gender: "Male", overall: 90 });
  const withWorkEx = row({ gender: "Male", minWorkExMonths: 12, overall: 85 });

  it("with an unconditional record: the conditional one from 12 months, else the unconditional", () => {
    expect(pickByWorkEx([plain, withWorkEx], 0)).toBe(plain);
    expect(pickByWorkEx([plain, withWorkEx], 11)).toBe(plain);
    expect(pickByWorkEx([plain, withWorkEx], 12)).toBe(withWorkEx);
    expect(pickByWorkEx([withWorkEx, plain], 60)).toBe(withWorkEx);
  });

  it("without one: null below the condition (not the conditional record), the record at or above it", () => {
    expect(pickByWorkEx([withWorkEx], 0)).toBeNull();
    expect(pickByWorkEx([withWorkEx], 11)).toBeNull();
    expect(pickByWorkEx([withWorkEx], 12)).toBe(withWorkEx);
    expect(pickByWorkEx([], 24)).toBeNull();
  });

  it("checkMinimum says not checked, and why, when the only minimum needs work experience", () => {
    const onlyWorkEx: MbaCollege = {
      ...sambalpur,
      cutoffs: sambalpur.cutoffs.filter((c) => !(c.category === "General" && !c.pwd && c.gender === "Male" && c.minWorkExMonths == null)),
    };
    const fresher = checkMinimum(onlyWorkEx, { ...BASE, overall: 99 });
    expect(fresher).toMatchObject({ status: "unknown", record: null });
    expect(fresher.reason).toMatch(/only with at least 12 months of relevant work experience/);
    expect(checkMinimum(onlyWorkEx, { ...BASE, overall: 85, workexMonths: 12 })).toMatchObject({ status: "meets", record: { overall: 85 } });
  });
});

describe("IIM Sambalpur minimums at the boundaries", () => {
  const at = (overall: number, workexMonths: number, extra: Partial<Profile> = {}) =>
    checkMinimum(sambalpur, { ...BASE, overall, workexMonths, ...extra });

  it("General male fresher: 90.00 meets, 89.99 is below", () => {
    expect(at(90, 0)).toMatchObject({ status: "meets", record: { overall: 90 } });
    expect(at(90.0, 0).status).toBe("meets");
    expect(at(89.99, 0)).toMatchObject({ status: "below", failedOn: ["overall"] });
  });

  it("General male with 12 months: 85 meets, 84.99 is below", () => {
    expect(at(85, 12)).toMatchObject({ status: "meets", record: { overall: 85, minWorkExMonths: 12 } });
    expect(at(84.99, 12)).toMatchObject({ status: "below", record: { overall: 85 } });
  });

  it("General male with 11 months is held to 90", () => {
    expect(at(89.99, 11)).toMatchObject({ status: "below", record: { overall: 90 } });
    expect(at(90, 11).status).toBe("meets");
    expect(at(88, 11).record?.minWorkExMonths).toBeUndefined();
  });

  it("female: 85 with or without work experience", () => {
    expect(at(85, 0, { gender: "Female" })).toMatchObject({ status: "meets", record: { overall: 85, gender: "Female" } });
    expect(at(84.99, 0, { gender: "Female" }).status).toBe("below");
    expect(at(85, 36, { gender: "Female" }).record?.gender).toBe("Female");
  });

  it("PwD: the PwD row, whatever the work experience", () => {
    const pwdRow = sambalpur.cutoffs.find((c) => c.category === "General" && c.pwd)!;
    expect(at(pwdRow.overall!, 0, { pwd: true })).toMatchObject({ status: "meets", record: { overall: pwdRow.overall } });
    expect(at(pwdRow.overall! - 0.01, 24, { pwd: true }).status).toBe("below");
  });
});

// ── 2. Work experience in the CAT college predictor ─────────────────────────

describe("eligibility form: work experience", () => {
  const draft = (workExMonths: string) => ({ ...EMPTY_DRAFT, overall: "90", workExMonths });

  it("is optional: blank sends no workExMonths", () => {
    expect(validateDraft(draft(""))).toEqual({ input: { category: "General", pwd: false, overall: 90 }, errors: {} });
    expect(validateDraft(draft("   ")).input).not.toHaveProperty("workExMonths");
  });

  it("sends whole months from 0 to 600", () => {
    expect(validateDraft(draft("0")).input?.workExMonths).toBe(0);
    expect(validateDraft(draft("12")).input?.workExMonths).toBe(12);
    expect(validateDraft(draft(String(MAX_WORK_EX_MONTHS))).input?.workExMonths).toBe(600);
  });

  it.each(["-1", "601", "1.5", "11.99", "abc", "1e3"])("rejects %s", (raw) => {
    const r = validateDraft(draft(raw));
    expect(r.input).toBeUndefined();
    expect(r.errors.workExMonths).toBe("Work experience must be whole months between 0 and 600.");
  });

  it("percentile bounds: 100 passes, 100.01 fails", () => {
    expect(validateDraft({ ...EMPTY_DRAFT, overall: "100" }).input?.overall).toBe(100);
    expect(validateDraft({ ...EMPTY_DRAFT, overall: "100.01" }).errors.overall).toMatch(/between 0 and 100/);
    expect(validateDraft({ ...EMPTY_DRAFT, overall: "89.99" }).input?.overall).toBe(89.99);
  });

  it("round-trips through draftFromInput", () => {
    expect(draftFromInput({ category: "General", overall: 90, workExMonths: 12 }).workExMonths).toBe("12");
    expect(draftFromInput({ category: "General", overall: 90 }).workExMonths).toBe("");
  });
});

describe("loadLastEligibilityInput range-checks what it reloads", () => {
  const save = (v: unknown) => localStorage.setItem("pc:mbaEligibilityInput", JSON.stringify(v));

  it("keeps valid values, work experience included", () => {
    save({ category: "General", pwd: false, gender: "Male", overall: 90, varc: 80, workExMonths: 12 });
    expect(loadLastEligibilityInput()).toEqual({ category: "General", pwd: false, gender: "Male", overall: 90, varc: 80, workExMonths: 12 });
  });

  it.each([-1, 601, 12.5, "12", null])("drops work experience %s", (workExMonths) => {
    save({ category: "General", overall: 90, workExMonths });
    expect(loadLastEligibilityInput()).toEqual({ category: "General", pwd: false, overall: 90 });
  });

  it("drops out-of-range sections and unknown genders; rejects an out-of-range overall", () => {
    save({ category: "SC", overall: 70, varc: 150, dilr: -2, qa: 55, gender: "Other" });
    expect(loadLastEligibilityInput()).toEqual({ category: "SC", pwd: false, overall: 70, qa: 55 });
    save({ category: "General", overall: 100.01 });
    expect(loadLastEligibilityInput()).toBeNull();
    save({ category: "Nope", overall: 90 });
    expect(loadLastEligibilityInput()).toBeNull();
    localStorage.setItem("pc:mbaEligibilityInput", "not json");
    expect(loadLastEligibilityInput()).toBeNull();
  });
});

describe("CAT college predictor page sends work experience", () => {
  function renderPage() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    return render(
      <HelmetProvider>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={["/cat-college-predictor"]}>
            <CatEligibilityTool />
          </MemoryRouter>
        </QueryClientProvider>
      </HelmetProvider>,
    );
  }
  const response: EligibilityResponse = {
    input: { category: "General", overall: 86 },
    results: [],
    counts: { meets_minimum: 0, unknown: 0, below_minimum: 0 },
    methodology: "m",
    limitations: "l",
    dataFreshness: { retrievedAt: "2026-12-20", cutoffPolicyBatches: ["2026-28", "2027-29"], note: "n" },
  };

  it("labels the field, validates it and sends workExMonths", async () => {
    const check = vi.spyOn(mbaApi, "checkEligibility").mockResolvedValue(response);
    const user = userEvent.setup();
    renderPage();
    expect(screen.getByText(/counted up to the cut-off date in the IIM/)).toBeInTheDocument();

    await user.type(screen.getByLabelText("Overall percentile *"), "86");
    await user.selectOptions(screen.getByLabelText(/^Gender/), "Male");
    const months = screen.getByLabelText("Work experience (months)");
    await user.type(months, "601");
    await user.click(screen.getByRole("button", { name: "Check IIMs and all colleges" }));
    expect(await screen.findByText("Work experience must be whole months between 0 and 600.")).toBeInTheDocument();
    expect(check).not.toHaveBeenCalled();

    await user.clear(months);
    // Typed minus signs and decimals are stripped as you type.
    await user.type(months, "-1.2");
    expect(months).toHaveValue("12");
    await user.click(screen.getByRole("button", { name: "Check IIMs and all colleges" }));
    await waitFor(() => expect(check).toHaveBeenCalled());
    expect(check.mock.calls[0][0]).toEqual({ category: "General", pwd: false, gender: "Male", overall: 86, workExMonths: 12 });
    expect(JSON.parse(localStorage.getItem("pc:mbaEligibilityInput") || "null")).toMatchObject({ workExMonths: 12 });
  });

  it("pre-fills work experience from the last check", async () => {
    localStorage.setItem("pc:mbaEligibilityInput", JSON.stringify({ category: "General", overall: 91, workExMonths: 18 }));
    renderPage();
    await waitFor(() => expect(screen.getByLabelText("Work experience (months)")).toHaveValue("18"));
  });

  it("names the batches from the data in its FAQ (same wording for the current data)", () => {
    renderPage();
    const text = document.body.textContent ?? "";
    expect(text).toContain(`Why are most thresholds from the ${PREVIOUS_POLICY_BATCH} policy and not ${LATEST_POLICY_BATCH}?`);
    expect(text).toContain("for example IIM Shillong has no NC-OBC row in its 2026-28 policy");
    expect(text).toContain(`from the ${PREVIOUS_POLICY_BATCH} policy (CAT ${catYearForBatch(PREVIOUS_POLICY_BATCH)})`);
  });
});

// ── 3. College cards: flagship status ───────────────────────────────────────

describe("instituteEligibility (college card status)", () => {
  const result = (programCode: string | null, status: EligibilityResult["status"], slug = "iim-x"): EligibilityResult => ({
    slug,
    name: "IIM X",
    shortName: "IIM X",
    programCode,
    programName: null,
    policyBatch: "2026-28",
    status,
    failedOn: [],
    notChecked: [],
    thresholds: null,
    notes: null,
    source: null,
  });

  it("shows the flagship's status even when another programme meets its minimum", () => {
    // The API sorts results by status, so the 'meets' programme comes first.
    const results = [result("PGP-ABM", "meets_minimum"), result("PGP", "below_minimum")];
    expect(instituteEligibility(results, ["PGP", "PGP-ABM"])).toEqual({
      status: "below_minimum",
      programCode: "PGP",
      flagship: true,
      programmes: 2,
    });
    expect(instituteEligibility(results, ["PGP-ABM", "PGP"])?.status).toBe("meets_minimum");
  });

  it("skips a listed programme with no result to the first that has one", () => {
    const results = [result("MBA-HR", "meets_minimum"), result("MBA", "unknown")];
    expect(instituteEligibility(results, ["PhD", "MBA", "MBA-HR"])).toMatchObject({ status: "unknown", programCode: "MBA", flagship: true });
  });

  it("without a programme order, the most conservative status (meets never hides below)", () => {
    expect(instituteEligibility([result("A", "meets_minimum"), result("B", "below_minimum")])).toEqual({
      status: "below_minimum",
      programCode: null,
      flagship: false,
      programmes: 2,
    });
    expect(instituteEligibility([result("A", "meets_minimum"), result("B", "unknown")])?.status).toBe("unknown");
    expect(instituteEligibility([result("A", "meets_minimum"), result("B", "meets_minimum")])?.status).toBe("meets_minimum");
  });

  it("one result is that programme's; none is null", () => {
    expect(instituteEligibility([result("PGP", "meets_minimum")])).toEqual({
      status: "meets_minimum",
      programCode: "PGP",
      flagship: true,
      programmes: 1,
    });
    expect(instituteEligibility([])).toBeNull();
  });

  it("resultsBySlug groups the API's results by institute", () => {
    const grouped = resultsBySlug([result("A", "meets_minimum", "a"), result("B", "below_minimum", "b"), result("C", "unknown", "a")]);
    expect(grouped.get("a")?.map((r) => r.programCode)).toEqual(["A", "C"]);
    expect(grouped.get("b")).toHaveLength(1);
    expect(resultsBySlug(undefined).size).toBe(0);
  });
});

// ── 5. Batch labels from the data ───────────────────────────────────────────

describe("batch labels come from the data", () => {
  it("latest is the newest cut-off batch; previous is the year before", () => {
    expect(LATEST_POLICY_BATCH).toBe([...MBA_SNAPSHOT.dataFreshness.cutoffPolicyBatches].sort().pop());
    expect(PREVIOUS_POLICY_BATCH).toBe(previousBatch(LATEST_POLICY_BATCH));
  });

  it("previousBatch and catYearForBatch", () => {
    expect(previousBatch("2027-29")).toBe("2026-28");
    expect(previousBatch("2028-30")).toBe("2027-29");
    expect(previousBatch("2099-01")).toBe("2098-00");
    expect(previousBatch("2027")).toBeNull();
    expect(previousBatch(undefined)).toBeNull();
    expect(catYearForBatch("2027-29")).toBe(2026);
    expect(catYearForBatch("bad")).toBeNull();
  });

  it("STATUS_LABEL reads the same as before for the current data", () => {
    expect(STATUS_LABEL.published).toBe(`${LATEST_POLICY_BATCH} policy`);
    expect(STATUS_LABEL.previous_policy).toBe(`${PREVIOUS_POLICY_BATCH} policy (${LATEST_POLICY_BATCH} not yet published)`);
    if (LATEST_POLICY_BATCH === "2027-29") {
      expect(STATUS_LABEL.published).toBe("2027-29 policy");
      expect(STATUS_LABEL.previous_policy).toBe("2026-28 policy (2027-29 not yet published)");
    }
  });
});
