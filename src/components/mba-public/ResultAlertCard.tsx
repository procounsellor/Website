import { BellRing, MessageCircle } from "lucide-react";
import { Card } from "@/components/mba-public/MbaPublicUi";
import { whatsappMessageHref } from "@/data/homeExams";

const ALERT_TEXT = "Hi ProCounsel, I took CAT 2026. Please message me when the result and IIM shortlists are out, and help me plan my IIM calls.";

export function WhatsAppAlert() {
  return (
    <a
      href={whatsappMessageHref(ALERT_TEXT)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-5 py-3 text-[14px] font-semibold text-white hover:bg-[#1fb457]"
    >
      <MessageCircle className="h-4 w-4" aria-hidden />
      Get result and shortlist alerts on WhatsApp
    </a>
  );
}

/** "Don't miss the result or a shortlist": opens a WhatsApp message asking for the alerts. */
export function ResultAlertCard() {
  return (
      <Card className="border-[#2F43F2]/20 bg-[#F5F7FF]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <BellRing className="mt-1 h-5 w-5 shrink-0 text-[#2F43F2]" aria-hidden />
            <div>
              <h2 className="font-[Poppins] text-[17px] font-semibold">Don&rsquo;t miss the result or a shortlist</h2>
              <p className="mt-1 text-[14px] leading-6 text-slate-700">
                Get a WhatsApp message when the CAT Centre posts the result and when IIMs release their interview
                shortlists.
              </p>
            </div>
          </div>
          <WhatsAppAlert />
        </div>
      </Card>
  );
}
