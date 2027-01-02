import { TrendingUp, GraduationCap, Stethoscope, TableProperties, Globe2, Briefcase, Calculator, Scale, IndianRupee, CalendarClock } from "lucide-react";

export interface PredictorItem {
  title: string;
  exam: string;
  description: string;
  path: string;
  icon: React.ReactNode;
  accent: string;
  tint: string;
}

export const PREDICTORS: PredictorItem[] = [
  {
    title: "Study Abroad College Predictor",
    exam: "Global admissions",
    description:
      "Match your marks, budget, course and target intake with an AI-assisted country and university shortlist.",
    path: "/study-abroad/university-predictor",
    icon: <Globe2 className="h-6 w-6" />,
    accent: "#2F43F2",
    tint: "linear-gradient(135deg, #EEF1FF 0%, #FFFFFF 100%)",
  },
  {
    title: "NEET Rank Predictor",
    exam: "NEET UG",
    description:
      "Convert your expected NEET marks into an estimated All India Rank range from NEET 2025 marks-versus-rank data.",
    path: "/neet-rank-predictor",
    icon: <TrendingUp className="h-6 w-6" />,
    accent: "#059669",
    tint: "linear-gradient(135deg, #ECFDF5 0%, #FFFFFF 100%)",
  },
  {
    title: "NEET College Predictor",
    exam: "NEET UG",
    description:
      "Browse medical colleges state by state, then predict the ones your NEET rank can target \u2014 with round-wise cutoffs, seats and fees.",
    path: "/neet-college-predictor",
    icon: <Stethoscope className="h-6 w-6" />,
    accent: "#059669",
    tint: "linear-gradient(135deg, #ECFDF5 0%, #FFFFFF 100%)",
  },
  {
    title: "NEET Round-wise Cutoff Analyzer",
    exam: "NEET UG",
    description:
      "Look up round-wise closing ranks and scores for any MBBS/BDS college — AIQ & state quota, every category, 2022–2025.",
    path: "/neet-cutoffs",
    icon: <TableProperties className="h-6 w-6" />,
    accent: "#0F766E",
    tint: "linear-gradient(135deg, #F0FDFA 0%, #FFFFFF 100%)",
  },
  {
    title: "JEE Rank Predictor",
    exam: "JEE Main",
    description:
      "Estimate your JEE Main rank from your marks and benchmark your next preparation steps.",
    path: "/jee-rank-predictor",
    icon: <TrendingUp className="h-6 w-6" />,
    accent: "#2F43F2",
    tint: "linear-gradient(135deg, #EEF1FF 0%, #FFFFFF 100%)",
  },
  {
    title: "JEE College Predictor",
    exam: "JEE Main",
    description:
      "Discover the NITs, IIITs and GFTIs that match your expected JEE rank, category and home state.",
    path: "/jee-college-predictor",
    icon: <GraduationCap className="h-6 w-6" />,
    accent: "#4338CA",
    tint: "linear-gradient(135deg, #EEF2FF 0%, #FFFFFF 100%)",
  },
  {
    title: "MHT-CET College Predictor",
    exam: "MHT-CET",
    description:
      "Discover likely MHT-CET colleges from your marks, rank or percentile and plan your choices.",
    path: "/mhtcet-college-predictor",
    icon: <GraduationCap className="h-6 w-6" />,
    accent: "#0E7490",
    tint: "linear-gradient(135deg, #ECFEFF 0%, #FFFFFF 100%)",
  },
  {
    title: "JEE Advanced College Predictor",
    exam: "JEE Advanced",
    description:
      "See the IITs and branches your JEE Advanced rank reaches, from the final JoSAA round.",
    path: "/jee-advanced-college-predictor",
    icon: <GraduationCap className="h-6 w-6" />,
    accent: "#4338CA",
    tint: "linear-gradient(135deg, #EEF2FF 0%, #FFFFFF 100%)",
  },
  {
    title: "CLAT College Predictor",
    exam: "CLAT",
    description:
      "Find the National Law Universities your CLAT rank reaches, with home-state seats included.",
    path: "/clat-college-predictor",
    icon: <Scale className="h-6 w-6" />,
    accent: "#0F766E",
    tint: "linear-gradient(135deg, #F0FDFA 0%, #FFFFFF 100%)",
  },
  {
    title: "MH-CET Law College Predictor",
    exam: "MH-CET Law",
    description:
      "Match your 5-year or 3-year LLB percentile with Maharashtra law colleges, from the CAP Round I cut-offs.",
    path: "/mh-cet-law-college-predictor",
    icon: <Scale className="h-6 w-6" />,
    accent: "#0F766E",
    tint: "linear-gradient(135deg, #F0FDFA 0%, #FFFFFF 100%)",
  },
  {
    title: "CUET UG College Predictor",
    exam: "CUET UG",
    description:
      "Match your CUET UG score with Delhi University, BHU and other colleges, from the 2026 cut-offs.",
    path: "/cuet-ug-college-predictor",
    icon: <GraduationCap className="h-6 w-6" />,
    accent: "#B45309",
    tint: "linear-gradient(135deg, #FFF7ED 0%, #FFFFFF 100%)",
  },
  {
    title: "CUET PG College Predictor",
    exam: "CUET PG",
    description:
      "Match your CUET PG score with courses at Delhi University, BHU and Jammu, from the 2026 cut-offs.",
    path: "/cuet-pg-college-predictor",
    icon: <GraduationCap className="h-6 w-6" />,
    accent: "#B45309",
    tint: "linear-gradient(135deg, #FFF7ED 0%, #FFFFFF 100%)",
  },
  {
    title: "XAT College Predictor",
    exam: "XAT",
    description:
      "See the B-schools whose published XAT cut-off your percentile meets, XLRI included.",
    path: "/xat-college-predictor",
    icon: <Briefcase className="h-6 w-6" />,
    accent: "#7B1FA2",
    tint: "linear-gradient(135deg, #F7EEFB 0%, #FFFFFF 100%)",
  },
  {
    title: "CMAT College Predictor",
    exam: "CMAT",
    description:
      "Match your CMAT percentile with Maharashtra's All India MBA seats and other B-schools.",
    path: "/cmat-college-predictor",
    icon: <Briefcase className="h-6 w-6" />,
    accent: "#7B1FA2",
    tint: "linear-gradient(135deg, #F7EEFB 0%, #FFFFFF 100%)",
  },
  {
    title: "NMAT College Predictor",
    exam: "NMAT",
    description:
      "Check your NMAT score against the cut-offs B-schools have published.",
    path: "/nmat-college-predictor",
    icon: <Briefcase className="h-6 w-6" />,
    accent: "#7B1FA2",
    tint: "linear-gradient(135deg, #F7EEFB 0%, #FFFFFF 100%)",
  },
  {
    title: "MAT College Predictor",
    exam: "MAT",
    description:
      "Check your MAT percentile against the cut-offs B-schools have published.",
    path: "/mat-college-predictor",
    icon: <Briefcase className="h-6 w-6" />,
    accent: "#7B1FA2",
    tint: "linear-gradient(135deg, #F7EEFB 0%, #FFFFFF 100%)",
  },
  {
    title: "GMAT College Predictor",
    exam: "GMAT",
    description:
      "Check your GMAT score against the cut-offs Indian B-schools have published.",
    path: "/gmat-college-predictor",
    icon: <Briefcase className="h-6 w-6" />,
    accent: "#7B1FA2",
    tint: "linear-gradient(135deg, #F7EEFB 0%, #FFFFFF 100%)",
  },
  {
    title: "MAH MBA CET College Predictor",
    exam: "MAH MBA CET",
    description:
      "Match your percentile with Maharashtra MBA and MMS colleges, from the CAP Round I cut-offs.",
    path: "/mah-mba-cet-college-predictor",
    icon: <Briefcase className="h-6 w-6" />,
    accent: "#7B1FA2",
    tint: "linear-gradient(135deg, #F7EEFB 0%, #FFFFFF 100%)",
  },
  {
    title: "CAT Percentile Predictor",
    exam: "CAT / MBA",
    description:
      "Enter your expected VARC, DILR and QA scores to estimate your overall and sectional CAT 2026 percentile range.",
    path: "/cat-percentile-predictor",
    icon: <TrendingUp className="h-6 w-6" />,
    accent: "#7B1FA2",
    tint: "linear-gradient(135deg, #F7EEFB 0%, #FFFFFF 100%)",
  },
  {
    title: "IIM Call Predictor",
    exam: "CAT / MBA",
    description:
      "Check each IIM's official CAT 2026 minimums and estimate your shortlisting composite from that IIM's own formula.",
    path: "/iim-call-predictor",
    icon: <Briefcase className="h-6 w-6" />,
    accent: "#7B1FA2",
    tint: "linear-gradient(135deg, #F7EEFB 0%, #FFFFFF 100%)",
  },
  {
    title: "CAT College Predictor",
    exam: "CAT / MBA",
    description:
      "Enter your CAT percentile and see which MBA colleges you can target, based on published cut-offs.",
    path: "/cat-college-predictor",
    icon: <Briefcase className="h-6 w-6" />,
    accent: "#7B1FA2",
    tint: "linear-gradient(135deg, #F7EEFB 0%, #FFFFFF 100%)",
  },
  {
    title: "CAT Score Calculator",
    exam: "CAT / MBA",
    description:
      "Enter your correct and wrong answers per section to get your CAT raw score on the official marking scheme.",
    path: "/cat-score-calculator",
    icon: <Calculator className="h-6 w-6" />,
    accent: "#7B1FA2",
    tint: "linear-gradient(135deg, #F7EEFB 0%, #FFFFFF 100%)",
  },
  {
    title: "Compare MBA Colleges",
    exam: "CAT / MBA",
    description:
      "Put up to five IIMs and B-schools side by side: fees, median salaries, CAT figures and NIRF rank, from official sources.",
    path: "/mba-colleges/compare",
    icon: <Scale className="h-6 w-6" />,
    accent: "#7B1FA2",
    tint: "linear-gradient(135deg, #F7EEFB 0%, #FFFFFF 100%)",
  },
  {
    title: "MBA Fees & ROI Calculator",
    exam: "CAT / MBA",
    description:
      "Start from an institute's official fee and median salary, add your loan, and see the EMI, total cost and payback.",
    path: "/mba-fees-roi-calculator",
    icon: <IndianRupee className="h-6 w-6" />,
    accent: "#7B1FA2",
    tint: "linear-gradient(135deg, #F7EEFB 0%, #FFFFFF 100%)",
  },
  {
    title: "MBA Admission Deadlines",
    exam: "CAT / MBA",
    description:
      "Every official 2027-intake application deadline and exam date we track, filterable by exam, with calendar export.",
    path: "/mba-admission-deadlines",
    icon: <CalendarClock className="h-6 w-6" />,
    accent: "#7B1FA2",
    tint: "linear-gradient(135deg, #F7EEFB 0%, #FFFFFF 100%)",
  },
];
