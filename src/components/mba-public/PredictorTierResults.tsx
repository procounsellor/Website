import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Info } from "lucide-react";
import {
  PREDICTOR_RESULTS_EVENT,
  SAFER_MARGIN,
  TIER_LABEL,
  TIER_ORDER,
  tierCounts,
  type Badge,
  type PredictorOutput,
  type PredictorResultsDetail,
  type PredictorRow,
  type Tier,
} from "@/lib/catCollegePredictor";
import { formatDay } from "@/lib/mbaPublic";
import GapToFigure from "@/components/mba-public/GapToFigure";

const TONE: Record<Tier, string> = {
  DREAM: "border-violet-200 bg-violet-50 text-violet-800",
  TARGET: "border-sky-200 bg-sky-50 text-sky-800",
  PROFILE_BASED: "border-slate-200 bg-slate-50 text-slate-700",
  SAFER: "border-emerald-200 bg-emerald-50 text-emerald-800",
  INTERNATIONAL: "border-indigo-200 bg-indigo-50 text-indigo-800",
  BELOW_MINIMUM: "border-rose-200 bg-rose-50 text-rose-800",
  NOT_VERIFIED: "border-amber-200 bg-amber-50 text-amber-900",
  EXCLUDED: "border-slate-200 bg-white text-slate-600",
};

const BLURB: Record<Tier, string> = {
  DREAM: "Your percentile is below the shortlist or closing figure the college published.",
  TARGET: `Your percentile is at the published figure or up to ${SAFER_MARGIN} points above it.`,
  PROFILE_BASED:
    "The published rules stop at a minimum you meet, or no figure is published: selection depends on the rest of your profile.",
  SAFER: `Your percentile is ${SAFER_MARGIN} or more points above the published figure, with every published sectional met.`,
  INTERNATIONAL: "Campuses abroad that admit through their own process.",
  BELOW_MINIMUM: "A published CAT or academic minimum is not met.",
  NOT_VERIFIED: "We have not verified these colleges' criteria yet.",
  EXCLUDED: "These colleges do not accept CAT for this batch.",
};

const BADGE_TONE: Record<Badge, string> = {
  Stale: "bg-amber-100 text-amber-900",
  "Not Verified": "bg-slate-200 text-slate-700",
};

function Badges({ badges }: { badges: Badge[] }) {
  if (badges.length === 0) return null;
  return (
    <>
      {badges.map((b) => (
        <span key={b} className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${BADGE_TONE[b]}`}>
          {b}
        </span>
      ))}
    </>
  );
}

function Row({ r }: { r: PredictorRow }) {
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4" data-slug={r.slug}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 font-[Poppins] text-[15px] font-semibold text-[#0E1629]">
          {r.path ? (
            <Link to={r.path} className="hover:text-[#2F43F2] hover:underline">
              {r.name}
            </Link>
          ) : (
            r.name
          )}
        </p>
        <Badges badges={r.badges} />
      </div>
      <p className="mt-0.5 text-[12.5px] text-slate-500">
        {[r.programme, r.nirfRank ? `NIRF Management #${r.nirfRank}` : null].filter(Boolean).join(" · ")}
      </p>
      <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-slate-600">
        <div className="flex gap-1">
          <dt className="text-slate-400">Admission batch</dt>
          <dd className="font-medium">{r.admissionBatch || "Not Verified"}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-slate-400">Gate</dt>
          <dd className="font-medium">{r.gateLabel ?? "Not Verified"}</dd>
        </div>
        {r.batchLabel && r.batchLabel !== r.admissionBatch && (
          <div className="flex gap-1">
            <dt className="text-slate-400">Figures</dt>
            <dd className="font-medium">{r.batchLabel}</dd>
          </div>
        )}
      </dl>
      <ul className="mt-2 space-y-1 text-[13px] leading-6 text-slate-700">
        {r.reasons.map((reason) => (
          <li key={reason} className="wrap-anywhere">
            {reason}
          </li>
        ))}
      </ul>
      {/* Need +x (Dream, below a minimum) or +x above (Target, Safer), from the verified figure that set the tier.
          Profile-based rows already ask for any missing sectional in their reasons. */}
      <GapToFigure report={r.gap} showNotChecked={r.tier !== "PROFILE_BASED"} className="mt-2" />
      {r.history.length > 0 && (
        <div className="mt-2 rounded-lg bg-slate-50 p-3 text-[12.5px] leading-5 text-slate-600">
          <p className="font-semibold text-slate-700">For reference only (not used for this result)</p>
          <ul className="mt-1 space-y-1.5">
            {r.history.map((h, i) => (
              <li key={i} className="wrap-anywhere">
                <span className="mr-1.5 inline-flex gap-1 align-middle">
                  <Badges badges={h.badges} />
                </span>
                {h.gateLabel}, {h.criterion.batch}, {h.criterion.category}:{" "}
                {h.criterion.kind === "composite_cutoff"
                  ? `${h.criterion.metric} ${h.criterion.value} of ${h.criterion.scale}`
                  : h.criterion.overall !== null
                    ? `${h.criterion.overall} percentile`
                    : "no overall figure"}
                . {h.why}{" "}
                <a href={h.criterion.source.url} target="_blank" rel="noopener noreferrer" className="underline decoration-dotted underline-offset-2 hover:text-[#2F43F2]">
                  Source
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {r.otherRules.length > 0 && (
        <details className="mt-2 text-[12.5px] leading-5 text-slate-600">
          <summary className="cursor-pointer font-medium text-slate-700">Other published eligibility rules (not checked)</summary>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {r.otherRules.map((rule) => (
              <li key={rule} className="wrap-anywhere">
                {rule}
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="mt-2 text-[12px] text-slate-500">
        {r.source ? (
          <>
            Source:{" "}
            <a href={r.source.url} target="_blank" rel="noopener noreferrer" className="wrap-anywhere underline decoration-dotted underline-offset-2 hover:text-[#2F43F2]">
              {r.source.title}
            </a>
            {r.retrievedAt ? `, read ${formatDay(r.retrievedAt)}` : ""}
          </>
        ) : (
          <span className="font-medium">Not Verified: no official source on record yet.</span>
        )}
      </p>
    </li>
  );
}

/**
 * CAT College Predictor 2.0 results: counts, then one group per tier, each row
 * with its reasons, gate, batch, source and read date. Announces itself with
 * `onResults` and the window event "pc:predictor-results" so later pop-ups can
 * hook in (only when `announce` is true, i.e. the result is visible).
 */
export default function PredictorTierResults({
  output,
  overallPercentile,
  graduationBasis,
  onResults,
  announce = true,
}: {
  output: PredictorOutput;
  overallPercentile: number;
  /** How the graduation % was obtained ("CGPA 8.2 × 9.5 (CBSE-style formula, chosen by you) = 77.9%"). */
  graduationBasis?: string | null;
  onResults?: (detail: PredictorResultsDetail) => void;
  announce?: boolean;
}) {
  useEffect(() => {
    if (!announce || !output.available) return;
    const detail: PredictorResultsDetail = { overallPercentile, counts: tierCounts(output) };
    onResults?.(detail);
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(PREDICTOR_RESULTS_EVENT, { detail }));
  }, [announce, output, overallPercentile, onResults]);

  if (!output.available) {
    return (
      <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-[13.5px] leading-6 text-amber-900">
        <Info className="mt-1 h-4 w-4 shrink-0" aria-hidden />
        The all-colleges list is being updated with each college&rsquo;s official criteria and is not available right
        now. The IIM check above still works.
      </p>
    );
  }
  const counts = tierCounts(output);
  const shown = TIER_ORDER.filter((t) => counts[t] > 0);
  return (
    <div className="space-y-6" aria-live="polite">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {shown.map((t) => (
          <a key={t} href={`#tier-${t.toLowerCase()}`} className={`rounded-xl border p-3 ${TONE[t]}`}>
            <p className="text-[22px] font-semibold tabular-nums">{counts[t]}</p>
            <p className="text-[12.5px] font-medium">{TIER_LABEL[t]}</p>
          </a>
        ))}
      </div>
      {graduationBasis && <p className="text-[12.5px] text-slate-500">Graduation used: {graduationBasis}.</p>}
      {shown.map((t) => (
        <section key={t} id={`tier-${t.toLowerCase()}`} className="scroll-mt-24">
          <h3 className="font-[Poppins] text-[16px] font-semibold text-[#0E1629]">
            {TIER_LABEL[t]} ({counts[t]})
          </h3>
          <p className="mt-0.5 text-[13px] text-slate-600">{BLURB[t]}</p>
          <ul className="mt-3 space-y-2.5">
            {output.groups[t].map((r) => (
              <Row key={r.slug} r={r} />
            ))}
          </ul>
        </section>
      ))}
      <p className="rounded-xl border border-slate-200 bg-white p-4 text-[12.5px] leading-6 text-slate-600">
        Every tier comes from the figures each college published for the batch shown, compared with what you entered.
        {output.asOf ? ` Criteria data as of ${formatDay(output.asOf)}.` : ""}{" "}
        <strong className="text-slate-800">Not a guarantee of a call or admission. No probabilities are estimated.</strong>
      </p>
    </div>
  );
}
