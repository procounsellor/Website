import { describe, expect, it } from "vitest";
import { fitTitle } from "@/lib/seoTitle";

describe("fitTitle", () => {
  it("leaves short titles alone", () => {
    expect(fitTitle("CAT 2026 Answer Key: Official & Memory-Based")).toBe("CAT 2026 Answer Key: Official & Memory-Based");
  });

  it("drops trailing list items after a comma", () => {
    const t = fitTitle("Ajay Bhagat — Admission Counsellor in Nashik, Mumbai Suburb, Vapi, Palghar, Vasai, Surat");
    expect(t).toBe("Ajay Bhagat — Admission Counsellor in Nashik, Mumbai Suburb, Vapi");
  });

  it("keeps the answer half of a long question headline", () => {
    const t = fitTitle("Confused About Your Career? How Career Counseling Can Help Students Choose the Right Path");
    expect(t).toBe("How Career Counseling Can Help Students Choose the Right Path");
  });

  it("cuts at a word boundary without a dangling filler word", () => {
    const t = fitTitle("Why Learning Python is Essential for a Successful Data Analytics Career Today");
    expect(t.length).toBeLessThanOrEqual(65);
    expect(t).not.toMatch(/\s(a|for|the)$/i);
  });

  it("never returns more than 65 characters", () => {
    for (const s of [
      "Shaikh Mussadique Ahmed Mushtaque — Admission Counsellor in Aurangabad",
      "University of Bristol Mumbai Enterprise Campus: Courses, Fees, Admission 2027",
      "Future Career Options Students Should Know: High-Demand Jobs After 12th",
    ]) {
      expect(fitTitle(s).length).toBeLessThanOrEqual(65);
    }
  });
});
