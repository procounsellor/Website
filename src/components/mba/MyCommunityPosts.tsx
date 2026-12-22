import { useState } from "react";
import { Link } from "react-router-dom";
import {
  communityErrorMessage,
  mbaCommunityEnabled,
  useMyQna,
  useMyReviews,
  useWithdrawQna,
  useWithdrawReview,
  type UgcStatus,
} from "@/api/mbaCollegeCommunity";
import { StatusBadge } from "@/components/mba-public/community/CommunityUi";
import { shortDate } from "@/components/mba-public/community/communityFormat";

/** Two clicks to withdraw: "Withdraw" → "Yes, withdraw". */
function WithdrawButton({ onConfirm, pending }: { onConfirm: () => void; pending: boolean }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      className="cursor-pointer font-[Poppins] text-[12.5px] font-semibold text-rose-700 hover:underline disabled:opacity-50"
    >
      {pending ? "Withdrawing…" : armed ? "Yes, withdraw" : "Withdraw"}
    </button>
  );
}

function Row({
  title,
  meta,
  status,
  reason,
  children,
}: {
  title: React.ReactNode;
  meta: string;
  status: UgcStatus;
  reason: string | null;
  children: React.ReactNode;
}) {
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="line-clamp-3 font-[Poppins] text-[14px] font-semibold text-[var(--ink)]">{title}</p>
        <StatusBadge status={status} />
      </div>
      <p className="mt-0.5 font-[Poppins] text-[12.5px] text-[var(--neutral-500)]">{meta}</p>
      {status === "rejected" && reason && (
        <p className="mt-1 font-[Poppins] text-[12.5px] text-rose-700">Reason: {reason}</p>
      )}
      <div className="mt-1">{children}</div>
    </li>
  );
}

/**
 * "Your reviews and questions" on /mba/profile: every college review, question
 * and answer the student sent, with its moderation status (and the reason when
 * it was not published). Hidden unless VITE_MBA_COMMUNITY_ENABLED=true.
 */
export default function MyCommunityPosts() {
  const enabled = mbaCommunityEnabled();
  const reviews = useMyReviews(enabled);
  const qna = useMyQna(enabled);
  const withdrawReview = useWithdrawReview();
  const withdrawQna = useWithdrawQna();
  if (!enabled) return null;

  const loading = reviews.isPending || qna.isPending;
  const failed = reviews.isError || qna.isError;
  const myReviews = reviews.data?.reviews ?? [];
  const questions = qna.data?.questions ?? [];
  const answers = qna.data?.answers ?? [];
  const empty = !loading && !failed && myReviews.length + questions.length + answers.length === 0;
  const actionError = withdrawReview.isError
    ? communityErrorMessage(withdrawReview.error)
    : withdrawQna.isError
      ? communityErrorMessage(withdrawQna.error)
      : null;

  return (
    <section id="my-posts" className="ss-panel scroll-mt-24 p-5 md:p-7" aria-labelledby="my-posts-title">
      <h2 id="my-posts-title" className="ss-display text-[18px] text-[var(--ink)]">
        Your reviews and questions
      </h2>
      <p className="mt-1 font-[Poppins] text-[13px] leading-relaxed text-[var(--neutral-500)]">
        The ProCounsel team checks every college review, question and answer before it is published.
      </p>

      {loading && <p className="mt-4 font-[Poppins] text-[13px] text-[var(--neutral-500)]">Loading…</p>}
      {failed && (
        <p className="mt-4 font-[Poppins] text-[13px] text-rose-700">
          {communityErrorMessage(reviews.error ?? qna.error, "Your posts could not be loaded. Please try again later.")}
        </p>
      )}
      {actionError && <p className="mt-3 font-[Poppins] text-[13px] text-rose-700">{actionError}</p>}
      {empty && (
        <p className="mt-4 font-[Poppins] text-[13px] text-[var(--neutral-500)]">
          Nothing yet. You can review your college or ask a question on any{" "}
          <Link to="/mba-colleges" className="font-semibold text-[var(--brand,#2F43F2)] underline">
            MBA college page
          </Link>
          .
        </p>
      )}

      {myReviews.length > 0 && (
        <>
          <h3 className="mt-5 font-[Poppins] text-[14px] font-bold text-[var(--ink)]">College reviews</h3>
          <ul className="divide-y divide-slate-100">
            {myReviews.map((r) => (
              <Row key={r.id} title={r.title} meta={`${r.collegeName} · sent ${shortDate(r.createdAt)} · shown as ${r.publicName}`} status={r.status} reason={r.rejectionReason}>
                <WithdrawButton pending={withdrawReview.isPending && withdrawReview.variables === r.collegeSlug} onConfirm={() => withdrawReview.mutate(r.collegeSlug)} />
              </Row>
            ))}
          </ul>
        </>
      )}

      {questions.length > 0 && (
        <>
          <h3 className="mt-5 font-[Poppins] text-[14px] font-bold text-[var(--ink)]">Questions</h3>
          <ul className="divide-y divide-slate-100">
            {questions.map((qn) => (
              <Row key={qn.id} title={qn.text} meta={`${qn.targetName} · sent ${shortDate(qn.createdAt)}`} status={qn.status} reason={qn.rejectionReason}>
                <WithdrawButton
                  pending={withdrawQna.isPending && withdrawQna.variables?.id === qn.id}
                  onConfirm={() => withdrawQna.mutate({ kind: "question", id: qn.id })}
                />
              </Row>
            ))}
          </ul>
        </>
      )}

      {answers.length > 0 && (
        <>
          <h3 className="mt-5 font-[Poppins] text-[14px] font-bold text-[var(--ink)]">Answers</h3>
          <ul className="divide-y divide-slate-100">
            {answers.map((a) => (
              <Row
                key={a.id}
                title={a.text}
                meta={`${a.questionText ? `On: ${a.questionText}` : "The question was withdrawn"} · sent ${shortDate(a.createdAt)}`}
                status={a.status}
                reason={a.rejectionReason}
              >
                <WithdrawButton
                  pending={withdrawQna.isPending && withdrawQna.variables?.id === a.id}
                  onConfirm={() => withdrawQna.mutate({ kind: "answer", id: a.id })}
                />
              </Row>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
