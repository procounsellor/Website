import { useEffect, useState } from "react";
import { PhoneCall, X } from "lucide-react";
import toast from "react-hot-toast";
import { useLocation } from "react-router-dom";
import { captureLead } from "@/api/leads";
import { sendAbroadQuickEnquiry } from "@/api/foreignStudent";
import { ABROAD_ENQUIRY_COUNTRIES, isStudyAbroadPath } from "@/lib/abroadCountries";
import { trackEvent } from "@/lib/analytics";
import { getTrackedSource, isPaidVisit, markLeadCaptured } from "@/lib/leadSource";
import { getPredictorSearch } from "@/lib/predictorIntent";
import { buildQuickLeadPayload, COURSE_CHOICES, normalizeIndianMobile } from "@/lib/quickLead";
import { canonicalPath } from "@/lib/siteUrl.mjs";
import { useAuthStore } from "@/store/AuthStore";
import { claimPopupSlot, releasePopupSlot } from "@/lib/popupSlot";

const ENQUIRY_AUTO_SHOWN_KEY = "revamp-enquiry-auto-shown";
const SHOW_DELAY_MS = 14000;
/** Phones, visitors from an ad: sooner, they came for this. */
const AD_PHONE_DELAY_MS = 10000;
/** The phone bar appears once the visitor has scrolled this far. */
const BAR_AFTER_PX = 400;

const isPhone = () => {
  const wide = window.matchMedia?.("(min-width: 768px)");
  return !!wide && !wide.matches;
};

/**
 * The page's own call to action pinned at the bottom of the screen (an Apply
 * bar, "Get a call back", the course menu, "Book a free session"): don't
 * cover it. The chat bubble doesn't count; the bar leaves room for it.
 */
function otherBottomBar(): boolean {
  return [...document.querySelectorAll<HTMLElement>('[class*="fixed"][class*="bottom-"]')].some((el) => {
    if (el.closest("[data-enquiry-bar]") || el.getAttribute("aria-label") === "Toggle Chatbot") return false;
    const r = el.getBoundingClientRect();
    return r.height > 0 && r.width > 0 && r.top < window.innerHeight && r.bottom >= window.innerHeight - 32 && getComputedStyle(el).visibility !== "hidden";
  });
}

export default function EnquiryPopup() {
  const [isVisible, setIsVisible] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [course, setCourse] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [barShown, setBarShown] = useState(false);
  const [phone_, setPhoneLayout] = useState(false);
  const { pathname } = useLocation();
  const abroad = isStudyAbroadPath(pathname);
  // The select holds a course on most pages and a country on study-abroad
  // pages: start again when the visitor crosses between the two.
  useEffect(() => {
    setCourse("");
  }, [abroad]);

  useEffect(() => {
    const hasAutoShown = sessionStorage.getItem(ENQUIRY_AUTO_SHOWN_KEY) === "true";
    if (hasAutoShown) return;

    let timerId = 0;
    const show = () => {
      // On a phone it opens by itself only for visitors who came from an ad,
      // as a sheet from the bottom. Organic phone visitors get the bar instead:
      // Google demotes pages that cover content with a pop-up on phones.
      if (isPhone() && !isPaidVisit()) return;
      // Never on top of the login dialog, and not for someone signed in: they
      // are already a known lead. Checked when the timer fires, so logging in
      // during the wait also counts. (The side "Enquiry" tab still works.)
      const { isAuthenticated, isLoginToggle } = useAuthStore.getState();
      if (isAuthenticated || isLoginToggle) return;
      // Not while they are typing into a calculator or form: it stole the
      // click on "Calculate my score". Try again a little later instead.
      // Nor on top of another form the visitor already opened (a call-back sheet).
      const active = document.activeElement;
      const formOpen = !!document.querySelector('[role="dialog"]');
      if ((active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) || formOpen || !claimPopupSlot("enquiry")) {
        timerId = window.setTimeout(show, 10000);
        return;
      }
      setIsVisible(true);
      sessionStorage.setItem(ENQUIRY_AUTO_SHOWN_KEY, "true");
    };
    timerId = window.setTimeout(show, isPhone() && isPaidVisit() ? AD_PHONE_DELAY_MS : SHOW_DELAY_MS);

    return () => window.clearTimeout(timerId);
  }, []);

  // Phones: a "Talk to a counsellor" bar once the visitor scrolls (at once
  // for visitors from an ad), on every
  // page except the home page (which has its own) and pages with their own
  // bottom bar. Re-checked on scroll, so it steps aside when theirs appears.
  // At most once a frame: scroll fires far more often on a phone. Once more
  // after scrolling stops: some pages show their own bottom button only after
  // a scroll (study-abroad's "Book a free session"), a moment later.
  useEffect(() => {
    let frame = 0;
    let settle = 0;
    const check = () => {
      frame = 0;
      const phone = isPhone();
      setPhoneLayout(phone);
      // Hidden while they type into the page's own form: above the phone's
      // keyboard it would cover the field.
      const active = document.activeElement;
      const typing = !!active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName);
      setBarShown(phone && !typing && pathname !== "/" && (isPaidVisit() || window.scrollY > BAR_AFTER_PX) && !otherBottomBar());
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(check);
      window.clearTimeout(settle);
      settle = window.setTimeout(check, 400);
    };
    check();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    document.addEventListener("focusin", schedule);
    document.addEventListener("focusout", schedule);
    return () => {
      document.removeEventListener("focusin", schedule);
      document.removeEventListener("focusout", schedule);
      window.cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pathname]);

  // Hold the pop-up slot while open (also when opened from the side tab), so
  // the login prompt waits its turn; free it on close or unmount.
  useEffect(() => {
    if (!isVisible) return;
    claimPopupSlot("enquiry");
    return () => releasePopupSlot("enquiry");
  }, [isVisible]);

  const handleClose = () => {
    setIsVisible(false);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const mobile = normalizeIndianMobile(phone);

    if (!trimmedName || !mobile || !course) {
      toast.error(
        abroad
          ? "Please enter your name, a valid mobile number and the country you are interested in."
          : "Please enter your name, a valid mobile number and the course you need help with.",
      );
      return;
    }

    // On study-abroad pages the enquiry belongs to the study-abroad desk
    // (admin: Study Abroad Leads), like every other form on those pages.
    if (abroad) {
      const { source, landingPage } = getTrackedSource();
      const pagePath = canonicalPath(pathname);
      setIsSubmitting(true);
      try {
        await sendAbroadQuickEnquiry({
          name: trimmedName,
          phone: mobile,
          email: trimmedEmail,
          country: course === "Not decided yet" ? "" : course,
          remarks: [`Enquiry pop-up on ${pagePath}`, source ? `Source: ${source}` : "", landingPage ? `Landing page: ${landingPage}` : ""]
            .filter(Boolean)
            .join(". "),
        });
      } catch {
        setIsSubmitting(false);
        toast.error("That did not go through. Please try again, or phone +91 70047 89484.", { duration: 8000 });
        return;
      }
      setIsSubmitting(false);
      trackEvent("generate_lead", { form_id: "enquiry_popup_abroad", page_path: pagePath, course: "Study Abroad", lead_source: source || "direct" });
      toast.success("Thanks. A study-abroad counsellor will contact you soon.");
      setIsVisible(false);
      setName("");
      setPhone("");
      setEmail("");
      setCourse("");
      return;
    }

    // One place: the Leads list every other form on the site files to (with
    // page, source, course and exam; retried, and kept on this device if the
    // backend is down). The old separate Enquiries list is retired.
    const { source, landingPage } = getTrackedSource();
    const pagePath = canonicalPath(pathname);
    const exam = getPredictorSearch()?.exam;
    const lead = buildQuickLeadPayload(
      { name: trimmedName, phone: mobile },
      { pagePath, intent: !phone_ ? "Desktop enquiry popup" : isPaidVisit() ? "Mobile enquiry popup (ad visitor)" : "Mobile enquiry form", source, landingPage, exam, course },
    );
    if (trimmedEmail) lead.email = trimmedEmail;

    setIsSubmitting(true);
    let sent = true;
    try {
      await captureLead(lead);
    } catch {
      sent = false;
    }
    setIsSubmitting(false);

    if (sent) {
      markLeadCaptured(mobile);
      trackEvent("generate_lead", { form_id: phone_ ? "enquiry_popup_phone" : "enquiry_popup", page_path: pagePath, course, exam, lead_source: source || "direct" });
      toast.success("Thanks for your enquiry. We will contact you soon.");
      setIsVisible(false);
      setName("");
      setPhone("");
      setEmail("");
      setCourse("");
    } else {
      // The CRM lead is kept on this device and re-sent on the next visit.
      toast.error("Our server didn't respond. We've saved your details; for a call back now, phone +91 70047 89484.", { duration: 8000 });
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsVisible(true)}
        className="hidden md:flex fixed right-0 top-1/2 -translate-y-1/2 z-40 h-40 w-12 items-center justify-center rounded-l-2xl bg-[#0E1629] text-white font-poppins text-[13px] font-semibold tracking-[0.08em] cursor-pointer shadow-[-10px_10px_25px_rgba(14,22,41,0.3)] transition-colors hover:bg-[#1a2645]"
      >
        <span className="rotate-270 whitespace-nowrap">Enquiry</span>
      </button>

      <div
        data-enquiry-bar=""
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-[#E3E7F0] bg-white/95 px-3 py-2.5 shadow-[0_-6px_18px_rgba(15,23,42,0.08)] backdrop-blur transition-transform duration-300 md:hidden ${
          barShown && !isVisible ? "translate-y-0" : "translate-y-full"
        }`}
        aria-hidden={!barShown || isVisible}
      >
        <div className="flex items-center gap-2 pr-[72px]">
          <button
            type="button"
            tabIndex={barShown && !isVisible ? 0 : -1}
            onClick={() => setIsVisible(true)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#FA660F] px-3 font-[Poppins] text-[14px] font-semibold text-white cursor-pointer"
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            Talk to a counsellor, free
          </button>
        </div>
      </div>

      {isVisible && (
        <div
          data-enquiry-popup=""
          role="dialog"
          aria-modal="true"
          aria-label="Quick Enquiry"
          className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0E1629]/35 backdrop-blur-[2px] md:items-center"
        >
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-[#DDE3F0] bg-white shadow-[0_24px_54px_rgba(14,22,41,0.25)] md:w-107.5 md:rounded-2xl">
            <div className="flex items-center justify-between bg-[#0E1629] px-5 py-4">
              <h3 className="font-poppins text-[17px] font-semibold text-white">
                Quick Enquiry
              </h3>
              <button
                type="button"
                onClick={handleClose}
                className="cursor-pointer rounded-full p-1 text-white/80 hover:bg-white/10 hover:text-white"
                aria-label="Close enquiry form"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-5">
              <p className="font-poppins text-[14px] text-[#6B7280]">
                Share your details and our team will contact you shortly.
              </p>

              <input
                type="text"
                name="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your name"
                className="h-12 rounded-xl border border-[#E5E7EB] px-4 font-poppins text-[14px] outline-none focus:border-[#2F43F2]"
              />

              <input
                type="tel"
                name="phone"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="Phone number"
                className="h-12 rounded-xl border border-[#E5E7EB] px-4 font-poppins text-[14px] outline-none focus:border-[#2F43F2]"
              />

              <input
                type="email"
                name="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Email address (optional)"
                className="h-12 rounded-xl border border-[#E5E7EB] px-4 font-poppins text-[14px] outline-none focus:border-[#2F43F2]"
              />

              <select
                name="course"
                value={course}
                onChange={(event) => setCourse(event.target.value)}
                aria-label={abroad ? "Country you are interested in" : "Course you need help with"}
                className={`h-12 rounded-xl border border-[#E5E7EB] bg-white px-4 font-poppins text-[14px] outline-none focus:border-[#2F43F2] ${course ? "text-[#0E1629]" : "text-[#9CA3AF]"}`}
              >
                <option value="" disabled>
                  {abroad ? "Country you are interested in" : "Course you need help with"}
                </option>
                {(abroad ? ABROAD_ENQUIRY_COUNTRIES : COURSE_CHOICES).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-1 h-12 cursor-pointer rounded-xl bg-[#2F43F2] font-poppins text-[15px] font-semibold text-white transition-colors hover:bg-[#2437d1] disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isSubmitting ? "Submitting..." : "Submit"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
