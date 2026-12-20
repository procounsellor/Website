// Answer-first leads and short FAQs for the international campus pages
// (India and Dubai). Every sentence is built from the campus record, whose
// facts come from the university's own pages (see each record's sources and
// `checked` date); a question is only asked when the record holds its answer.
import type { IndiaCampus } from "@/data/indiaCampuses";
import type { DubaiCampus } from "@/data/dubaiCampuses";
import { campusFeeFrom, rupees } from "@/lib/partnerFacts";
import type { LawCollege } from "@/data/lawColleges";
import { feeLine } from "@/lib/lawFees";

export interface CampusFaq {
  question: string;
  answer: string;
}

function listJoin(items: string[]): string {
  return items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function levelCounts(programmes: { level: "UG" | "PG" }[]): string {
  const ug = programmes.filter((p) => p.level === "UG").length;
  const pg = programmes.filter((p) => p.level === "PG").length;
  const parts = [ug ? `${ug} undergraduate` : null, pg ? `${pg} postgraduate` : null].filter((x): x is string => !!x);
  return parts.length ? ` (${parts.join(" and ")})` : "";
}

const sentence = (text: string | null | undefined) => {
  const t = (text ?? "").trim();
  return t ? (/[.!?]$/.test(t) ? t : `${t}.`) : "";
};

export function indiaCampusLead(c: IndiaCampus): string {
  const fee = campusFeeFrom(c);
  const n = c.programmes.length;
  return [
    `${c.name} is the India campus of ${c.parentUniversity}, in ${c.city}, ${c.state}.`,
    n ? `It offers ${n} programme${n === 1 ? "" : "s"}${levelCounts(c.programmes)}${fee ? `, with tuition from ${rupees(fee)} a year` : ""}.` : "",
    sentence(c.status),
  ]
    .filter(Boolean)
    .join(" ");
}

export function indiaCampusFaqs(c: IndiaCampus): CampusFaq[] {
  const out: CampusFaq[] = [];
  const fee = campusFeeFrom(c);
  if (c.degreeNote) out.push({ question: `Is the ${c.shortName} degree the same as at ${c.parentUniversity}?`, answer: sentence(c.degreeNote) });
  if (fee) {
    const cheapest = c.programmes.find((p) => p.feePerYear === fee);
    out.push({
      question: `What is the fee at ${c.shortName}?`,
      answer: `Tuition starts at ${rupees(fee)} a year${cheapest ? ` (${cheapest.name})` : ""}. Fees by programme are listed above, each from the university's own page.`,
    });
  }
  if (c.programmes.length) out.push({ question: `Which courses does ${c.shortName} offer?`, answer: `${listJoin(c.programmes.map((p) => p.name))}.` });
  if (c.approval) out.push({ question: `Is ${c.shortName} approved in India?`, answer: sentence(c.approval) });
  if (c.address) out.push({ question: `Where is ${c.shortName}?`, answer: sentence(c.address) });
  if (c.admissionProcess.length) out.push({ question: `How do I apply to ${c.shortName}?`, answer: c.admissionProcess.map(sentence).join(" ") });
  return out;
}

export function dubaiCampusLead(c: DubaiCampus): string {
  const n = c.programmes.length;
  return [
    `${c.name} is in ${c.area}, Dubai. Its degrees are awarded by ${c.parentUniversity}${c.parentUniversity.includes(c.degreeCountry) ? "" : ` (${c.degreeCountry})`}.`,
    n ? `It offers ${n} programme${n === 1 ? "" : "s"}${levelCounts(c.programmes)}${c.feeFrom ? `, with fees from ${c.feeFrom}` : ""}.` : "",
    sentence(c.status),
  ]
    .filter(Boolean)
    .join(" ");
}

export function dubaiCampusFaqs(c: DubaiCampus): CampusFaq[] {
  const out: CampusFaq[] = [];
  if (c.degreeNote) out.push({ question: `Which degree do you get at ${c.shortName}?`, answer: sentence(c.degreeNote) });
  if (c.feeFrom) out.push({ question: `What is the fee at ${c.shortName}?`, answer: `Fees start from ${c.feeFrom}. Fees by programme are listed above, each from the institution's own page.` });
  if (c.programmes.length) out.push({ question: `Which courses does ${c.shortName} offer?`, answer: `${listJoin(c.programmes.map((p) => p.name))}.` });
  if (c.intakes) out.push({ question: `When are the intakes at ${c.shortName}?`, answer: sentence(c.intakes) });
  if (c.approval) out.push({ question: `Is ${c.shortName} accredited?`, answer: sentence(c.approval) });
  if (c.admissionProcess.length) out.push({ question: `How do I apply to ${c.shortName}?`, answer: c.admissionProcess.map(sentence).join(" ") });
  return out;
}

export function campusFaqJsonLd(faqs: CampusFaq[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
  };
}

// ---- Law colleges -------------------------------------------------------


export interface LawCutoffFact {
  course: string | null;
  generalFinal: number | null;
}

function lawKinds(c: LawCollege): string[] {
  return [
    c.programmes.some((p) => p.level === "UG" && p.durationYears === 5) ? "the 5-year integrated LLB" : null,
    c.programmes.some((p) => p.level === "UG" && p.durationYears === 3) ? "the 3-year LLB" : null,
    c.programmes.some((p) => p.level === "PG") ? "the LLM" : null,
  ].filter((x): x is string => !!x);
}

const article = (word: string) => (/^[aeiou]/i.test(word) ? "an" : "a");

/** "CLAT 2026" whether the year comes as 2026 or already as "CLAT 2026". */
const clatYear = (y: number | string) => (/^CLAT\b/i.test(String(y)) ? String(y) : `CLAT ${y}`);

export function lawCollegeLead(c: LawCollege, cutoffs: LawCutoffFact[], cutoffYear: number | string): string {
  const kind = c.typeLabel.toLowerCase().replace("national law university", "National Law University");
  const kinds = lawKinds(c);
  const general = cutoffs.find((e) => e.generalFinal !== null);
  return [
    `${c.name} is ${article(kind)} ${kind} in ${c.city}, ${c.state}${c.established ? `, established in ${c.established}` : ""}.`,
    kinds.length && c.exams.length ? `It admits students to ${listJoin(kinds)} through ${listJoin(c.exams).replace(/ and ([^,]+)$/, " or $1")}.` : "",
    general
      ? `In ${clatYear(cutoffYear)}, its General-category closing rank (final list${general.course ? `, ${general.course}` : ""}) was ${general.generalFinal!.toLocaleString("en-IN")}.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function lawCollegeFaqs(c: LawCollege, cutoffs: LawCutoffFact[], cutoffYear: number | string): CampusFaq[] {
  const out: CampusFaq[] = [];
  if (c.exams.length) out.push({ question: `Which entrance exam does ${c.shortName} accept?`, answer: `${c.shortName} admits through ${listJoin(c.exams).replace(/ and ([^,]+)$/, " or $1")}.` });
  const ranked = cutoffs.filter((e) => e.generalFinal !== null);
  if (ranked.length) {
    out.push({
      question: `What was the ${clatYear(cutoffYear)} cut-off for ${c.shortName}?`,
      answer: `The General-category closing rank in the final list was ${ranked.map((e) => `${e.generalFinal!.toLocaleString("en-IN")}${e.course ? ` (${e.course})` : ""}`).join(" and ")}. Cut-offs for every category are on our CLAT cut-off page.`,
    });
  }
  const priced = c.programmes.filter((p) => p.fee !== null || p.feeTotal !== null);
  if (priced.length) out.push({ question: `What is the fee at ${c.shortName}?`, answer: `${priced.map((p) => `${p.name}: ${feeLine(p)}`).join("; ")}. Each fee is from the college's own fee notice, linked above.` });
  if (c.nirf) out.push({ question: `What is ${c.shortName}'s NIRF ranking?`, answer: sentence(c.nirf) });
  if (c.established) out.push({ question: `When was ${c.shortName} established?`, answer: `${c.shortName} was established in ${c.established}.` });
  if (c.address) out.push({ question: `Where is ${c.shortName}?`, answer: sentence(c.address) });
  return out;
}
