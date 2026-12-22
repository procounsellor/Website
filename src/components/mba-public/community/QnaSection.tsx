import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck } from "lucide-react";
import {
  ANSWER_LIMITS,
  QUESTION_LIMITS,
  communityErrorMessage,
  httpStatus,
  useAnswerQuestion,
  useAskQuestion,
  useQuestions,
  type PublicQuestion,
  type QnaTarget,
} from "@/api/mbaCollegeCommunity";
import { Section } from "@/components/mba-public/MbaPublicUi";
import { trackEvent } from "@/lib/analytics";
import { useClientReady } from "@/lib/clientReady";
import { useOpenLogin, useSignedIn } from "@/lib/loginGate";
import { isMbaStudentRole, useAuthStore } from "@/store/AuthStore";
import { LengthHint, ModerationNote, NameChoice, PendingNotice, inputClass, primaryButton, secondaryButton } from "./CommunityUi";
import { shortDate } from "./communityFormat";

const PAGE = 10;
const MAX = 100;

const targetKey = (t: QnaTarget) => (t.collegeSlug ? `college:${t.collegeSlug}` : `exam:${t.examId}`);

function TrackLink() {
  const role = useAuthStore((s) => s.role);
  if (!isMbaStudentRole(role)) return null;
  return (
    <>
      Track it in{" "}
      <Link to="/mba/profile#my-posts" className="font-medium underline">
        your MBA profile
      </Link>
      .
    </>
  );
}

/** A text box + name choice + moderation note, shared by "Ask" and "Answer". */
function PostForm({
  label,
  placeholder,
  limits,
  pending,
  error,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  label: string;
  placeholder: string;
  limits: { min: number; max: number };
  pending: boolean;
  error: string | null;
  submitLabel: string;
  onSubmit: (text: string, showInitials: boolean) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const [showInitials, setShowInitials] = useState(false);
  const len = text.trim().length;
  const ok = len >= limits.min && len <= limits.max;
  return (
    <form
      className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onSubmit(text.trim(), showInitials);
      }}
    >
      <div>
        <label htmlFor={`${id}-text`} className="text-[13px] font-semibold text-slate-800">
          {label}
        </label>
        <textarea
          id={`${id}-text`}
          className={`${inputClass} mt-1 min-h-[90px]`}
          value={text}
          maxLength={limits.max}
          placeholder={placeholder}
          aria-describedby={`${id}-hint`}
          onChange={(e) => setText(e.target.value)}
        />
        <LengthHint id={`${id}-hint`} length={len} min={limits.min} max={limits.max} />
      </div>
      <NameChoice name={`${id}-name`} value={showInitials} onChange={setShowInitials} />
      <ModerationNote />
      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 p-3 text-[13px] text-rose-800">
          {error}
        </p>
      )}
      <div className="flex items-center gap-3">
        <button type="submit" className={primaryButton} disabled={!ok || pending}>
          {pending ? "Sending…" : submitLabel}
        </button>
        <button type="button" onClick={onCancel} className="text-[13.5px] font-medium text-slate-600 underline">
          Cancel
        </button>
      </div>
    </form>
  );
}

function QuestionItem({ question, target, signedIn, openLogin }: { question: PublicQuestion; target: QnaTarget; signedIn: boolean; openLogin: () => void }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const answer = useAnswerQuestion();
  const error = answer.isError
    ? httpStatus(answer.error) === 409
      ? "You have already answered this question."
      : communityErrorMessage(answer.error)
    : null;
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="text-[15px] font-semibold leading-6 text-slate-900">{question.text}</h3>
      <p className="mt-1 text-[12.5px] text-slate-500">
        Asked by {question.authorName} · {shortDate(question.publishedAt)}
      </p>
      {question.answers.length > 0 ? (
        <ul className="mt-3 space-y-3 border-l-2 border-slate-100 pl-4">
          {question.answers.map((a) => (
            <li key={a.id}>
              <p className="flex flex-wrap items-center gap-2 text-[12.5px] text-slate-500">
                {a.by === "staff" ? (
                  <span data-testid="staff-badge" className="inline-flex items-center gap-1 rounded-full bg-[#2F43F2]/10 px-2 py-0.5 text-[11.5px] font-semibold text-[#2F43F2]">
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
                    ProCounsel team
                  </span>
                ) : (
                  <span>{a.authorName}</span>
                )}
                <span>· {shortDate(a.publishedAt)}</span>
              </p>
              <p className="mt-1 whitespace-pre-line text-[14px] leading-7 text-slate-700">{a.text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[13px] text-slate-500">No answers yet.</p>
      )}
      <div className="mt-3">
        {sent ? (
          <PendingNotice what="answer">
            <TrackLink />
          </PendingNotice>
        ) : signedIn && open ? (
          <PostForm
            label="Your answer"
            placeholder="Share what you know first-hand."
            limits={ANSWER_LIMITS}
            pending={answer.isPending}
            error={error}
            submitLabel="Submit answer"
            onCancel={() => setOpen(false)}
            onSubmit={(text, showInitials) =>
              answer.mutate(
                { questionId: question.id, text, showInitials },
                {
                  onSuccess: () => {
                    trackEvent("mba_community_post", { kind: "answer", target: targetKey(target) });
                    setSent(true);
                  },
                },
              )
            }
          />
        ) : (
          <button type="button" className="text-[13.5px] font-semibold text-[#2F43F2] hover:underline" onClick={() => (signedIn ? setOpen(true) : openLogin())}>
            Answer
          </button>
        )}
      </div>
    </article>
  );
}

interface Props {
  target: QnaTarget;
  /** Name for headings: "IIM Ahmedabad", "CAT". */
  name: string;
  id?: string;
}

/**
 * Public, pre-moderated questions and answers for a college or an exam.
 * Fetched after hydration only (never in the prerendered HTML); asking and
 * answering need a login.
 */
export default function QnaSection({ target, name, id = "questions-answers" }: Props) {
  const ready = useClientReady();
  const signedIn = useSignedIn();
  const openLogin = useOpenLogin(target.collegeSlug ? "mba_college_qna" : "mba_exam_qna");
  const [limit, setLimit] = useState(PAGE);
  const [asking, setAsking] = useState(false);
  const [asked, setAsked] = useState(false);
  const questions = useQuestions(target, limit, ready);
  const ask = useAskQuestion();
  const notListed = httpStatus(questions.error) === 404;

  let body: React.ReactNode;
  if (!ready || questions.isPending) {
    body = <p className="text-[13.5px] text-slate-500">Loading questions…</p>;
  } else if (questions.isError && !questions.data) {
    body = (
      <p className="text-[13.5px] text-slate-600">
        {notListed ? `Questions are not open for ${name} yet.` : communityErrorMessage(questions.error, "Questions could not be loaded. Please try again later.")}
      </p>
    );
  } else if (!questions.data || questions.data.questions.length === 0) {
    body = (
      <div data-testid="qna-empty" className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-[14px] leading-6 text-slate-700">
        No questions yet — ask the first one about {name}.
      </div>
    );
  } else {
    const d = questions.data;
    body = (
      <div className="space-y-4">
        {d.questions.map((qn) => (
          <QuestionItem key={qn.id} question={qn} target={target} signedIn={signedIn} openLogin={() => openLogin()} />
        ))}
        {d.questions.length < d.total && limit < MAX && (
          <button type="button" className={secondaryButton} disabled={questions.isFetching} onClick={() => setLimit((l) => Math.min(MAX, l + PAGE))}>
            {questions.isFetching ? "Loading…" : "Show more questions"}
          </button>
        )}
      </div>
    );
  }

  const askError = ask.isError ? communityErrorMessage(ask.error) : null;

  return (
    <Section
      id={id}
      title={`Questions and answers about ${name}`}
      lead={<p>Ask students and the ProCounsel team. Every question and answer is checked before it appears.</p>}
    >
      <div className="min-h-[96px]" aria-live="polite">
        {body}
      </div>
      {!notListed && (
        <div className="mt-4">
          {asked ? (
            <PendingNotice what="question">
              <TrackLink />
            </PendingNotice>
          ) : signedIn && asking ? (
            <PostForm
              label="Your question"
              placeholder={`What would you like to know about ${name}?`}
              limits={QUESTION_LIMITS}
              pending={ask.isPending}
              error={askError}
              submitLabel="Submit question"
              onCancel={() => setAsking(false)}
              onSubmit={(text, showInitials) =>
                ask.mutate(
                  { ...target, text, showInitials },
                  {
                    onSuccess: () => {
                      trackEvent("mba_community_post", { kind: "question", target: targetKey(target) });
                      setAsked(true);
                    },
                  },
                )
              }
            />
          ) : (
            <div className="space-y-2">
              <button type="button" className={primaryButton} onClick={() => (signedIn ? setAsking(true) : openLogin())}>
                Ask a question
              </button>
              {!signedIn && <p className="text-[12.5px] text-slate-500">Log in with your mobile number to ask or answer.</p>}
            </div>
          )}
        </div>
      )}
    </Section>
  );
}
