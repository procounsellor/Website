import { useEffect, type Dispatch, type SetStateAction } from "react";
import { readNumberParam } from "@/lib/predictorPrefill";
import { loadLastEligibilityInput } from "@/lib/mbaEligibilityInput";
import type { ProfileDraft } from "@/lib/iimCallPredictor";

/**
 * Prefill after mount (the prerendered HTML is always the empty form): a
 * percentile passed in the URL, else the last CAT college predictor check.
 */
export function useProfilePrefill(setDraft: Dispatch<SetStateAction<ProfileDraft>>) {
  useEffect(() => {
    const fromUrl = readNumberParam("percentile", { min: 0, max: 100 });
    if (fromUrl !== null) {
      setDraft((d) => ({ ...d, overall: fromUrl }));
      return;
    }
    const last = loadLastEligibilityInput();
    if (!last) return;
    setDraft((d) => ({
      ...d,
      overall: String(last.overall),
      varc: last.varc != null ? String(last.varc) : "",
      dilr: last.dilr != null ? String(last.dilr) : "",
      qa: last.qa != null ? String(last.qa) : "",
      category: last.category,
      pwd: last.pwd === true,
      gender: last.gender ?? "",
      workexMonths: last.workExMonths != null ? String(last.workExMonths) : d.workexMonths,
    }));
  }, [setDraft]);
}
