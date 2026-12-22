import { useId, useMemo, useState } from "react";
import { Star } from "lucide-react";
import {
  BATCH_RE,
  REVIEW_CONSENT_TEXT,
  REVIEW_LIMITS as L,
  communityErrorMessage,
  httpStatus,
  useSubmitReview,
  type MyReview,
  type Rating,
  type RatingKey,
  type Relationship,
  type ReviewInput,
} from "@/api/mbaCollegeCommunity";
import { trackEvent } from "@/lib/analytics";
import { RATING_LABELS } from "./communityFormat";
import { LengthHint, ModerationNote, NameChoice, inputClass, primaryButton } from "./CommunityUi";

const RATING_ORDER: RatingKey[] = ["overall", "placements", "faculty", "infrastructure", "hostel", "roi"];

type RatingDraft = Record<RatingKey, Rating | null>;

function RatingInput({ label, value, onChange, optional }: { label: string; value: Rating | null; onChange: (v: Rating | null) => void; optional?: boolean }) {
  const name = useId();
  return (
    <fieldset className="flex flex-wrap items-center justify-between gap-2 py-1.5">
      <legend className="float-left text-[13.5px] text-slate-800">
        {label}
        {optional && <span className="text-slate-500"> (optional)</span>}
      </legend>
      <div className="flex items-center gap-1">
        {([1, 2, 3, 4, 5] as Rating[]).map((n) => (
          <label key={n} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              className="peer sr-only"
              aria-label={`${label}: ${n} out of 5`}
            />
            <Star
              aria-hidden
              className={`h-6 w-6 peer-focus-visible:ring-2 peer-focus-visible:ring-[#2F43F2] ${
                value !== null && n <= value ? "fill-amber-400 text-amber-400" : "text-slate-300"
              }`}
            />
          </label>
        ))}
        {optional && value !== null && (
          <button type="button" onClick={() => onChange(null)} className="ml-1 text-[12px] text-slate-500 underline">
            Clear
          </button>
        )}
      </div>
    </fieldset>
  );
}

interface Props {
  collegeSlug: string;
  collegeName: string;
  /** Programme names of this college, offered as suggestions. */
  programmes?: string[];
  onSubmitted: (review: MyReview) => void;
  onCancel?: () => void;
}

/**
 * "Write a review" — mounted only for a signed-in student. Every field mirrors
 * the API's validation, so the student sees what is missing before sending.
 * The consent box always starts unticked.
 */
export default function ReviewForm({ collegeSlug, collegeName, programmes = [], onSubmitted, onCancel }: Props) {
  const ids = useId();
  const thisYear = new Date().getFullYear();
  const [programme, setProgramme] = useState(programmes.length === 1 ? programmes[0] : "");
  const [relationship, setRelationship] = useState<Relationship | null>(null);
  const [graduationYear, setGraduationYear] = useState<number | null>(null);
  const [batch, setBatch] = useState("");
  const [ratings, setRatings] = useState<RatingDraft>({ overall: null, placements: null, faculty: null, infrastructure: null, hostel: null, roi: null });
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [pros, setPros] = useState("");
  const [cons, setCons] = useState("");
  const [showInitials, setShowInitials] = useState(false);
  const [consent, setConsent] = useState(false);
  const submit = useSubmitReview();

  const years = useMemo(() => {
    if (relationship === "current_student") return [0, 1, 2, 3].map((i) => thisYear + i);
    if (relationship === "alumnus") return Array.from({ length: thisYear - L.earliestYear + 1 }, (_, i) => thisYear - i);
    return [];
  }, [relationship, thisYear]);

  const missing: string[] = [];
  const p = programme.trim();
  if (p.length < L.programme.min || p.length > L.programme.max) missing.push("programme");
  if (!relationship) missing.push("whether you study or studied here");
  if (graduationYear === null || !years.includes(graduationYear)) missing.push("graduation year");
  if (batch.trim() && !BATCH_RE.test(batch.trim())) missing.push("batch in the form 2024-26");
  for (const k of RATING_ORDER) if (k !== "hostel" && ratings[k] === null) missing.push(`${RATING_LABELS[k].toLowerCase()} rating`);
  const t = title.trim();
  if (t.length < L.title.min || t.length > L.title.max) missing.push("title");
  const body = text.trim();
  if (body.length < L.text.min || body.length > L.text.max) missing.push(`review of at least ${L.text.min} characters`);
  if (pros.length > L.pros.max || cons.length > L.pros.max) missing.push("shorter pros / cons");
  if (!consent) missing.push("your consent to publish");

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (missing.length || !relationship || graduationYear === null) return;
    const payload: ReviewInput = {
      collegeSlug,
      programme: p,
      graduationYear,
      relationship,
      ratings: {
        overall: ratings.overall!,
        placements: ratings.placements!,
        faculty: ratings.faculty!,
        infrastructure: ratings.infrastructure!,
        hostel: ratings.hostel,
        roi: ratings.roi!,
      },
      title: t,
      text: body,
      consentToPublish: true,
      showInitials,
    };
    if (batch.trim()) payload.batch = batch.trim();
    if (pros.trim()) payload.pros = pros.trim();
    if (cons.trim()) payload.cons = cons.trim();
    submit.mutate(payload, {
      onSuccess: (review) => {
        trackEvent("mba_community_post", { kind: "review", target: `college:${collegeSlug}` });
        onSubmitted(review);
      },
    });
  };

  const error = submit.isError
    ? httpStatus(submit.error) === 409
      ? "You have already reviewed this college. You can see its status on this page or in your MBA profile."
      : communityErrorMessage(submit.error)
    : null;

  return (
    <form onSubmit={onSubmit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-label={`Review ${collegeName}`}>
      <p className="font-[Poppins] text-[17px] font-semibold text-slate-900">Review {collegeName}</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${ids}-programme`} className="text-[13px] font-semibold text-slate-800">
            Programme
          </label>
          <input
            id={`${ids}-programme`}
            className={`${inputClass} mt-1`}
            value={programme}
            maxLength={L.programme.max}
            list={programmes.length ? `${ids}-programmes` : undefined}
            onChange={(e) => setProgramme(e.target.value)}
            placeholder="e.g. PGP / MBA"
          />
          {programmes.length > 0 && (
            <datalist id={`${ids}-programmes`}>
              {programmes.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          )}
        </div>
        <div>
          <label htmlFor={`${ids}-batch`} className="text-[13px] font-semibold text-slate-800">
            Batch <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id={`${ids}-batch`}
            className={`${inputClass} mt-1`}
            value={batch}
            maxLength={L.batch.max}
            onChange={(e) => setBatch(e.target.value)}
            placeholder="e.g. 2024-26"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <fieldset>
          <legend className="text-[13px] font-semibold text-slate-800">You are</legend>
          <div className="mt-1.5 flex flex-wrap gap-4 text-[13.5px] text-slate-700">
            {(
              [
                ["current_student", "A current student"],
                ["alumnus", "An alumnus"],
              ] as [Relationship, string][]
            ).map(([id, label]) => (
              <label key={id} className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name={`${ids}-relationship`}
                  checked={relationship === id}
                  onChange={() => {
                    setRelationship(id);
                    setGraduationYear(null);
                  }}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor={`${ids}-year`} className="text-[13px] font-semibold text-slate-800">
            Graduation year
          </label>
          <select
            id={`${ids}-year`}
            className={`${inputClass} mt-1`}
            value={graduationYear ?? ""}
            disabled={!relationship}
            onChange={(e) => setGraduationYear(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">{relationship ? "Select" : "Choose current student or alumnus first"}</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <p className="text-[13px] font-semibold text-slate-800">Your ratings (1 = poor, 5 = excellent)</p>
        <div className="mt-1 divide-y divide-slate-100">
          {RATING_ORDER.map((k) => (
            <RatingInput
              key={k}
              label={k === "hostel" ? "Hostel — leave blank if you did not live in one" : RATING_LABELS[k]}
              optional={k === "hostel"}
              value={ratings[k]}
              onChange={(v) => setRatings((r) => ({ ...r, [k]: v }))}
            />
          ))}
        </div>
      </div>

      <div>
        <label htmlFor={`${ids}-title`} className="text-[13px] font-semibold text-slate-800">
          Title
        </label>
        <input
          id={`${ids}-title`}
          className={`${inputClass} mt-1`}
          value={title}
          maxLength={L.title.max}
          onChange={(e) => setTitle(e.target.value)}
          aria-describedby={`${ids}-title-hint`}
          placeholder="Sum up your experience in one line"
        />
        <LengthHint id={`${ids}-title-hint`} length={t.length} min={L.title.min} max={L.title.max} />
      </div>

      <div>
        <label htmlFor={`${ids}-text`} className="text-[13px] font-semibold text-slate-800">
          Your review
        </label>
        <textarea
          id={`${ids}-text`}
          className={`${inputClass} mt-1 min-h-[140px]`}
          value={text}
          maxLength={L.text.max}
          onChange={(e) => setText(e.target.value)}
          aria-describedby={`${ids}-text-hint`}
          placeholder="Teaching, peer group, placements support, campus life, fees and what you would tell an applicant."
        />
        <LengthHint id={`${ids}-text-hint`} length={body.length} min={L.text.min} max={L.text.max} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${ids}-pros`} className="text-[13px] font-semibold text-slate-800">
            Pros <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <textarea id={`${ids}-pros`} className={`${inputClass} mt-1 min-h-[80px]`} value={pros} maxLength={L.pros.max} onChange={(e) => setPros(e.target.value)} />
          <LengthHint length={pros.length} max={L.pros.max} />
        </div>
        <div>
          <label htmlFor={`${ids}-cons`} className="text-[13px] font-semibold text-slate-800">
            Cons <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <textarea id={`${ids}-cons`} className={`${inputClass} mt-1 min-h-[80px]`} value={cons} maxLength={L.pros.max} onChange={(e) => setCons(e.target.value)} />
          <LengthHint length={cons.length} max={L.pros.max} />
        </div>
      </div>

      <NameChoice name={`${ids}-name`} value={showInitials} onChange={setShowInitials} />

      <ModerationNote>Reviews must be about your own experience at this college.</ModerationNote>

      <label className="flex items-start gap-2.5 text-[13.5px] leading-6 text-slate-800">
        <input type="checkbox" className="mt-1.5" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>{REVIEW_CONSENT_TEXT}</span>
      </label>

      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 p-3 text-[13px] text-rose-800">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={primaryButton} disabled={missing.length > 0 || submit.isPending}>
          {submit.isPending ? "Sending…" : "Submit review"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="text-[13.5px] font-medium text-slate-600 underline">
            Cancel
          </button>
        )}
        {missing.length > 0 && <p className="text-[12.5px] text-slate-500">Still needed: {missing.join(", ")}.</p>}
      </div>
    </form>
  );
}
