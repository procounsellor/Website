import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { LeadParagraphs, sentenceEnds, splitLeadChildren, textOf } from "@/lib/splitLead";
import { collegeDetailsFaqs, collegeDetailsLead, recordDate, unlinkDegreeNames } from "@/lib/collegeDetailsText";
import { INDIA_CAMPUSES } from "@/data/indiaCampuses";
import { DUBAI_CAMPUSES } from "@/data/dubaiCampuses";
import { LAW_COLLEGES } from "@/data/lawColleges";
import { CLAT_CUTOFFS_2026, CLAT_CUTOFF_YEAR } from "@/data/clatCutoffs2026";
import { dubaiCampusFaqs, dubaiCampusLead, indiaCampusFaqs, indiaCampusLead, lawCollegeFaqs, lawCollegeLead } from "@/lib/campusAnswers";

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const LONG =
  "IIM Mumbai's 2026-28 admission policy sets a minimum CAT percentile of 85 overall for General candidates. That is last cycle's figure; its 2027-29 policy was not out when we last checked on 19 Dec 2026. It is ranked 6 in the NIRF 2025 Management ranking. Its MBA fee is ₹25,00,000 for the whole programme, from the official admissions page.";

describe("splitting long leads", () => {
  it("keeps short leads whole", () => {
    expect(splitLeadChildren("A short lead of a few words.")[1]).toBeNull();
  });

  it("splits at a sentence end, first part within the budget, nothing lost", () => {
    const [first, rest] = splitLeadChildren(LONG);
    expect(rest).not.toBeNull();
    expect(words(textOf(first))).toBeLessThanOrEqual(45);
    expect(textOf(first)).toMatch(/\.$/);
    expect(`${textOf(first)} ${textOf(rest)}`).toBe(LONG);
  });

  it("does not split at abbreviations, initials or decimals", () => {
    expect(sentenceEnds("Fees are Rs. 5 lakh. S. P. Jain is 2.5 km away. Next")).toHaveLength(2);
    expect(sentenceEnds("Apply by 12 Dec. The result")).toEqual([]);
  });

  it("splits JSX leads only inside plain text, keeping elements whole", () => {
    const html = renderToStaticMarkup(
      <LeadParagraphs className="lead">
        <strong>Can you get an IIM with 80 percentile?</strong> Not in the General category: no IIM publishes a General
        overall minimum at or below 80. Reserved-category minimums are lower: at 80, an EWS candidate clears the published
        overall minimum at 12 IIMs and an SC candidate at 19. IIM Shillong sets the lowest figures.
      </LeadParagraphs>,
    );
    const paras: string[] = html.match(/<p class="[^"]*">.*?<\/p>/g) ?? [];
    const [firstPara = "", restPara = ""] = paras;
    expect(paras).toHaveLength(2);
    expect(firstPara).toContain("<strong>Can you get an IIM with 80 percentile?</strong>");
    expect(words(firstPara.replace(/<[^>]+>/g, " "))).toBeLessThanOrEqual(45);
    expect(restPara).toContain('class="lead mt-3"');
  });
});

describe("college page leads and FAQs", () => {
  const facts = {
    name: "COEP Technological University",
    city: "Pune",
    location: "Pune, Maharashtra",
    collegeType: "Govt",
    establishedYear: "1854",
    nirfOverallRank: "ranked 90th (Engineering, NIRF 2025)",
    naacGrade: "A+",
    exams: ["MHT CET"],
    admissionYear: 2027,
  };
  it("states what, where, how old, rank and entry, from the record only", () => {
    expect(collegeDetailsLead(facts)).toBe(
      "COEP Technological University is a government college in Pune, Maharashtra, established in 1854. It is ranked 90th in the NIRF 2025 Engineering ranking. It holds NAAC grade A+. Admission is through MHT-CET.",
    );
  });
  it("leaves out facts the record lacks and asks only answerable questions", () => {
    const lead = collegeDetailsLead({ ...facts, collegeType: "", establishedYear: "", nirfOverallRank: "NA", naacGrade: "", exams: [] });
    expect(lead).toBe("COEP Technological University is a college in Pune, Maharashtra.");
    const faqs = collegeDetailsFaqs({ ...facts, nirfOverallRank: "6th (IIRF, 2025)", address: "Wellesley Rd, Shivajinagar, Pune" });
    expect(faqs.map((f) => f.question).some((q) => /NIRF/.test(q))).toBe(false);
    expect(faqs[0].answer).toBe("COEP Technological University is at Wellesley Rd, Shivajinagar, Pune.");
  });
  it("reads record timestamps and unlinks degree names", () => {
    expect(recordDate({ seconds: 1756540597, nanos: 0 })).toBe("2025-08-30");
    expect(recordDate(null)).toBeNull();
    expect(unlinkDegreeNames('offers <a href="http://B.Tech" target="_blank">B.Tech</a> and <a href="https://coep.org.in">site</a>')).toBe(
      'offers B.Tech and <a href="https://coep.org.in">site</a>',
    );
  });
});

describe("campus and law college answers", () => {
  it("every India campus, Dubai campus and law college gets a lead and FAQs", () => {
    for (const c of INDIA_CAMPUSES) {
      expect(indiaCampusLead(c)).toMatch(new RegExp(`^${c.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} is the India campus of`));
      expect(indiaCampusFaqs(c).length).toBeGreaterThanOrEqual(3);
    }
    for (const c of DUBAI_CAMPUSES) {
      expect(dubaiCampusLead(c)).toContain(`awarded by ${c.parentUniversity}`);
      expect(dubaiCampusFaqs(c).length).toBeGreaterThanOrEqual(3);
    }
    for (const c of LAW_COLLEGES) {
      const cut = CLAT_CUTOFFS_2026.filter((e) => e.lawSlug === c.slug);
      expect(words(lawCollegeLead(c, cut, CLAT_CUTOFF_YEAR))).toBeGreaterThan(8);
      expect(lawCollegeFaqs(c, cut, CLAT_CUTOFF_YEAR).length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("split before an element", () => {
  it("can split at a sentence that ends right before an element", () => {
    const [first, rest] = splitLeadChildren([
      "Enter your CAT percentile and category to see, for each of the 21 IIMs, whether you meet the minimum percentiles it published for its first shortlisting stage. ",
      <span key="s">For General candidates these minimums run from 80 overall to 95 at the top institutes on the list today.</span>,
      " Clearing a minimum makes you eligible to be considered; it is not a cut-off and not a prediction of an interview call.",
    ]);
    expect(rest).not.toBeNull();
    expect(textOf(first)).toMatch(/first shortlisting stage\.$/);
  });
});
