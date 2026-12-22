import { useId, useState } from "react";
import { BellRing, CheckCircle2, MessageCircle } from "lucide-react";
import { Card } from "@/components/mba-public/MbaPublicUi";
import { whatsappMessageHref } from "@/data/homeExams";
import { noteLeadActivity } from "@/api/leads";
import { trackEvent } from "@/lib/analytics";
import { useToday } from "@/lib/clientReady";
import { catResultAlertCopy } from "@/lib/catResultAlert";
import { useOpenLogin, useSignedIn } from "@/lib/loginGate";

/**
 * "WhatsApp me when the CAT result is out" (after the result: IIM shortlist
 * alerts; see lib/catResultAlert). Behind the free login: signed out, it says
 * what messages they would get and opens the login. Signed in, the consent box
 * starts unticked and the WhatsApp button stays disabled until it is ticked.
 * The button opens a chat with the counselling desk, request typed in, and
 * adds the request to the student's lead.
 *
 * The prerender and the first client render are always the signed-out state
 * (useSignedIn), so the saved HTML hydrates.
 */
export function ResultAlertCard({ page }: { page: string }) {
  const today = useToday();
  const copy = catResultAlertCopy(today);
  const signedIn = useSignedIn();
  const openLogin = useOpenLogin("cat_result_alert");
  const consentId = useId();
  const [consent, setConsent] = useState(false);
  const [sent, setSent] = useState(false);

  const optIn = () => {
    noteLeadActivity(`${copy.activity} (consent box ticked). Page: ${page}`, {
      interestedExamName: "CAT",
      interestedCourseName: "MBA",
    });
    trackEvent("whatsapp_alert_optin", { topic: copy.topic, page_path: page });
    setSent(true);
  };

  return (
    <Card className="border-[#2F43F2]/20 bg-[#F5F7FF]">
      <div data-track-location="cat_result_alert" className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <BellRing className="mt-1 h-5 w-5 shrink-0 text-[#2F43F2]" aria-hidden />
          <div>
            <h2 className="font-[Poppins] text-[17px] font-semibold">{copy.heading}</h2>
            <p className="mt-1 text-[14px] leading-6 text-slate-700">{copy.body}</p>
            <p className="mt-2 text-[13px] font-semibold text-slate-700">What you will get:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] leading-6 text-slate-700">
              {copy.messages.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="w-full shrink-0 sm:max-w-[300px]">
          {!signedIn ? (
            <>
              <button
                type="button"
                onClick={() => openLogin()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2F43F2] px-5 py-3 text-[14px] font-semibold text-white hover:bg-[#2335d0]"
              >
                Log in free to turn on alerts
              </button>
              <p className="mt-2 text-[12.5px] leading-5 text-slate-600">
                Verify your mobile number with a one-time code, then choose whether to get these messages.
              </p>
            </>
          ) : (
            <>
              <div className="flex items-start gap-2">
                <input
                  id={consentId}
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-[#2F43F2]"
                />
                <label htmlFor={consentId} className="text-[12.5px] leading-5 text-slate-700">
                  {copy.consent}
                </label>
              </div>
              {consent ? (
                <a
                  href={whatsappMessageHref(copy.whatsappText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={optIn}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 py-3 text-[14px] font-semibold text-white hover:bg-[#1fb457]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden />
                  {copy.button}
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="mt-3 inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-[#25D366]/50 px-5 py-3 text-[14px] font-semibold text-white"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden />
                  {copy.button}
                </button>
              )}
              <p className="mt-2 text-[12.5px] leading-5 text-slate-600" role={sent ? "status" : undefined}>
                {sent ? (
                  <span className="inline-flex items-start gap-1.5 text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    Tap send in WhatsApp: the alert is on once your message reaches us.
                  </span>
                ) : (
                  "Tick the box to continue. WhatsApp opens with your request typed in; tap send to turn the alert on."
                )}
              </p>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
