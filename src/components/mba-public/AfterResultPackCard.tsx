import { Link } from "react-router-dom";
import { ArrowRight, FileDown } from "lucide-react";
import { isPublished } from "@/lib/mbaPublic";
import { MBA_PATHS } from "@/lib/mbaRoutes.mjs";

/**
 * The link to the CAT 2026 after-result pack, for the result page, the MBA hub,
 * the IIM call predictor and the shortlisting criteria page. Renders nothing
 * while the pack is not a published route.
 */
export default function AfterResultPackCard({ className = "" }: { className?: string }) {
  if (!isPublished(MBA_PATHS.afterResultPack)) return null;
  return (
    <aside
      aria-label="CAT 2026 after-result pack"
      className={`flex flex-col gap-3 rounded-2xl border border-[#2F43F2]/25 bg-[#2F43F2]/[0.04] p-5 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <p className="flex gap-3 text-[14px] leading-6 text-slate-700">
        <FileDown className="mt-0.5 h-5 w-5 shrink-0 text-[#2F43F2]" aria-hidden />
        <span>
          <span className="block font-[Poppins] text-[15px] font-semibold text-[#0E1629]">CAT 2026 after-result pack (free PDF)</span>
          Every IIM&rsquo;s shortlisting weights and minimum percentiles by category, each with its official source, plus WAT,
          GD and PI practice topics and an after-result checklist. Free with a one-time-code login.
        </span>
      </p>
      <Link
        to={MBA_PATHS.afterResultPack}
        className="inline-flex shrink-0 items-center justify-center rounded-xl bg-[#2F43F2] px-4 py-2.5 text-[13.5px] font-semibold text-white hover:bg-[#2335d0]"
      >
        Get the pack <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden />
      </Link>
    </aside>
  );
}
