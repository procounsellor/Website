import { useState } from "react";
import { Link } from "react-router-dom";
import {
  communityErrorMessage,
  httpStatus,
  useCollegeReviews,
  useMyReviews,
  type PublicReview,
  type ReviewAggregate,
} from "@/api/mbaCollegeCommunity";
import { Section } from "@/components/mba-public/MbaPublicUi";
import { useClientReady } from "@/lib/clientReady";
import { useOpenLogin, useSignedIn } from "@/lib/loginGate";
import { isMbaStudentRole, useAuthStore } from "@/store/AuthStore";
import { PendingNotice, Stars, StatusBadge, secondaryButton, primaryButton } from "./CommunityUi";
import { shortDate } from "./communityFormat";
import ReviewForm from "./ReviewForm";
import { RATING_LABELS } from "./communityFormat";

const PAGE = 10;
const MAX = 100;

function AggregateSummary({ aggregate }: { aggregate: ReviewAggregate }) {
  const a = aggregate.averages;
  if (!a || aggregate.count <= 0) return null;
  const rows: { label: string; value: number; note?: string }[] = [
    { label: RATING_LABELS.placements, value: a.placements },
    { label: RATING_LABELS.faculty, value: a.faculty },
    { label: RATING_LABELS.infrastructure, value: a.infrastructure },
    ...(a.hostel !== null && aggregate.hostelCount > 0
      ? [{ label: RATING_LABELS.hostel, value: a.hostel, note: `${aggregate.hostelCount} rated` }]
      : []),
    { label: RATING_LABELS.roi, value: a.roi },
  ];
  return (
    <div data-testid="review-aggregate" className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-[180px_1fr] sm:p-6">
      <div>
        <p className="font-[Poppins] text-[34px] font-semibold leading-none text-slate-900">{a.overall.toFixed(1)}</p>
        <div className="mt-2">
          <Stars value={a.overall} size={16} />
        </div>
        <p className="mt-2 text-[12.5px] text-slate-600">
          From {aggregate.count} verified student {aggregate.count === 1 ? "review" : "reviews"}
        </p>
      </div>
      <dl className="space-y-2">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[150px_1fr_40px] items-center gap-3 text-[13px]">
            <dt className="text-slate-700">
              {r.label}
              {r.note && <span className="block text-[11.5px] text-slate-500">{r.note}</span>}
            </dt>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
              <div className="h-full rounded-full bg-amber-400" style={{ width: `${(r.value / 5) * 100}%` }} />
            </div>
            <dd className="text-right font-semibold text-slate-800">{r.value.toFixed(1)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function ReviewCard({ review }: { review: PublicReview }) {
  const who = review.relationship === "alumnus" ? `Alumnus, ${review.graduationYear}` : `Current student, graduating ${review.graduationYear}`;
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-[Poppins] text-[15.5px] font-semibold text-slate-900">{review.title}</h3>
        <Stars value={review.ratings.overall} />
      </div>
      <p className="mt-1 text-[12.5px] text-slate-500">
        {review.authorName} · {who} · {review.programme}
        {review.batch ? ` (${review.batch})` : ""} · {shortDate(review.publishedAt)}
      </p>
      <p className="mt-3 whitespace-pre-line text-[14px] leading-7 text-slate-700">{review.text}</p>
      {(review.pros || review.cons) && (
        <div className="mt-3 grid gap-3 text-[13.5px] leading-6 sm:grid-cols-2">
          {review.pros && (
            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-900">
              <p className="font-semibold">Pros</p>
              <p className="whitespace-pre-line">{review.pros}</p>
            </div>
          )}
          {review.cons && (
            <div className="rounded-xl bg-rose-50 p-3 text-rose-900">
              <p className="font-semibold">Cons</p>
              <p className="whitespace-pre-line">{review.cons}</p>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

interface Props {
  slug: string;
  /** Short name for headings, e.g. "IIM Ahmedabad". */
  shortName: string;
  programmes?: string[];
}

/**
 * Pre-moderated student reviews of one college. The reviews are fetched only
 * after the page has hydrated in a real browser, so the prerendered HTML holds
 * the heading and a placeholder, never a review. No schema.org rating markup.
 */
export default function CollegeReviews({ slug, shortName, programmes }: Props) {
  const ready = useClientReady();
  const signedIn = useSignedIn();
  const role = useAuthStore((s) => s.role);
  const openLogin = useOpenLogin("mba_college_review");
  const [limit, setLimit] = useState(PAGE);
  const [formOpen, setFormOpen] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const reviews = useCollegeReviews(slug, limit, ready);
  const mine = useMyReviews(ready && signedIn);
  const myReview = mine.data?.reviews.find((r) => r.collegeSlug === slug) ?? null;
  const notListed = httpStatus(reviews.error) === 404;

  let body: React.ReactNode;
  if (!ready || reviews.isPending) {
    body = <p className="text-[13.5px] text-slate-500">Loading student reviews…</p>;
  } else if (reviews.isError && !reviews.data) {
    body = (
      <p className="text-[13.5px] text-slate-600">
        {notListed ? `Reviews are not open for ${shortName} yet.` : communityErrorMessage(reviews.error, "Reviews could not be loaded. Please try again later.")}
      </p>
    );
  } else if (!reviews.data || reviews.data.aggregate.count <= 0 || reviews.data.reviews.length === 0) {
    body = (
      <div data-testid="reviews-empty" className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-[14px] leading-6 text-slate-700">
        No reviews yet — be the first verified student to review {shortName}.
      </div>
    );
  } else {
    const d = reviews.data;
    body = (
      <div className="space-y-4">
        <AggregateSummary aggregate={d.aggregate} />
        {d.reviews.map((r) => (
          <ReviewCard key={r.id} review={r} />
        ))}
        {d.reviews.length < d.total && limit < MAX && (
          <button type="button" className={secondaryButton} disabled={reviews.isFetching} onClick={() => setLimit((l) => Math.min(MAX, l + PAGE))}>
            {reviews.isFetching ? "Loading…" : "Show more reviews"}
          </button>
        )}
      </div>
    );
  }

  let write: React.ReactNode = null;
  if (!notListed) {
    if (justSubmitted) {
      write = (
        <PendingNotice what="review">
          {isMbaStudentRole(role) && (
            <>
              Track it in{" "}
              <Link to="/mba/profile#my-posts" className="font-medium underline">
                your MBA profile
              </Link>
              .
            </>
          )}
        </PendingNotice>
      );
    } else if (signedIn && myReview && myReview.status !== "rejected") {
      write = (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-[13.5px] text-slate-700">
          <span>Your review of {shortName}:</span>
          <StatusBadge status={myReview.status} />
          {myReview.status === "pending" && <span className="text-slate-500">The ProCounsel team will check it soon.</span>}
        </div>
      );
    } else if (signedIn && formOpen) {
      write = (
        <ReviewForm
          collegeSlug={slug}
          collegeName={shortName}
          programmes={programmes}
          onCancel={() => setFormOpen(false)}
          onSubmitted={() => {
            setFormOpen(false);
            setJustSubmitted(true);
          }}
        />
      );
    } else {
      write = (
        <div className="space-y-2">
          {signedIn && myReview?.status === "rejected" && (
            <p className="rounded-xl bg-rose-50 p-3 text-[13px] text-rose-800">
              Your earlier review was not published{myReview.rejectionReason ? `: ${myReview.rejectionReason}` : "."} You can write it again.
            </p>
          )}
          <button type="button" className={primaryButton} onClick={() => (signedIn ? setFormOpen(true) : openLogin())}>
            Write a review
          </button>
          {!signedIn && <p className="text-[12.5px] text-slate-500">Log in with your mobile number to write a review.</p>}
        </div>
      );
    }
  }

  return (
    <Section
      id="student-reviews"
      title={`Student reviews of ${shortName}`}
      lead={<p>Written by current students and alumni, and checked by the ProCounsel team before they appear.</p>}
    >
      <div className="min-h-[96px]" aria-live="polite">
        {body}
      </div>
      <div className="mt-4">{write}</div>
    </Section>
  );
}
