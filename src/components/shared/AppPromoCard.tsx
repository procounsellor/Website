import { useEffect, useState } from "react";
import { Smartphone, X } from "lucide-react";
import { trackEvent } from "@/lib/analytics";
import { APP_BANNER_DISMISSED_KEY, APP_PROMO_CARD_ATTR, APP_STORE_URL, PLAY_STORE_URL } from "@/lib/appLinks";

/** Closed by the visitor: stays away this long (the same as the app popup). */
const DISMISSED_KEY = "pc_app_promo_card_dismissed_at";
const DISMISS_FOR_MS = 30 * 24 * 60 * 60 * 1000;


function dismissedRecently(): boolean {
  try {
    return Date.now() - Number(localStorage.getItem(DISMISSED_KEY) || 0) < DISMISS_FOR_MS;
  } catch {
    return false;
  }
}

/**
 * A compact, closable "Get the ProCounsel app" card for content pages (MBA
 * guides, college profiles, the CAT hub). Never inside a tool's result.
 *
 * Always in the prerendered HTML and the first render, so the page hydrates;
 * a visitor who closed it in the last 30 days has it removed after load. Pages
 * place it well below the first screen, so that removal never moves anything
 * the visitor can see (no layout shift); its own size is fixed (images have
 * width and height). One per page.
 */
export default function AppPromoCard({ page, className = "" }: { page: string; className?: string }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (dismissedRecently()) setHidden(true);
  }, []);

  if (hidden) return null;

  const dismiss = () => {
    setHidden(true);
    try {
      const now = String(Date.now());
      localStorage.setItem(DISMISSED_KEY, now);
      // Closing one app prompt closes both: the popup stays away for its 30 days too.
      localStorage.setItem(APP_BANNER_DISMISSED_KEY, now);
    } catch {
      // storage blocked: it simply shows again on the next page
    }
    trackEvent("app_promo", { action: "dismiss", page_path: page });
  };

  const store = (href: string, img: string, label: string, id: "play_store" | "app_store") => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackEvent("app_promo", { action: "click", store: id, page_path: page })}
      className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-800 hover:border-[#2F43F2] hover:text-[#2F43F2]"
    >
      <img src={img} alt="" width={20} height={20} loading="lazy" decoding="async" className="h-5 w-5" />
      {label}
    </a>
  );

  return (
    <aside
      {...{ [APP_PROMO_CARD_ATTR]: "" }}
      aria-label="ProCounsel app"
      className={`relative rounded-2xl border border-slate-200 bg-[#F8F9FF] p-4 pr-11 sm:p-5 sm:pr-12 ${className}`}
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Close the app card"
        className="absolute right-2 top-2 inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200/60 hover:text-slate-700"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[#2F43F2]" aria-hidden />
          <div>
            <p className="font-[Poppins] text-[15px] font-semibold text-slate-900">Get the ProCounsel app</p>
            <p className="mt-0.5 text-[13px] leading-5 text-slate-600">
              Talk to trusted counsellors and mentors from your phone.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {store(PLAY_STORE_URL, "/playstore.png", "Google Play", "play_store")}
          {store(APP_STORE_URL, "/appstore.png", "App Store", "app_store")}
        </div>
      </div>
    </aside>
  );
}
