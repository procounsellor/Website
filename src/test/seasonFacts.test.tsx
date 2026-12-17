import { describe, expect, it, vi } from "vitest";
import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";

/** Facts and wording that went wrong on the live site in December 2026. */

const strings = (v: unknown, out: string[] = []): string[] => {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (!/^(url|id|slug|title)$/.test(k)) strings(x, out);
  return out;
};
const exam = (id: string) => MBA_SNAPSHOT.exams.find((e) => e.id === id)!;
const iso = (id: string, re: RegExp) => exam(id).dates.find((d) => re.test(d.label))?.iso;

describe("exam facts from the exam bodies' own documents", () => {
  it("CMAT 2027, MAH-MBA/MMS CET 2027 and the extended XAT closing date", () => {
    expect(exam("cmat").year).toBe(2027);
    expect(iso("cmat", /^CMAT 2027 examination/)).toBe("2027-02-11");
    expect(iso("cmat", /^CMAT 2027 last date to apply \(/)).toBe("2026-12-20");
    expect(iso("mah-mba-cet", /2027 exam, first/)).toBe("2027-01-28");
    expect(exam("mah-mba-cet").sections.map((s) => s.questionCount)).toEqual([60, 10, 40, 40]);
    expect(exam("mah-mba-cet").totalDurationMinutes).toBe(120);
    expect(iso("xat", /registration closes/i)).toBe("2026-12-11");
  });

  it("no working notes (null, file names, field names) reach the pages", () => {
    const bad = strings(MBA_SNAPSHOT).filter((s) =>
      /\bnull\b|[a-z0-9_-]+\.json\b|\b(feeTotal|averageSalary|medianSalary|examDate|dateText)\b|client-side|not readable/.test(s),
    );
    expect(bad).toEqual([]);
  });
});

describe("last cycle's figures are labelled", () => {
  it("says which CAT a 2026-28 minimum used, and stays quiet for a 2027-29 one", async () => {
    const { lastCycleNote } = await import("@/lib/mbaCollegeText");
    const iim = (slug: string) => ({ slug, shortName: slug, group: "IIM" as const });
    expect(lastCycleNote(iim("iim-raipur"), "2026-28")).toMatch(/last cycle's figure \(CAT 2025\)/);
    expect(lastCycleNote(iim("iim-bangalore"), "2026-28")).toMatch(/policy is out but sets no CAT 2026 minimums/);
    expect(lastCycleNote(iim("iim-kozhikode"), "2027-29")).toBeNull();
  });

  it("uses IIM Kozhikode's 2027-29 policy everywhere", async () => {
    const { compositeFor } = await import("@/lib/iimCallPredictor");
    const { MBA_SNAPSHOT } = await import("@/data/mbaSnapshot");
    const k = compositeFor("iim-kozhikode")!;
    expect(k.policyBatch).toBe("2027-29");
    expect(k.parts.map((p) => p.weight)).toEqual([50, 15, 20, 7, 8]);
    expect(JSON.stringify(MBA_SNAPSHOT)).not.toContain("20251209102809");
    expect(JSON.stringify(MBA_SNAPSHOT)).not.toContain("4pindia");
  });

  it("treats a block whose months are all over as past while students apply for 2027", async () => {
    const { pastCycleYear } = await import("@/lib/pastCycle");
    const block = { event: "MBA Admissions 2026", details: [{ date: "March 2026", stage: "Interviews" }] };
    expect(pastCycleYear(block, "2026-12-17", 2027)).toBe(2026);
    expect(pastCycleYear({ ...block, event: "CAT 2025" }, "2026-12-17", 2027)).toBe(2026);
    expect(pastCycleYear({ ...block, event: "MBA Admissions 2027" }, "2026-12-17", 2027)).toBeNull();
    expect(pastCycleYear({ event: "CAT 2026", details: [{ date: "December 2026", stage: "Form" }] }, "2026-12-17", 2027)).toBeNull();
  });
});

describe("other exams beside a CAT score", () => {
  it("CMAT is open with both last dates; MAH-CET has exam dates but is not called open", async () => {
    const { otherExamRows } = await import("@/lib/catPercentileOptions");
    const row = (id: string) => otherExamRows("2026-12-17").find((r) => r.id === id)!;
    expect(row("cmat")).toMatchObject({ status: "open", exam: "11 Feb 2027", registration: "20 Dec 2026, 25 Dec 2026 with a late fee" });
    expect(row("mah-mba-cet").status).toBe("next-cycle");
    expect(row("mah-mba-cet").exam).toContain("28 Jan 2027 to 30 Jan 2027");
    expect(row("xat").note).toContain("11 Dec 2026");
    // MAT's paper test closed on 14 Dec; only the computer test is still open.
    expect(row("mat").registration).toBe("CBT 21 Dec 2026");
  });
});

describe("deadlines that have passed", () => {
  it("a range of exam days ends on its last day", async () => {
    const { lastDayIso } = await import("@/lib/mbaPublic");
    expect(lastDayIso({ value: "28 Jan 2027 to 30 Jan 2027", iso: "2027-01-28" })).toBe("2027-01-30");
    expect(lastDayIso({ value: "11 Feb 2027", iso: "2027-02-11" })).toBe("2027-02-11");
  });

  it("are worded in the past; open ones are not", async () => {
    const { deadlinePassed } = await import("@/lib/mbaCollegeText");
    expect(deadlinePassed("2026-11-25", "2026-12-17")).toBe(true);
    expect(deadlinePassed("2026-12-17", "2026-12-17")).toBe(false);
    expect(deadlinePassed("2026-12", "2026-12-17")).toBe(false);
    expect(deadlinePassed("2026-11", "2026-12-17")).toBe(true);
  });
});

describe("the CAT result switch", () => {
  it("one date moves the phase and the wording everywhere", async () => {
    const s = await import("@/lib/catSeason");
    expect(s.catPhase("2026-12-24", null)).toBe("resultAwaited");
    expect(s.catPhase("2026-12-24", "2026-12-24")).toBe("selection");
    expect(s.catPhase("2026-12-23", "2026-12-24")).toBe("resultAwaited");
    expect(s.catResultSentence(null)).toMatch(/not announced/);
    expect(s.catResultSentence("2026-12-24")).toBe(
      "The CAT 2026 result was declared on 24 Dec 2026; scorecards are in the candidate login on iimcat.ac.in.",
    );
    expect(s.catResultClause("2026-12-24")).toBe("was declared on 24 Dec 2026");
  });

  it("MAT's closed paper-based registration does not make MAT closed while the computer-based one is open", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-17T06:00:00Z"), toFake: ["Date"] });
    try {
      const { plannerEvents, eventStatus } = await import("@/lib/mbaExamPlanner");
      const regs = plannerEvents().filter((e) => e.exam === "mat" && e.id.includes("registration"));
      expect(regs.map((e) => eventStatus(e, "2026-12-17").kind).sort()).toEqual(["done", "upcoming"]);
    } finally {
      vi.useRealTimers();
    }
  });
});
