import type { PopupId, SitePopupsConfig } from "@/api/mbaSiteConfig";
import { featuredColleges } from "@/lib/featuredColleges";

/** The id the predictor pop-ups hold in the shared slot (src/lib/popupSlot.ts). */
export const PREDICTOR_POPUP_SLOT = "predictor-popup";

/**
 * Which pop-up a result may get (one at most): lowCatGuidance when it is on and
 * the overall percentile is strictly below its threshold, otherwise
 * partnerFeatured when it is on and has a college we hold data for.
 */
export function choosePredictorPopup(cfg: SitePopupsConfig, overallPercentile: number): PopupId | null {
  const low = cfg.popups.lowCatGuidance;
  if (low.enabled && low.thresholdPercentile !== null && overallPercentile < low.thresholdPercentile) return "lowCatGuidance";
  const partner = cfg.popups.partnerFeatured;
  if (partner.enabled && featuredColleges(partner.collegeSlugs).length > 0) return "partnerFeatured";
  return null;
}
