import type { Dispatch, FormEvent, ReactNode, SetStateAction } from "react";
import { Link } from "react-router-dom";
import { Calculator } from "lucide-react";
import GapToFigure from "@/components/mba-public/GapToFigure";
import { MBA_PATHS, collegePath, shortlistingPath } from "@/lib/mbaRoutes.mjs";
import { NIRF, isPublished } from "@/lib/mbaPublic";
import type { MbaCategory, MbaGender } from "@/api/mba";
import {
  DISCIPLINES,
  STATUS_LABEL,
  cleanNumber,
  type ComponentScore,
  type IimPrediction,
  type ProfileDraft,
  type ProfileErrors,
} from "@/lib/iimCallPredictor";

/**
 * The IIM call predictor's form and result row, shared by the all-IIM predictor
 * (/iim-call-predictor) and the one-IIM pages (/iim-call-predictor/<slug>), so
 * both check a profile the same way and say the same things about it.
 */

const CATEGORIES: MbaCategory[] = ["General", "EWS", "NC-OBC", "SC", "ST"];
const GENDERS: MbaGender[] = ["Male", "Female", "Transgender"];

const fieldClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-[14px] text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#2F43F2] focus:ring-2 focus:ring-[#2F43F2]/15";

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[12.5px] font-medium text-slate-600">
        {label} {hint && <span className="font-normal text-slate-400">({hint})</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-err`} className="mt-1 text-[12px] text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

/** The profile form: CAT percentiles, category and gender, academics and work experience. */
export function ProfileForm({
  uid,
  draft,
  setDraft,
  errors,
  onSubmit,
  submitLabel,
}: {
  uid: string;
  draft: ProfileDraft;
  setDraft: Dispatch<SetStateAction<ProfileDraft>>;
  errors: ProfileErrors;
  onSubmit: (e: FormEvent) => void;
  submitLabel: string;
}) {
  const set = <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const num = (key: keyof ProfileDraft) => (e: React.ChangeEvent<HTMLInputElement>) =>
    set(key, cleanNumber(e.target.value) as never);
  const describe = (key: keyof ProfileDraft) =>
    errors[key] ? { "aria-invalid": true as const, "aria-describedby": `${uid}-${key}-err` } : {};

  return (
    <form onSubmit={onSubmit} noValidate className="mt-4 space-y-6">
      <fieldset className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <legend className="mb-2 text-[13px] font-semibold text-slate-800">CAT 2026 percentiles</legend>
        <Field id={`${uid}-overall`} label="Overall percentile" error={errors.overall}>
          <input id={`${uid}-overall`} inputMode="decimal" placeholder="e.g. 98.5" value={draft.overall} onChange={num("overall")} className={fieldClass} {...describe("overall")} />
        </Field>
        {(["varc", "dilr", "qa"] as const).map((k) => (
          <Field key={k} id={`${uid}-${k}`} label={`${k.toUpperCase()} percentile`} hint="optional" error={errors[k]}>
            <input id={`${uid}-${k}`} inputMode="decimal" placeholder="e.g. 95" value={draft[k]} onChange={num(k)} className={fieldClass} {...describe(k)} />
          </Field>
        ))}
      </fieldset>
      <p className="-mt-3 text-[12.5px] text-slate-500">
        No result yet?{" "}
        <Link to={MBA_PATHS.percentilePredictor} className="text-[#2F43F2] underline">
          Estimate your percentile from your score
        </Link>{" "}
        and come back.
      </p>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-2 text-[13px] font-semibold text-slate-800">Category and gender</legend>
        <Field id={`${uid}-category`} label="Category">
          <select id={`${uid}-category`} value={draft.category} onChange={(e) => set("category", e.target.value as MbaCategory)} className={fieldClass}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field id={`${uid}-gender`} label="Gender" error={errors.gender}>
          <select id={`${uid}-gender`} value={draft.gender} onChange={(e) => set("gender", e.target.value as MbaGender | "")} className={fieldClass} {...describe("gender")}>
            <option value="">Choose</option>
            {GENDERS.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </Field>
        <label className="flex items-center gap-2 self-end pb-2.5 text-[13.5px] text-slate-700">
          <input type="checkbox" checked={draft.pwd} onChange={(e) => set("pwd", e.target.checked)} className="h-4 w-4 accent-[#2F43F2]" />
          Person with disability (PwD)
        </label>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <legend className="mb-2 text-[13px] font-semibold text-slate-800">Academics and work experience</legend>
        {(
          [
            ["class10", "Class 10 %"],
            ["class12", "Class 12 %"],
            ["graduation", "Graduation %"],
          ] as const
        ).map(([k, label]) => (
          <Field key={k} id={`${uid}-${k}`} label={label} error={errors[k]}>
            <input id={`${uid}-${k}`} inputMode="decimal" placeholder="e.g. 85" value={draft[k]} onChange={num(k)} className={fieldClass} {...describe(k)} />
          </Field>
        ))}
        <Field id={`${uid}-discipline`} label="Graduation discipline" error={errors.discipline}>
          <select id={`${uid}-discipline`} value={draft.discipline} onChange={(e) => set("discipline", e.target.value)} className={fieldClass} {...describe("discipline")}>
            <option value="">Choose</option>
            {DISCIPLINES.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id={`${uid}-workexMonths`} label="Work experience" hint="paid, full-time months after graduation" error={errors.workexMonths}>
          <input id={`${uid}-workexMonths`} inputMode="numeric" placeholder="0 if none" value={draft.workexMonths} onChange={(e) => set("workexMonths", e.target.value.replace(/\D/g, "").slice(0, 3))} className={fieldClass} {...describe("workexMonths")} />
        </Field>
      </fieldset>

      <button
        type="submit"
        className="inline-flex items-center gap-2 rounded-xl bg-[#2F43F2] px-6 py-3 text-[14px] font-semibold text-white hover:bg-[#2335d0]"
      >
        <Calculator className="h-4 w-4" aria-hidden />
        {submitLabel}
      </button>
    </form>
  );
}

const STATUS_PILL = {
  meets: { text: "Clears the official minimum", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  below: { text: "Below the official minimum", cls: "bg-rose-50 text-rose-800 border-rose-200" },
  unknown: { text: "Can't tell", cls: "bg-slate-50 text-slate-700 border-slate-200" },
} as const;

const NO_MINIMUM_PILL = { text: "No CAT percentile minimum", cls: STATUS_PILL.meets.cls };

const fmt = (n: number) => String(Math.round(n * 100) / 100);

function pointsList(scores: ComponentScore[]) {
  return scores
    .filter((s) => s.points !== null)
    .map((s) => `${s.component.label}: ${fmt(s.points!)} of ${s.component.maxPoints}`)
    .join(" · ");
}

/** One IIM's result: the minimum check (with the gap to it) and the composite under its formula. */
export function ResultRow({ row, formulaTo }: { row: IimPrediction; formulaTo?: string }) {
  const { inst, minimum, composite, nirfRank } = row;
  // A policy with no CAT percentile minimum (IIM Bangalore 2027-29) is "met" by everyone, but there is no minimum
  // to clear: say so, with what applies instead.
  const noMinimum = minimum.record?.noPercentileMinimum === true;
  const pill = noMinimum ? NO_MINIMUM_PILL : STATUS_PILL[minimum.status];
  const criteria = shortlistingPath(inst.slug);
  const to = formulaTo ?? (isPublished(criteria) ? criteria : collegePath(inst.slug));
  const policy = composite.policy;
  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Link to={to} className="font-[Poppins] text-[16px] font-semibold text-slate-900 hover:text-[#2F43F2]">
            {inst.shortName}
          </Link>
          {nirfRank !== null && NIRF && (
            <span className="ml-2 text-[12px] text-slate-500">
              NIRF {NIRF.year} rank {nirfRank}
            </span>
          )}
        </div>
        <span className={`rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${pill.cls}`}>
          {pill.text}
          {minimum.status === "below" && minimum.failedOn.length > 0 ? `: ${minimum.failedOn.join(", ")}` : ""}
          {minimum.status === "unknown"
            ? minimum.notChecked.length > 0
              ? `: needs ${minimum.notChecked.join(", ")} percentile`
              : ": no published minimum for you"
            : ""}
        </span>
      </div>
      <p className="mt-2 text-[13.5px] leading-6 text-slate-700">
        {noMinimum ? (
          <>
            {minimum.policyBatch} policy: {minimum.reason}
          </>
        ) : minimum.record ? (
          <>
            Minimum {minimum.record.overall !== null ? <strong>{minimum.record.overall}</strong> : "—"} overall
            {[minimum.record.varc, minimum.record.dilr, minimum.record.qa].some((v) => v !== null) && (
              <>
                {" "}
                and {[minimum.record.varc, minimum.record.dilr, minimum.record.qa].map((v) => v ?? "—").join(" / ")} in VARC /
                DILR / QA
              </>
            )}{" "}
            ({minimum.policyBatch} policy).
            {minimum.record.minWorkExMonths != null && (
              <> This is the minimum for candidates with {minimum.record.minWorkExMonths}+ months of relevant work experience.</>
            )}
            {minimum.status === "below" && (
              <> Your {minimum.failedOn.join(", ")} percentile is under it.</>
            )}
            {minimum.status === "unknown" && minimum.notChecked.length > 0 && (
              <> Add your {minimum.notChecked.join(", ")} percentile to check the sectional minimums.</>
            )}
          </>
        ) : (
          minimum.reason
        )}
      </p>
      {/* How far from the minimum, per section (never for a policy with no percentile minimum: gap is null there). */}
      {!noMinimum && <GapToFigure report={minimum.gap} className="mt-2" />}
      <div className="mt-2 rounded-xl bg-slate-50 p-3 text-[13px] leading-6 text-slate-700">
        {composite.kind === "full" && (
          <>
            Estimated composite:{" "}
            <strong className="text-[15px] text-[#2F43F2]">
              {fmt(composite.score)} / {composite.scale}
            </strong>
            <span className="block text-[12.5px] text-slate-500">{pointsList(composite.scores)}</span>
            {composite.assumesMaximum && (
              <span className="block text-[12px] text-slate-500">
                Pool normalisation replaced by the maximum possible points, so this is an upper-bound estimate.
              </span>
            )}
          </>
        )}
        {composite.kind === "catOnly" && (
          <>The interview shortlist is ranked on the CAT percentile alone; yours is {fmt(composite.overall)}.</>
        )}
        {composite.kind === "partial" && (
          <>
            {composite.scores.some((s) => s.points !== null) ? (
              <>
                Parts you can pin down: {pointsList(composite.scores)}.{" "}
              </>
            ) : null}
            <span className="text-slate-600">
              Not computable from your figures:{" "}
              {composite.scores
                .filter((s) => s.points === null)
                .map((s) => s.component.label)
                .join(", ")}
              .
            </span>
          </>
        )}
        {composite.kind === "none" && <>This IIM names its shortlisting factors but publishes no weights.</>}
        {policy && policy.status !== "not_published" && (
          <span className="mt-1 block text-[12px] text-slate-500">
            Formula: {STATUS_LABEL[policy.status]}.{" "}
            <Link to={to} className="text-[#2F43F2] underline">
              See the formula
            </Link>
          </span>
        )}
      </div>
    </li>
  );
}
