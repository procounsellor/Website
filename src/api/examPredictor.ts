import { NEET_API_URL } from "@/api/neetApiBase";

/** College predictors for every exam with published cut-offs, served by procounsel-neet-api. */

export type CutoffMetric = "rank" | "percentile" | "score";

export interface ExamPredictRequest {
  value: number;
  max_score?: number;
  category: string;
  course?: string;
  /** Home state, for exams with seats kept for a state's own students. */
  quota?: string;
  gender?: "Female" | "Male";
  /** CUET: the university applied to. */
  university?: string;
  limit?: number;
}

export interface ExamCourse {
  course: string;
  quota: string | null;
  gender: string | null;
  cutoff: number;
  maxScore: number | null;
  kind: "closing" | "minimum";
  note: string | null;
  chance: string;
  year: string;
  round: string | null;
  sourceUrl: string;
}

export interface ExamCollege {
  college: string;
  city: string | null;
  state: string | null;
  chance: string;
  cutoff: number;
  courses: ExamCourse[];
}

export interface ExamPrediction {
  metric: CutoffMetric;
  year: string;
  round: string | null;
  total: number;
  colleges: ExamCollege[];
}

const TIMEOUT_MS = 15_000;

async function ask(url: string, body: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function predictExamColleges(exam: string, request: ExamPredictRequest): Promise<ExamPrediction> {
  const url = `${NEET_API_URL}/api/v1/exam-predictors/${exam}/predict`;
  const body = JSON.stringify(request);
  // One retry: a cold start can time out or answer 5xx.
  let response = await ask(url, body).catch(() => null);
  // A second network failure throws a browser message ("Failed to fetch", "signal is aborted…"): never show it.
  // An empty message makes the page show its own "your details are still here, try again" line.
  if (!response || response.status >= 500) response = await ask(url, body).catch(() => null);
  if (!response) throw new Error("");
  if (!response.ok) {
    const detail = (await response.json().catch(() => ({})))?.detail;
    throw new Error(typeof detail === "string" ? detail : "");
  }
  return response.json();
}
