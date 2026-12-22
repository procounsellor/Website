import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { procounselApi } from "@/api/procounselApi";

/**
 * Student reviews of MBA colleges and public college / exam Q&A.
 * Contract: procounsel-neet-api/docs/mba-api.md → "College reviews and Q&A".
 *
 * Everything is pre-moderated by the ProCounsel team: a submission is saved
 * "pending" and the public endpoints return approved items only. Nothing is
 * seeded or invented — with no approved review the aggregate is count 0 and
 * averages null, and the website then shows an honest empty state.
 *
 * The public reads are fetched only in a real browser after the page has
 * hydrated (see CollegeReviews / QnaSection), so prerendered HTML never holds
 * student-written content. No schema.org Review / AggregateRating markup is
 * emitted for it.
 */

/**
 * Feature flag: the reviews and Q&A sections render only when the build sets
 * VITE_MBA_COMMUNITY_ENABLED=true (default off, documented in .env.example).
 * Read at render time so tests can stub it.
 */
export function mbaCommunityEnabled(): boolean {
  return import.meta.env.VITE_MBA_COMMUNITY_ENABLED === "true";
}

const MBA = "/mba";
const q = encodeURIComponent;

// ── Types (copied from the contract) ─────────────────────────────────────────
export type UgcStatus = "pending" | "approved" | "rejected";
export type Relationship = "current_student" | "alumnus";
export type Rating = 1 | 2 | 3 | 4 | 5;
export type RatingKey = "overall" | "placements" | "faculty" | "infrastructure" | "hostel" | "roi";

export interface Ratings {
  overall: Rating;
  placements: Rating;
  faculty: Rating;
  infrastructure: Rating;
  /** null = no hostel / not used. */
  hostel: Rating | null;
  roi: Rating;
}

export interface PublicReview {
  id: string;
  /** "Verified student" or initials ("A. K."). */
  authorName: string;
  relationship: Relationship;
  programme: string;
  batch: string | null;
  graduationYear: number;
  ratings: Ratings;
  title: string;
  text: string;
  pros: string | null;
  cons: string | null;
  publishedAt: string;
}

export interface ReviewAggregate {
  count: number;
  /** null when count is 0. */
  averages: {
    overall: number;
    placements: number;
    faculty: number;
    infrastructure: number;
    hostel: number | null;
    roi: number;
  } | null;
  hostelCount: number;
  distribution: Record<"1" | "2" | "3" | "4" | "5", number>;
}

export interface CollegeReviewsResponse {
  collegeSlug: string;
  collegeName: string;
  aggregate: ReviewAggregate;
  reviews: PublicReview[];
  total: number;
}

export interface PublicAnswer {
  id: string;
  by: "student" | "staff";
  /** Staff: "ProCounsel team". */
  authorName: string;
  text: string;
  publishedAt: string;
}

export interface PublicQuestion {
  id: string;
  topic: "college" | "exam";
  collegeSlug: string | null;
  examId: string | null;
  text: string;
  authorName: string;
  publishedAt: string;
  /** Approved only; staff first, then oldest. */
  answers: PublicAnswer[];
}

export interface QnaResponse {
  target: { topic: "college" | "exam"; id: string; name: string };
  questions: PublicQuestion[];
  total: number;
}

export interface ReviewInput {
  collegeSlug: string;
  programme: string;
  batch?: string;
  graduationYear: number;
  relationship: Relationship;
  ratings: Ratings;
  title: string;
  text: string;
  pros?: string;
  cons?: string;
  consentToPublish: true;
  showInitials?: boolean;
}

export interface MyReview {
  id: string;
  collegeSlug: string;
  collegeName: string;
  status: UgcStatus;
  rejectionReason: string | null;
  programme: string;
  batch: string | null;
  graduationYear: number;
  relationship: Relationship;
  ratings: Ratings;
  title: string;
  text: string;
  pros: string | null;
  cons: string | null;
  showInitials: boolean;
  publicName: string;
  createdAt: string;
  updatedAt: string | null;
}

export interface MyQuestion {
  id: string;
  topic: "college" | "exam";
  collegeSlug: string | null;
  examId: string | null;
  targetName: string;
  text: string;
  status: UgcStatus;
  rejectionReason: string | null;
  showInitials: boolean;
  publicName: string;
  createdAt: string;
  updatedAt: string | null;
}

export interface MyAnswer {
  id: string;
  questionId: string;
  /** null when the question was withdrawn. */
  questionText: string | null;
  text: string;
  status: UgcStatus;
  rejectionReason: string | null;
  showInitials: boolean;
  publicName: string;
  createdAt: string;
  updatedAt: string | null;
}

/** A Q&A target: a college page or an exam page. */
export type QnaTarget = { collegeSlug: string; examId?: undefined } | { examId: CommunityExamId; collegeSlug?: undefined };

/** Exam ids the API accepts for exam Q&A. */
export const COMMUNITY_EXAM_IDS = ["cat", "xat", "snap", "nmat", "cmat", "mat", "gmat", "mah-mba-cet"] as const;
export type CommunityExamId = (typeof COMMUNITY_EXAM_IDS)[number];

// ── Limits (same as the API's validation) ────────────────────────────────────
export const REVIEW_LIMITS = {
  programme: { min: 2, max: 120 },
  batch: { max: 20 },
  title: { min: 10, max: 120 },
  text: { min: 150, max: 5000 },
  pros: { max: 1000 },
  earliestYear: 1980,
} as const;
export const QUESTION_LIMITS = { min: 15, max: 600 } as const;
export const ANSWER_LIMITS = { min: 10, max: 3000 } as const;
export const BATCH_RE = /^\d{4}(-\d{2,4})?$/;

/** What the student agrees to; the API stores its own copy of this wording with the review. */
export const REVIEW_CONSENT_TEXT =
  "I confirm this review is my own honest experience, and I agree that ProCounsel may publish it after moderation without my name, phone number or e-mail.";

// ── Fetchers ─────────────────────────────────────────────────────────────────
export const fetchCollegeReviews = (slug: string, limit = 10, offset = 0) =>
  procounselApi
    .get<CollegeReviewsResponse>(`${MBA}/public/colleges/${q(slug)}/reviews`, { params: { limit, offset } })
    .then((r) => r.data);

export const fetchQuestions = (target: QnaTarget, limit = 10, offset = 0) =>
  procounselApi
    .get<QnaResponse>(
      target.collegeSlug ? `${MBA}/public/colleges/${q(target.collegeSlug)}/questions` : `${MBA}/public/exams/${q(target.examId!)}/questions`,
      { params: { limit, offset } },
    )
    .then((r) => r.data);

export const submitReview = (body: ReviewInput) => procounselApi.post<MyReview>(`${MBA}/reviews`, body).then((r) => r.data);
export const fetchMyReviews = () =>
  procounselApi.get<{ reviews: MyReview[]; consentText: string }>(`${MBA}/me/reviews`).then((r) => r.data);
export const withdrawReview = (slug: string) => procounselApi.delete(`${MBA}/me/reviews/${q(slug)}`).then(() => undefined);

export const askQuestion = (body: QnaTarget & { text: string; showInitials?: boolean }) =>
  procounselApi.post<MyQuestion>(`${MBA}/qna/questions`, body).then((r) => r.data);
export const answerQuestion = (questionId: string, body: { text: string; showInitials?: boolean }) =>
  procounselApi.post<MyAnswer>(`${MBA}/qna/questions/${q(questionId)}/answers`, body).then((r) => r.data);
export const fetchMyQna = () =>
  procounselApi.get<{ questions: MyQuestion[]; answers: MyAnswer[] }>(`${MBA}/me/qna`).then((r) => r.data);
export const withdrawQuestion = (id: string) => procounselApi.delete(`${MBA}/me/qna/questions/${q(id)}`).then(() => undefined);
export const withdrawAnswer = (id: string) => procounselApi.delete(`${MBA}/me/qna/answers/${q(id)}`).then(() => undefined);

// ── Errors ───────────────────────────────────────────────────────────────────
/** A readable message: FastAPI sends a string detail, or a list of field errors for 422. */
export function communityErrorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const detail = (err.response?.data as { detail?: unknown } | undefined)?.detail;
    if (status === 401) return "Your login has expired. Please log in again.";
    if (status === 403) return "Reviews and questions can be posted from a student account only.";
    if (status === 429) return "You have posted a lot today. Please try again later.";
    if (typeof detail === "string" && detail.trim()) return detail;
    if (Array.isArray(detail) && detail.length) {
      const first = detail[0] as { msg?: unknown };
      if (typeof first?.msg === "string") return `Please check your entry: ${first.msg.replace(/^Value error, /, "")}.`;
    }
    if (!err.response) return "Could not reach the server. Check your connection and try again.";
  }
  return fallback;
}

export const httpStatus = (err: unknown): number | null => (axios.isAxiosError(err) ? (err.response?.status ?? null) : null);

// ── React Query hooks ────────────────────────────────────────────────────────
/** Under ["mba", …] so "Delete my MBA data" drops these caches too. */
export const communityKeys = {
  all: ["mba", "community"] as const,
  reviews: (slug: string, limit: number) => ["mba", "community", "reviews", slug, limit] as const,
  questions: (target: QnaTarget, limit: number) =>
    ["mba", "community", "questions", target.collegeSlug ? `college:${target.collegeSlug}` : `exam:${target.examId}`, limit] as const,
  myReviews: ["mba", "community", "me", "reviews"] as const,
  myQna: ["mba", "community", "me", "qna"] as const,
};

const PUBLIC_STALE = 5 * 60_000; // the API caches public reads for 5 minutes

/** `enabled` must stay false until the page has hydrated in a real browser. */
export function useCollegeReviews(slug: string, limit: number, enabled: boolean) {
  return useQuery({
    queryKey: communityKeys.reviews(slug, limit),
    queryFn: () => fetchCollegeReviews(slug, limit),
    enabled,
    staleTime: PUBLIC_STALE,
    retry: 1,
    placeholderData: (prev) => prev,
  });
}

export function useQuestions(target: QnaTarget, limit: number, enabled: boolean) {
  return useQuery({
    queryKey: communityKeys.questions(target, limit),
    queryFn: () => fetchQuestions(target, limit),
    enabled,
    staleTime: PUBLIC_STALE,
    retry: 1,
    placeholderData: (prev) => prev,
  });
}

export function useMyReviews(enabled: boolean) {
  return useQuery({ queryKey: communityKeys.myReviews, queryFn: fetchMyReviews, enabled, retry: false, staleTime: 30_000 });
}

export function useMyQna(enabled: boolean) {
  return useQuery({ queryKey: communityKeys.myQna, queryFn: fetchMyQna, enabled, retry: false, staleTime: 30_000 });
}

export function useSubmitReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: submitReview,
    onSuccess: () => qc.invalidateQueries({ queryKey: communityKeys.myReviews }),
  });
}

export function useAskQuestion() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: askQuestion, onSuccess: () => qc.invalidateQueries({ queryKey: communityKeys.myQna }) });
}

export function useAnswerQuestion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ questionId, text, showInitials }: { questionId: string; text: string; showInitials?: boolean }) =>
      answerQuestion(questionId, { text, showInitials }),
    onSuccess: () => qc.invalidateQueries({ queryKey: communityKeys.myQna }),
  });
}

export function useWithdrawReview() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: withdrawReview, onSuccess: () => qc.invalidateQueries({ queryKey: communityKeys.myReviews }) });
}

export function useWithdrawQna() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, id }: { kind: "question" | "answer"; id: string }) =>
      kind === "question" ? withdrawQuestion(id) : withdrawAnswer(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: communityKeys.myQna }),
  });
}
