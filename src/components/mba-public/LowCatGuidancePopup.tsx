import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Loader2 } from "lucide-react";
import { postPopupEnquiry, type PopupConfig, type PopupEnquiryPayload } from "@/api/mbaSiteConfig";
import { trackEvent } from "@/lib/analytics";
import { getTrackedSource, markLeadCaptured } from "@/lib/leadSource";
import { getLoggedInPhone } from "@/lib/phone";
import { normalizeIndianMobile, validateQuickLead, type QuickLeadErrors } from "@/lib/quickLead";
import { useAuthStore } from "@/store/AuthStore";
import PopupDialog from "@/components/mba-public/PopupDialog";

/** Shown under the call to action whatever the admin config says. */
export const LOW_CAT_SUBLINE =
  "Guidance on colleges that admit through their own published process — other exams, profile-based selection and international campuses. We cannot influence admission decisions and no seat is guaranteed.";
export const LOW_CAT_DEFAULT_CTA = "Get Direct Admission Guidance";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const UTM_KEY_RE = /^[a-z][a-z0-9_]{0,29}$/;

/** utm_* from the current URL plus the first-touch source: ≤5 keys, values ≤100 (the backend's limits). */
function currentUtm(): Record<string, string> | undefined {
  const out: Record<string, string> = {};
  try {
    for (const [k, v] of new URLSearchParams(window.location.search)) {
      const key = k.toLowerCase();
      if (key.startsWith("utm_") && UTM_KEY_RE.test(key) && v.trim() && Object.keys(out).length < 4) out[key] = v.trim().slice(0, 100);
    }
  } catch {
    // no URL: nothing to add
  }
  const { source } = getTrackedSource();
  if (source) out.first_touch = source.slice(0, 100);
  return Object.keys(out).length > 0 ? out : undefined;
}

type Step = "intro" | "form" | "done";

const inputClass =
  "h-12 w-full rounded-xl border border-[#E5E7EB] px-4 font-[Poppins] text-[14px] outline-none focus:border-[#2F43F2] aria-[invalid=true]:border-red-400";

/**
 * After CAT predictor results below the admin's threshold: title, body and CTA
 * from the config, then a short enquiry form with recorded consent
 * (POST /public/enquiries). The server counts the `submit` itself.
 */
export default function LowCatGuidancePopup({
  config,
  percentile,
  page,
  onDismiss,
  onDone,
  onCtaClick,
  refreshConfig,
}: {
  config: PopupConfig;
  percentile: number;
  page: string;
  /** Closed before sending an enquiry (counts as a dismiss). */
  onDismiss: () => void;
  /** Closed after the thank-you. */
  onDone: () => void;
  onCtaClick: () => void;
  /** Re-reads the config past every cache; null if it cannot be read. */
  refreshConfig: () => Promise<PopupConfig | null>;
}) {
  const uid = useId();
  const id = (s: string) => `${uid}-${s}`;
  const user = useAuthStore((s) => s.user);
  const [step, setStep] = useState<Step>("intro");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [consentText, setConsentText] = useState(config.consentText);
  const [consentVersion, setConsentVersion] = useState(config.consentVersion);
  const [errors, setErrors] = useState<QuickLeadErrors & { email?: string }>({});
  const [notice, setNotice] = useState<{ kind: "consent" | "error"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Prefill from the login, as QuickLeadForm does; every field stays editable.
  useEffect(() => {
    if (!user) return;
    const loginPhone = normalizeIndianMobile(getLoggedInPhone() ?? "");
    if (loginPhone) setPhone((p) => p || loginPhone);
    if (user.firstName) setName((n) => n || `${user.firstName} ${user.lastName ?? ""}`.trim());
  }, [user]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const found: QuickLeadErrors & { email?: string } = validateQuickLead({ name, phone, consent });
    const mail = email.trim();
    if (mail && !EMAIL_RE.test(mail)) found.email = "Enter a valid email address, or leave it empty";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const digits = normalizeIndianMobile(phone)!;
    const utm = currentUtm();
    const payload: PopupEnquiryPayload = {
      name: name.trim().slice(0, 80),
      phone: digits,
      ...(mail ? { email: mail } : {}),
      popupId: "lowCatGuidance",
      collegeSlugs: config.collegeSlugs.slice(0, 10),
      percentile: Math.round(percentile * 100) / 100,
      page,
      ...(utm ? { utm } : {}),
      consentGiven: true,
      consentText,
      consentVersion,
    };
    setSubmitting(true);
    setNotice(null);
    const res = await postPopupEnquiry(payload);
    if (res.ok) {
      setSubmitting(false);
      markLeadCaptured(digits);
      trackEvent("generate_lead", { form_id: "cat_low_percentile_popup", page_path: page, course: "MBA", exam: "CAT", lead_source: getTrackedSource().source || "direct" });
      setStep("done");
      return;
    }
    if (res.reason === "consent") {
      const fresh = await refreshConfig();
      setSubmitting(false);
      if (fresh) {
        setConsentText(fresh.consentText);
        setConsentVersion(fresh.consentVersion);
        setConsent(false);
        setNotice({ kind: "consent", text: "Our consent wording has been updated. Please read it below and tick the box again to send." });
      } else {
        setNotice({ kind: "error", text: "We couldn't send that just now. Please check your connection and try again." });
      }
      return;
    }
    setSubmitting(false);
    if (res.reason === "invalid") setNotice({ kind: "error", text: "Please check your name, mobile number and email, then try again." });
    else if (res.reason === "rate") setNotice({ kind: "error", text: res.message || "Too many requests. Please try again in a few minutes." });
    else setNotice({ kind: "error", text: "We couldn't send that just now. Please check your connection and try again." });
  };

  const subline = (
    <p data-testid="low-cat-subline" className="mt-3 text-[12.5px] leading-5 text-slate-500">
      {LOW_CAT_SUBLINE}
    </p>
  );

  return (
    <PopupDialog title={config.title} onClose={step === "done" ? onDone : onDismiss} testId="low-cat-guidance-popup">
      {step === "intro" && (
        <>
          {config.body && <p className="text-[14px] leading-6 text-slate-600">{config.body}</p>}
          <button
            type="button"
            onClick={() => {
              onCtaClick();
              setStep("form");
            }}
            className="mt-4 h-12 w-full cursor-pointer rounded-xl bg-[#FA660F] font-[Poppins] text-[15px] font-semibold text-white transition-colors hover:bg-[#e85d0b]"
          >
            {config.ctaLabel.trim() || LOW_CAT_DEFAULT_CTA}
          </button>
          {subline}
        </>
      )}

      {step === "form" && (
        <form onSubmit={submit} noValidate className="flex flex-col gap-3">
          <div>
            <label htmlFor={id("name")} className="mb-1 block text-[13px] font-medium text-slate-800">
              Name
            </label>
            <input
              id={id("name")}
              name="name"
              autoComplete="name"
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? id("name-error") : undefined}
              className={inputClass}
            />
            {errors.name && (
              <p id={id("name-error")} className="mt-1 text-[12px] text-red-600">
                {errors.name}
              </p>
            )}
          </div>
          <div>
            <label htmlFor={id("phone")} className="mb-1 block text-[13px] font-medium text-slate-800">
              Mobile number
            </label>
            <input
              id={id("phone")}
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              maxLength={16}
              onChange={(e) => setPhone(e.target.value)}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? id("phone-error") : undefined}
              className={inputClass}
            />
            {errors.phone && (
              <p id={id("phone-error")} className="mt-1 text-[12px] text-red-600">
                {errors.phone}
              </p>
            )}
          </div>
          <div>
            <label htmlFor={id("email")} className="mb-1 block text-[13px] font-medium text-slate-800">
              Email <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id={id("email")}
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              maxLength={120}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? id("email-error") : undefined}
              className={inputClass}
            />
            {errors.email && (
              <p id={id("email-error")} className="mt-1 text-[12px] text-red-600">
                {errors.email}
              </p>
            )}
          </div>
          {notice?.kind === "consent" && (
            <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[12.5px] leading-5 text-amber-900">
              {notice.text}
            </p>
          )}
          <div className="flex items-start gap-2.5">
            <input
              id={id("consent")}
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#2F43F2]"
            />
            <label htmlFor={id("consent")} className="text-[12.5px] leading-5 text-slate-700">
              {consentText}{" "}
              <Link to="/privacy-policy" target="_blank" rel="noopener" className="underline hover:text-slate-900">
                Privacy policy
              </Link>
            </label>
          </div>
          {notice?.kind === "error" && (
            <p role="alert" className="text-[12.5px] leading-5 text-red-600">
              {notice.text}
            </p>
          )}
          <button
            type="submit"
            disabled={!consent || submitting}
            className="mt-1 inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#2F43F2] font-[Poppins] text-[15px] font-semibold text-white transition-colors hover:bg-[#2437d1] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {submitting ? "Sending..." : notice?.kind === "error" ? "Try again" : "Request a call back"}
          </button>
          {subline}
        </form>
      )}

      {step === "done" && (
        <div role="status" className="text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden />
          <p className="mt-2 font-[Poppins] text-[16px] font-semibold text-[#0E1629]">Thank you</p>
          <p className="mt-1 text-[14px] leading-6 text-slate-600">
            A ProCounsel MBA counsellor will call you on the number you gave.
          </p>
          <button
            type="button"
            onClick={onDone}
            className="mt-4 h-11 w-full cursor-pointer rounded-xl border border-[#DDE3F0] font-[Poppins] text-[14px] font-semibold text-[#0E1629] hover:bg-slate-50"
          >
            Close
          </button>
          {subline}
        </div>
      )}
    </PopupDialog>
  );
}
