import type { CutoffMetric } from "@/api/examPredictor";
import type { JeeFaq } from "@/content/jeePredictors";
import type { PredictorStripExam } from "@/lib/predictorPartnerData";
import { examPredictorPath } from "@/lib/examPredictorRoutes.mjs";

/**
 * Copy of the college predictors built on published cut-offs (one per exam, all shown by
 * components/predictors/ExamCollegePredictor). Figures, years and coverage are never typed
 * here: they come from the exam's data file (src/data/examPredictors), so the page can't
 * disagree with what the predictor uses.
 */

/** src/data/examPredictors/<slug>.json, exported from procounsel-neet-api. */
export interface ExamPredictorData {
  exam: string;
  metric: CutoffMetric;
  year: string;
  round: string | null;
  retrievedAt: string;
  sources: { title: string; publisher: string; url: string }[];
  notes: string[];
  maxScores: number[];
  /** Some seats are kept for a state's own students (the student picks a home state). */
  domicile: boolean;
  /** Categories by home state; "" holds those open to everyone. */
  categories: Record<string, string[]>;
  /** CUET: the maximum scores each university uses. Empty for other exams. */
  universities: Record<string, number[]>;
  courses: string[];
  quotas?: string[];
  byGender: boolean;
  colleges: number;
  rows: number;
  defaultCategory: string;
  kinds: string[];
  /** Institutes' figures come from different years. */
  mixedYears: boolean;
  top: { college: string; city: string | null; course: string; cutoff: number; maxScore: number | null; kind: string }[];
}

export interface ExamPredictorConfig {
  slug: string;
  /** Exam name as students write it; also saved with the lead. */
  exam: string;
  /** "NLUs", "IITs": what the student is choosing between. */
  collegesWord: string;
  valueLabel: string;
  valueHint?: string;
  placeholder: string;
  /** What each maximum score stands for, where an exam has more than one. */
  maxScoreLabels?: Record<number, string>;
  maxScoreHint?: string;
  coursePlaceholder?: string;
  /** The score is for one programme's paper, so the course must be named. */
  courseRequired?: boolean;
  /** Courses with separate entrance tests: the student must pick one (value = part of the course name). */
  courseChoices?: { label: string; value: string }[];
  /** Seat types the student picks between; the first is preselected. */
  seatTypeLabel?: string;
  seatTypes?: { label: string; value: string }[];
  /** One line under the seat type picker, when the choice needs explaining. */
  seatTypeHint?: string;
  /** Seat types published for one category only (seat value -> category): picking either selects the other. */
  seatTypeCategory?: Record<string, string>;
  /** Replaces the sentence above the cut-off table where it needs to say more. */
  tableNote?: string;
  /** Interested course on the lead. */
  course: string;
  partnerExam: PredictorStripExam;
  /** Who runs the admission rounds, for the copy. */
  counselling: string;
  extraFaqs?: JeeFaq[];
  links: { label: string; to: string }[];
}

export function metricWords(metric: CutoffMetric): { noun: string; your: string } {
  return { noun: metric, your: metric };
}

/** "MBA colleges" → "MBA Colleges", "IITs" stays: for titles. */
const titleWords = (s: string) => s.replace(/\b([a-z])/g, (c) => c.toUpperCase());

/** 67 → "67"; 99.9618138 → "99.96"; 956.2602 out of 1000 → "956.26 out of 1000". */
function figureText(metric: CutoffMetric, value: number, maxScore?: number | null): string {
  const n = Number.isInteger(value) ? value.toLocaleString("en-IN") : String(Math.floor(value * 100) / 100);
  if (metric === "percentile") return `${n} percentile`;
  if (metric === "rank") return `rank ${n}`;
  return maxScore ? `${n} out of ${maxScore}` : `${n} marks`;
}

/** One real figure from the data for the lead: the most sought-after course's cut-off. */
function leadFigure(data: ExamPredictorData): string {
  const t = data.top?.[0];
  if (!t) return "";
  const what = `${t.course} at ${t.college}`;
  const value = figureText(data.metric, t.cutoff, t.maxScore);
  const cat = data.defaultCategory;
  if (t.kind === "closing") {
    const when = data.mixedYears ? "in the latest published round" : `in ${[data.year, data.round].filter(Boolean).join(", ")}`;
    return `${what[0].toUpperCase()}${what.slice(1)} closed at ${value} (${cat}) ${when}.`;
  }
  return `The published minimum for ${what} is ${value} (${cat}).`;
}

export function examPredictorCopy(config: ExamPredictorConfig, data: ExamPredictorData) {
  const { exam, collegesWord, counselling } = config;
  const { metric } = data;
  const closing = data.kinds.includes("closing");
  const mixed = data.kinds.length > 1;
  const from = data.mixedYears ? "latest published" : data.year;
  const figure = mixed ? `cut-off ${metric}s` : closing ? `closing ${metric}s` : `minimum ${metric}s`;
  const when = data.mixedYears ? "latest published figures" : [data.year, data.round].filter(Boolean).join(", ");
  const better = metric === "rank" ? "smaller" : "higher";
  const has = data.domicile ? ", category and home state" : " and category";
  return {
    path: examPredictorPath(config.slug),
    name: `${exam} College Predictor`,
    title: `${exam} College Predictor ${data.mixedYears ? "" : `${data.year} `}: ${titleWords(collegesWord)} by ${metric[0].toUpperCase()}${metric.slice(1)}`.replace(" :", ":"),
    description: `Free ${exam} college predictor. Enter your ${metric}${has} to see the ${collegesWord} within reach, from the official ${from} ${figure} of ${data.colleges} institutes.`,
    keywords: `${exam} college predictor, ${exam} ${metric} predictor, ${exam} cut off, ${collegesWord} by ${exam} ${metric}`,
    h1: `${exam} College Predictor`,
    // Answer-first: the real figure, then what the tool does with yours.
    lead: `${leadFigure(data)} Enter your ${exam} ${metric}${has} to see which ${collegesWord} you can aim for, from the official ${figure} of ${data.colleges} institutes.`.trim(),
    dateModified: data.retrievedAt,
    sourceLine: `Based on ${from} ${figure}${data.round ? `, ${data.round}` : ""}.`,
    tableTitle: `${exam} ${figure} at the most sought-after ${collegesWord}`,
    tableIntro: `${data.defaultCategory} category, ${when}. ${mixed ? `A cut-off is either the last ${metric} admitted or the lowest one considered` : closing ? `The closing ${metric} is the last one admitted` : `The minimum ${metric} is the lowest one considered`}; each institute's hardest course to get is shown.${config.tableNote ? ` ${config.tableNote}` : ""}`,
    how: [
      ...(closing ? [
          `Each result compares your ${metric} with the last ${metric} admitted for that course and category. A ${better} ${metric} than the closing one puts the seat within reach.`,
          "Safe means you were comfortably inside the last cut-off, moderate means you were close to it, and reach means you were just outside. Put a few of each in your choice list.",
        ] : []),
      ...(data.kinds.includes("minimum") ? [
          `${closing ? "Where an institute publishes only a minimum, the result says you meet it. That" : `Each result compares your ${metric} with the minimum the institute published. Meeting it`} makes you eligible to be considered. It does not mean a seat: the institute then looks at interviews and other criteria, and the final cut-off can be higher.`,
        ] : []),
    ],
    faqs: [
      {
        q: `Which cut-offs does this ${exam} college predictor use?`,
        a: `The ${figure} (${when}) published by ${[...new Set(data.sources.map((s) => s.publisher))].slice(0, 3).join(", ")}. It covers ${data.colleges} institutes. The documents are listed under Official sources on this page.`,
      },
      {
        q: "Is the result a guarantee of admission?",
        a: `No. Cut-offs move every year with the number of candidates, seats and choices. Use the list to plan, and check the figures again when ${counselling} publishes this year's rounds.`,
      },
      ...(config.extraFaqs ?? []),
      { q: `Is the ${exam} college predictor free?`, a: "Yes. Sign in with your mobile number to see your full list." },
    ] as JeeFaq[],
  };
}

export const JEE_ADVANCED: ExamPredictorConfig = {
  slug: "jee-advanced",
  exam: "JEE Advanced",
  collegesWord: "IITs",
  valueLabel: "JEE Advanced rank",
  valueHint: "Reserved category: enter your category rank",
  placeholder: "e.g. 4500",
  coursePlaceholder: "e.g. Computer Science",
  course: "Engineering (B.Tech)",
  partnerExam: "jee",
  counselling: "JoSAA",
  extraFaqs: [
    {
      q: "Should I enter my CRL rank or my category rank?",
      a: "For OPEN seats enter your Common Rank List (CRL) rank. For EWS, OBC-NCL, SC, ST and PwD seats enter your rank in that category, because JoSAA closes those seats on category ranks.",
    },
    {
      q: "Can I use my JEE Main rank here?",
      a: "No. IIT seats are filled on JEE Advanced ranks. For NITs, IIITs and GFTIs use the JEE Main college predictor.",
    },
  ],
  links: [
    { label: "JEE Main college predictor", to: "/jee-college-predictor" },
    { label: "JEE Advanced exam guide", to: "/exams/jee-advanced" },
    { label: "JEE counselling (JoSAA)", to: "/jee-counselling" },
    { label: "NIT cut-offs", to: "/engineering-colleges" },
  ],
};

export const CLAT: ExamPredictorConfig = {
  slug: "clat",
  exam: "CLAT",
  collegesWord: "NLUs",
  valueLabel: "CLAT All India Rank",
  valueHint: "Use your All India Rank for every category",
  placeholder: "e.g. 1200",
  coursePlaceholder: "e.g. BBA LLB",
  course: "Law (LLB)",
  partnerExam: "law",
  counselling: "the Consortium of NLUs",
  extraFaqs: [
    {
      q: "Why should I choose my home state?",
      a: "Many NLUs keep some seats for students of their own state, and those seats often close at a different rank. Choosing your state adds them to your list.",
    },
  ],
  links: [
    { label: "CLAT cut-offs, NLU by NLU", to: "/clat-cutoff" },
    { label: "CLAT exam guide", to: "/exams/clat" },
    { label: "Law colleges in India", to: "/law-colleges" },
    { label: "MH-CET Law college predictor", to: "/mh-cet-law-college-predictor" },
  ],
};

export const MH_CET_LAW: ExamPredictorConfig = {
  slug: "mh-cet-law",
  exam: "MH-CET Law",
  collegesWord: "law colleges",
  valueLabel: "MH-CET Law percentile",
  valueHint: "From your 5-year or 3-year scorecard",
  placeholder: "e.g. 94.5",
  courseChoices: [
    { label: "5-year LLB (after 12th)", value: "(5 years)" },
    { label: "3-year LLB (after graduation)", value: "(3 years)" },
  ],
  seatTypes: [
    { label: "Maharashtra", value: "Maharashtra" },
    { label: "Outside Maharashtra", value: "Outside Maharashtra (OMS)" },
    { label: "Minority", value: "Minority" },
  ],
  tableNote: "5-year LLB, Maharashtra seats.",
  course: "Law (LLB)",
  partnerExam: "law",
  counselling: "the Maharashtra CET Cell",
  extraFaqs: [
    {
      q: "Can I compare 5-year and 3-year LLB percentiles?",
      a: "No. They are two separate entrance tests with different candidates. Choose the course you took the test for, and the predictor compares you only with that course's cut-offs.",
    },
  ],
  links: [
    { label: "MH-CET Law exam guide", to: "/exams/mh-cet-law" },
    { label: "Law colleges in India", to: "/law-colleges" },
    { label: "CLAT college predictor", to: "/clat-college-predictor" },
  ],
};

export const MAH_MBA_CET: ExamPredictorConfig = {
  slug: "mah-mba-cet",
  exam: "MAH MBA CET",
  collegesWord: "MBA colleges",
  valueLabel: "Percentile",
  valueHint: "Your MAH-MBA/MMS CET percentile",
  placeholder: "e.g. 92.5",
  coursePlaceholder: "e.g. MMS",
  // CAP keeps separate merit lists by seat type; mixing them shows seats a student cannot get (values as in the data).
  seatTypes: [
    { label: "State Level", value: "State Level seats" },
    { label: "Home University", value: "Home University seats, for home university candidates" },
    { label: "Other Than Home University", value: "Other Than Home University seats, for other university candidates" },
    { label: "Minority", value: "Minority seats" },
  ],
  seatTypeHint: "Home University: colleges under the university you graduate from. Other Than Home University: colleges under any other university.",
  seatTypeCategory: { "Minority seats": "Minority" },
  course: "MBA",
  partnerExam: "mba",
  counselling: "the Maharashtra CET Cell",
  extraFaqs: [
    {
      q: "Which seat type should I choose?",
      a: "In CAP, each college keeps separate merit lists. Choose State Level for seats open to all Maharashtra candidates, Home University for colleges under the university you graduate from, Other Than Home University for colleges under any other university, and Minority only if you belong to that college's minority community. Run the predictor once for each seat type you can use. Seats moved from one list to another after a round are not shown.",
    },
  ],
  links: [
    { label: "MAH MBA CET exam guide", to: "/mba-entrance-exams/mah-mba-cet" },
    { label: "CAT college predictor", to: "/cat-college-predictor" },
    { label: "MBA colleges in Pune", to: "/mba-colleges-in/pune" },
    { label: "MBA counselling", to: "/mba-counselling" },
  ],
};

export const XAT: ExamPredictorConfig = {
  slug: "xat",
  exam: "XAT",
  collegesWord: "MBA colleges",
  valueLabel: "XAT percentile",
  placeholder: "e.g. 88",
  coursePlaceholder: "e.g. PGDM",
  course: "MBA",
  partnerExam: "mba",
  counselling: "each institute",
  links: [
    { label: "XAT exam guide", to: "/mba-entrance-exams/xat" },
    { label: "CMAT college predictor", to: "/cmat-college-predictor" },
    { label: "NMAT college predictor", to: "/nmat-college-predictor" },
    { label: "CAT college predictor", to: "/cat-college-predictor" },
    { label: "Compare MBA colleges", to: "/mba-colleges/compare" },
  ],
};

export const CMAT: ExamPredictorConfig = {
  slug: "cmat",
  exam: "CMAT",
  collegesWord: "MBA colleges",
  valueLabel: "CMAT percentile",
  placeholder: "e.g. 90",
  coursePlaceholder: "e.g. MMS",
  course: "MBA",
  partnerExam: "mba",
  counselling: "each institute",
  links: [
    { label: "CMAT exam guide", to: "/mba-entrance-exams/cmat" },
    { label: "XAT college predictor", to: "/xat-college-predictor" },
    { label: "NMAT college predictor", to: "/nmat-college-predictor" },
    { label: "CAT college predictor", to: "/cat-college-predictor" },
    { label: "Compare MBA colleges", to: "/mba-colleges/compare" },
  ],
};

export const NMAT: ExamPredictorConfig = {
  slug: "nmat",
  exam: "NMAT",
  collegesWord: "MBA colleges",
  valueLabel: "NMAT score",
  valueHint: "Your total score, out of 360",
  placeholder: "e.g. 235",
  coursePlaceholder: "e.g. MBA",
  course: "MBA",
  partnerExam: "mba",
  counselling: "each institute",
  links: [
    { label: "NMAT exam guide", to: "/mba-entrance-exams/nmat" },
    { label: "XAT college predictor", to: "/xat-college-predictor" },
    { label: "CMAT college predictor", to: "/cmat-college-predictor" },
    { label: "CAT college predictor", to: "/cat-college-predictor" },
    { label: "Compare MBA colleges", to: "/mba-colleges/compare" },
  ],
};

export const MAT: ExamPredictorConfig = {
  slug: "mat",
  exam: "MAT",
  collegesWord: "MBA colleges",
  valueLabel: "MAT percentile",
  placeholder: "e.g. 72",
  coursePlaceholder: "e.g. PGDM",
  course: "MBA",
  partnerExam: "mba",
  counselling: "each institute",
  links: [
    { label: "MAT exam guide", to: "/mba-entrance-exams/mat" },
    { label: "XAT college predictor", to: "/xat-college-predictor" },
    { label: "CMAT college predictor", to: "/cmat-college-predictor" },
    { label: "CAT college predictor", to: "/cat-college-predictor" },
    { label: "Compare MBA colleges", to: "/mba-colleges/compare" },
  ],
};

export const GMAT: ExamPredictorConfig = {
  slug: "gmat",
  exam: "GMAT",
  collegesWord: "MBA colleges",
  valueLabel: "GMAT score",
  placeholder: "e.g. 615",
  maxScoreLabels: { 805: "805 (current GMAT)", 800: "800 (older GMAT)" },
  coursePlaceholder: "e.g. MBA",
  course: "MBA",
  partnerExam: "mba",
  counselling: "each institute",
  links: [
    { label: "GMAT exam guide", to: "/mba-entrance-exams/gmat" },
    { label: "XAT college predictor", to: "/xat-college-predictor" },
    { label: "CMAT college predictor", to: "/cmat-college-predictor" },
    { label: "CAT college predictor", to: "/cat-college-predictor" },
    { label: "Compare MBA colleges", to: "/mba-colleges/compare" },
  ],
};

export const CUET_UG: ExamPredictorConfig = {
  slug: "cuet-ug",
  exam: "CUET UG",
  collegesWord: "colleges",
  valueLabel: "Your CUET score",
  valueHint: "Add up the papers your course counts",
  placeholder: "e.g. 780",
  maxScoreLabels: { 1000: "1000 (4 papers)", 750: "750 (3 papers)", 500: "500 (2 papers)", 250: "250 (1 paper)" },
  maxScoreHint: "250 marks for each paper your course counts",
  coursePlaceholder: "e.g. B.Com",
  course: "Undergraduate admissions",
  partnerExam: "cuetug",
  counselling: "each university",
  tableNote: "Delhi University, courses that count four papers (out of 1000).",
  extraFaqs: [
    {
      q: "Why do I have to choose a university first?",
      a: "Each university adds up a different set of CUET papers. Delhi University counts three or four papers for most courses, so its totals are out of 750 or 1000, while many BHU courses are out of 500. A total for one university can't be compared with another's cut-off.",
    },
    {
      q: "Which universities are covered?",
      a: "Delhi University, Banaras Hindu University, the University of Allahabad and the Central University of Jammu: the ones whose cut-off scores we found published for 2026. Many other universities publish only lists of selected candidates.",
    },
  ],
  links: [
    { label: "CUET UG exam guide", to: "/exams/cuet-ug" },
    { label: "CUET PG college predictor", to: "/cuet-pg-college-predictor" },
    { label: "College directory", to: "/colleges" },
  ],
};

export const CUET_PG: ExamPredictorConfig = {
  slug: "cuet-pg",
  exam: "CUET PG",
  collegesWord: "colleges",
  valueLabel: "Your CUET PG score",
  valueHint: "Out of 300, in the paper for this course",
  placeholder: "e.g. 180",
  coursePlaceholder: "e.g. Economics",
  courseRequired: true,
  seatTypeLabel: "You study at",
  seatTypes: [
    { label: "Another university", value: "Other" },
    { label: "Delhi University", value: "Delhi University" },
    { label: "BHU", value: "Banaras Hindu University" },
  ],
  course: "Postgraduate admissions",
  partnerExam: "cuetpg",
  counselling: "each university",
  tableNote: "Delhi University, the merit list open to all candidates.",
  extraFaqs: [
    {
      q: "Why does it ask where I study now?",
      a: "Delhi University and BHU keep separate merit lists for their own students, with different cut-offs. Your answer decides which lists you are compared with.",
    },
    {
      q: "Which universities are covered?",
      a: "Delhi University, Banaras Hindu University and the Central University of Jammu: the ones whose CUET PG cut-off scores we found published for 2026.",
    },
  ],
  links: [
    { label: "CUET PG exam guide", to: "/exams/cuet-pg" },
    { label: "CUET UG college predictor", to: "/cuet-ug-college-predictor" },
    { label: "College directory", to: "/colleges" },
  ],
};
