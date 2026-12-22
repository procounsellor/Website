import { ShieldCheck, Star } from "lucide-react";
import type { UgcStatus } from "@/api/mbaCollegeCommunity";

/** Small shared pieces for the college reviews and Q&A sections. */

/** Shown next to every form: what moderation does, in plain words. */
export function ModerationNote({ children }: { children?: React.ReactNode }) {
  return (
    <p className="flex gap-2 rounded-xl bg-slate-50 p-3 text-[12.5px] leading-5 text-slate-600">
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2F43F2]" aria-hidden />
      <span>
        The ProCounsel team checks every post before it appears. Phone numbers, e-mail addresses and links are removed, and
        your name is never shown. {children}
      </span>
    </p>
  );
}

/** "Verified student" (default) or the account's initials. */
export function NameChoice({ value, onChange, name }: { value: boolean; onChange: (v: boolean) => void; name: string }) {
  return (
    <fieldset>
      <legend className="text-[13px] font-semibold text-slate-800">Show me as</legend>
      <div className="mt-1.5 flex flex-wrap gap-4 text-[13.5px] text-slate-700">
        <label className="inline-flex items-center gap-2">
          <input type="radio" name={name} checked={!value} onChange={() => onChange(false)} />
          Verified student
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="radio" name={name} checked={value} onChange={() => onChange(true)} />
          My initials (e.g. A. K.)
        </label>
      </div>
    </fieldset>
  );
}

/** "42 / 150 minimum" style hint under a text field. */
export function LengthHint({ length, min, max, id }: { length: number; min?: number; max: number; id?: string }) {
  const short = min !== undefined && length < min;
  return (
    <p id={id} className={`mt-1 text-[12px] ${short || length > max ? "text-amber-700" : "text-slate-500"}`}>
      {min !== undefined ? `${length} characters — at least ${min}, up to ${max}` : `${length} / ${max} characters`}
    </p>
  );
}

const STATUS_LABEL: Record<UgcStatus, string> = {
  pending: "Pending moderation",
  approved: "Published",
  rejected: "Not published",
};
const STATUS_CLASS: Record<UgcStatus, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  rejected: "bg-rose-50 text-rose-800 border-rose-200",
};

export function StatusBadge({ status }: { status: UgcStatus }) {
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${STATUS_CLASS[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

/** Read-only stars for a value 0–5 (averages are rounded to the nearest half for the icons). */
export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const rounded = Math.round(value * 2) / 2;
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          aria-hidden
          style={{ width: size, height: size }}
          className={i <= rounded ? "fill-amber-400 text-amber-400" : i - 0.5 === rounded ? "fill-amber-200 text-amber-400" : "text-slate-300"}
        />
      ))}
    </span>
  );
}

/** "Submitted — pending moderation" confirmation. */
export function PendingNotice({ what, children }: { what: string; children?: React.ReactNode }) {
  return (
    <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-[13.5px] leading-6 text-emerald-900">
      <p className="font-semibold">Submitted — pending moderation</p>
      <p className="mt-1">
        Thank you. Your {what} will appear here once the ProCounsel team has checked it. {children}
      </p>
    </div>
  );
}

export const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[14px] text-slate-900 focus:border-[#2F43F2] focus:outline-none focus:ring-2 focus:ring-[#2F43F2]/20";
export const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#2F43F2] px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-[#2335d0] disabled:cursor-not-allowed disabled:opacity-50";
export const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#2F43F2]/40 px-4 py-2 text-[13.5px] font-semibold text-[#2F43F2] hover:bg-[#2F43F2]/5";
