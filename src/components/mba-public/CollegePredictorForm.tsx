import { useId } from "react";
import EligibilityForm from "@/components/mba-public/EligibilityForm";
import type { EligibilityDraft, EligibilityErrors } from "@/lib/mbaEligibilityInput";
import {
  CBSE_FACTOR,
  STREAMS,
  type CgpaConversion,
  type GradMode,
  type ProfileExtrasDraft,
  type ProfileExtrasErrors,
  type Stream,
} from "@/lib/mbaProfileInput";

const fieldClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-[14px] text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#2F43F2] focus:ring-2 focus:ring-[#2F43F2]/15";
const labelClass = "mb-1.5 block text-[12.5px] font-medium text-slate-600";
const checkClass =
  "flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-[13.5px] leading-5 text-slate-700";

/** Digits and one decimal point, as typed (the parser checks the rest). */
const cleanDecimal = (raw: string) => raw.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 6);

/**
 * The IIM eligibility form (category, PwD, gender, percentiles, work-ex) plus the
 * profile the all-colleges predictor needs: graduation (% or CGPA with an explicit
 * conversion), final year, stream, degree length, and Class 10 / 12 for the IIM
 * composite estimate. Controlled; the page owns validation and both results.
 */
export default function CollegePredictorForm({
  draft,
  extras,
  errors,
  extraErrors,
  onChange,
  onExtrasChange,
  onSubmit,
  pending,
}: {
  draft: EligibilityDraft;
  extras: ProfileExtrasDraft;
  errors: EligibilityErrors;
  extraErrors: ProfileExtrasErrors;
  onChange: (next: EligibilityDraft) => void;
  onExtrasChange: (next: ProfileExtrasDraft) => void;
  onSubmit: () => void;
  pending: boolean;
}) {
  const uid = useId();
  const set = <K extends keyof ProfileExtrasDraft>(key: K, value: ProfileExtrasDraft[K]) => onExtrasChange({ ...extras, [key]: value });
  // Percentile errors from the stricter 2-decimal parser show on the base fields when the IIM check found none.
  const merged: EligibilityErrors = {
    ...(extraErrors.overall ? { overall: extraErrors.overall } : {}),
    ...(extraErrors.varc ? { varc: extraErrors.varc } : {}),
    ...(extraErrors.dilr ? { dilr: extraErrors.dilr } : {}),
    ...(extraErrors.qa ? { qa: extraErrors.qa } : {}),
    ...errors,
  };

  const text = (key: "graduation" | "cgpa" | "factor" | "class10" | "class12", label: string, placeholder: string) => (
    <div>
      <label htmlFor={`${uid}-${key}`} className={labelClass}>
        {label}
      </label>
      <input
        id={`${uid}-${key}`}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={extras[key]}
        onChange={(e) => set(key, cleanDecimal(e.target.value))}
        aria-invalid={!!extraErrors[key]}
        aria-describedby={extraErrors[key] ? `${uid}-${key}-err` : undefined}
        className={fieldClass}
      />
      {extraErrors[key] && (
        <p id={`${uid}-${key}-err`} className="mt-1 text-[12px] text-red-600">
          {extraErrors[key]}
        </p>
      )}
    </div>
  );

  const profileFields = (
    <fieldset className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
      <legend className="px-1 font-[Poppins] text-[14px] font-semibold text-[#0E1629]">
        Your academics <span className="font-normal text-slate-500">(for the all-colleges list)</span>
      </legend>
      <p className="text-[12px] leading-5 text-slate-500">
        Colleges outside the IIMs also set graduation minimums and degree rules. Leave a field blank if you do not have
        it; the result will say what it could not check.
      </p>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={`${uid}-gradMode`} className={labelClass}>
            Graduation marks as
          </label>
          <select
            id={`${uid}-gradMode`}
            value={extras.gradMode}
            onChange={(e) => set("gradMode", e.target.value as GradMode)}
            className={fieldClass}
          >
            <option value="percent">Percentage</option>
            <option value="cgpa">CGPA (10-point)</option>
          </select>
        </div>
        {extras.gradMode === "percent" ? (
          text("graduation", extras.finalYear ? "Graduation % to date" : "Graduation %", "e.g. 72.5")
        ) : (
          <>
            {text("cgpa", extras.finalYear ? "CGPA to date" : "CGPA", "e.g. 8.2")}
            <div>
              <label htmlFor={`${uid}-conversion`} className={labelClass}>
                Convert CGPA to % using
              </label>
              <select
                id={`${uid}-conversion`}
                value={extras.conversion}
                onChange={(e) => set("conversion", e.target.value as CgpaConversion)}
                aria-invalid={!!extraErrors.conversion}
                aria-describedby={extraErrors.conversion ? `${uid}-conversion-err` : undefined}
                className={fieldClass}
              >
                <option value="">Choose…</option>
                <option value="university">My university&rsquo;s own factor</option>
                <option value="cbse">CBSE-style formula (× {CBSE_FACTOR})</option>
              </select>
              {extraErrors.conversion && (
                <p id={`${uid}-conversion-err`} className="mt-1 text-[12px] text-red-600">
                  {extraErrors.conversion}
                </p>
              )}
            </div>
          </>
        )}
      </div>
      {extras.gradMode === "cgpa" && extras.conversion === "university" && (
        <div className="grid gap-4 sm:grid-cols-3">
          {text("factor", "Your university's factor", "e.g. 10")}
          <p className="self-end text-[12px] leading-5 text-slate-500 sm:col-span-2">
            The number your university multiplies CGPA by to give a percentage, as printed on your marksheet or in its
            rules. If your university uses a different formula, work out the percentage and enter it as a percentage.
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={`${uid}-stream`} className={labelClass}>
            Graduation stream
          </label>
          <select
            id={`${uid}-stream`}
            value={extras.stream}
            onChange={(e) => set("stream", e.target.value as Stream | "")}
            className={fieldClass}
          >
            <option value="">Choose…</option>
            {STREAMS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        {text("class10", "Class 10 %", "optional")}
        {text("class12", "Class 12 %", "optional")}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className={checkClass}>
          <input
            type="checkbox"
            checked={extras.finalYear}
            onChange={(e) => set("finalYear", e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[#2F43F2]"
          />
          I am in the final year of my degree (enter marks to date)
        </label>
        <label className={checkClass}>
          <input
            type="checkbox"
            checked={extras.fourYearDegree}
            onChange={(e) => set("fourYearDegree", e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[#2F43F2]"
          />
          My bachelor&rsquo;s is a 4-year degree (B.Tech, B.Pharm, 5-year dual degree), or I hold a master&rsquo;s
        </label>
      </div>
    </fieldset>
  );

  return (
    <EligibilityForm
      draft={draft}
      errors={merged}
      onChange={onChange}
      onSubmit={onSubmit}
      pending={pending}
      submitLabel="Check IIMs and all colleges"
      extra={profileFields}
    />
  );
}
