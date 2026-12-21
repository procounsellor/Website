import { useCallback, useEffect, useRef, useState } from "react";
import {
  loadSitePopupsConfig,
  popupPagePath,
  trackPopupEvent,
  type PopupConfig,
  type PopupEventType,
  type PopupId,
} from "@/api/mbaSiteConfig";
import { PREDICTOR_RESULTS_EVENT, type PredictorResultsDetail } from "@/lib/catCollegePredictor";
import { PREDICTOR_POPUP_SLOT, choosePredictorPopup } from "@/lib/predictorPopupChoice";
import { canShowPopup, isPrerenderEnv, recordPopupShown } from "@/lib/popupFrequency";
import { claimPopupSlot, releasePopupSlot } from "@/lib/popupSlot";
import { useAuthStore } from "@/store/AuthStore";
import FeaturedPartnerPopup from "@/components/mba-public/FeaturedPartnerPopup";
import LowCatGuidancePopup from "@/components/mba-public/LowCatGuidancePopup";

interface OpenPopup {
  id: PopupId;
  config: PopupConfig;
  percentile: number;
  page: string;
}

/**
 * The CAT College Predictor 2.0 pop-ups. They wait for the predictor's results
 * (the window event "pc:predictor-results" PredictorTierResults sends once the
 * results are on screen), never for a timer alone, and never in a prerender.
 * Then `startDelayMs`, the frequency limits and the shared pop-up slot decide:
 * if another pop-up holds the slot, nothing opens and a `suppressed` event is
 * counted.
 */
export default function PredictorPopups() {
  const [open, setOpen] = useState<OpenPopup | null>(null);
  /** A pop-up is waiting for its delay or is open: later results don't start another. */
  const busy = useRef(false);

  useEffect(() => {
    if (isPrerenderEnv()) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const onResults = (e: Event) => {
      const p = (e as CustomEvent<PredictorResultsDetail>).detail?.overallPercentile;
      if (typeof p !== "number" || !Number.isFinite(p) || busy.current) return;
      busy.current = true;
      const at = Date.now();
      void loadSitePopupsConfig().then((cfg) => {
        if (cancelled) return;
        const id = cfg ? choosePredictorPopup(cfg, p) : null;
        const config = cfg && id ? cfg.popups[id] : null;
        if (!id || !config || !canShowPopup(id, config)) {
          busy.current = false;
          return;
        }
        timer = setTimeout(() => {
          timer = null;
          if (cancelled) return;
          if (isPrerenderEnv() || !canShowPopup(id, config)) {
            busy.current = false;
            return;
          }
          const page = popupPagePath();
          if (useAuthStore.getState().isLoginToggle || !claimPopupSlot(PREDICTOR_POPUP_SLOT)) {
            trackPopupEvent({ popupId: id, configVersion: config.version, type: "suppressed", page });
            busy.current = false;
            return;
          }
          recordPopupShown(id);
          trackPopupEvent({ popupId: id, configVersion: config.version, type: "impression", page });
          setOpen({ id, config, percentile: p, page });
        }, Math.max(0, config.startDelayMs - (Date.now() - at)));
      });
    };

    window.addEventListener(PREDICTOR_RESULTS_EVENT, onResults);
    return () => {
      cancelled = true;
      if (timer !== null) clearTimeout(timer);
      window.removeEventListener(PREDICTOR_RESULTS_EVENT, onResults);
    };
  }, []);

  // Give the slot back if the page goes away while a pop-up is open.
  useEffect(() => {
    if (!open) return;
    return () => releasePopupSlot(PREDICTOR_POPUP_SLOT);
  }, [open]);

  const track = useCallback(
    (type: PopupEventType, collegeSlug?: string) => {
      if (!open) return;
      trackPopupEvent({ popupId: open.id, configVersion: open.config.version, type, page: open.page, ...(collegeSlug ? { collegeSlug } : {}) });
    },
    [open],
  );

  const close = useCallback(
    (dismissed: boolean) => {
      if (dismissed) track("dismiss");
      releasePopupSlot(PREDICTOR_POPUP_SLOT);
      busy.current = false;
      setOpen(null);
    },
    [track],
  );

  const refreshLowConfig = useCallback(async () => {
    const cfg = await loadSitePopupsConfig({ refresh: true });
    return cfg ? cfg.popups.lowCatGuidance : null;
  }, []);

  if (!open) return null;
  if (open.id === "lowCatGuidance") {
    return (
      <LowCatGuidancePopup
        config={open.config}
        percentile={open.percentile}
        page={open.page}
        onDismiss={() => close(true)}
        onDone={() => close(false)}
        onCtaClick={() => track("click")}
        refreshConfig={refreshLowConfig}
      />
    );
  }
  return (
    <FeaturedPartnerPopup
      config={open.config}
      onDismiss={() => close(true)}
      onCollegeClick={(slug) => {
        track("click", slug);
        close(false);
      }}
    />
  );
}
