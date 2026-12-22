import { RESULT_DECLARED_ON, catPhase } from "@/lib/catSeason";

/**
 * Wording of the "WhatsApp me when the CAT result is out" alert. It follows the
 * CAT season switch (lib/catSeason): until the result is declared, or the
 * bulletin's "first week of January" has passed, the alert is about the
 * result; after that it is about IIM interview shortlists only, so it never
 * promises a result alert for a result that is already out.
 *
 * How the alert works today: the student ticks the consent box (never
 * pre-ticked) and WhatsApp opens a chat with the counselling desk with the
 * request typed in; sending it is what turns the alert on. The request is also
 * added to the student's lead (captureLead on the main backend) as a remark,
 * so the desk sees it in the CRM. There is no automated sender or structured
 * subscription list.
 */

export type CatAlertTopic = "cat_result" | "iim_shortlists";

export interface CatResultAlertCopy {
  topic: CatAlertTopic;
  heading: string;
  body: string;
  /** What they will get, one line each, shown before they log in or tick anything. */
  messages: string[];
  consent: string;
  button: string;
  /** The first WhatsApp message, typed in for them. */
  whatsappText: string;
  /** Leads the remark on their lead. */
  activity: string;
}

const STOP_LINE = "You can ask us to stop at any time in the same chat.";

export function catResultAlertCopy(today: string, declared: string | null = RESULT_DECLARED_ON): CatResultAlertCopy {
  if (catPhase(today, declared) === "selection") {
    return {
      topic: "iim_shortlists",
      heading: "Get IIM shortlist alerts on WhatsApp",
      body: "Each IIM posts its own interview shortlist on its website. Turn on a free WhatsApp alert and we message you as they come out.",
      messages: [
        "A message when IIMs post their interview shortlists for 2027-29 admissions",
        "A counsellor may message you about your IIM calls and WAT-PI preparation",
      ],
      consent: `Yes, ProCounsel may send me WhatsApp messages about IIM interview shortlists for 2027-29 admissions, and a counsellor may message me about my IIM calls. ${STOP_LINE}`,
      button: "Get IIM shortlist alerts on WhatsApp",
      whatsappText:
        "Hi ProCounsel, I took CAT 2026. Please WhatsApp me when IIMs post their interview shortlists, and help me plan my IIM calls.",
      activity: "Asked for IIM shortlist alerts on WhatsApp",
    };
  }
  return {
    topic: "cat_result",
    heading: "WhatsApp me when the CAT result is out",
    body: "Turn on a free WhatsApp alert and we message you when the CAT Centre declares the CAT 2026 result, then again when IIMs post interview shortlists.",
    messages: [
      "A message when the CAT 2026 result is declared on iimcat.ac.in",
      "A message when IIMs post their interview shortlists for 2027-29 admissions",
      "A counsellor may message you about your IIM calls",
    ],
    consent: `Yes, ProCounsel may send me WhatsApp messages about the CAT 2026 result and IIM interview shortlists, and a counsellor may message me about my IIM calls. ${STOP_LINE}`,
    button: "Turn on the CAT result alert",
    whatsappText:
      "Hi ProCounsel, I took CAT 2026. Please WhatsApp me when the CAT 2026 result is declared and when IIMs post their interview shortlists.",
    activity: "Asked for the CAT 2026 result alert on WhatsApp",
  };
}
