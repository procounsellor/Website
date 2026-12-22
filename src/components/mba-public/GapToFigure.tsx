import { anyShort, gapHeading, gapHeadline, gapLines, type GapReport } from "@/lib/percentileGap";

/**
 * "How far from the minimum": the headline gap, one line per section (need +x / clears by x / +x above,
 * with what was entered and the official figure), and what the figure is (batch, kind, who it is for).
 * Renders nothing when there is no report or nothing to say.
 */
export default function GapToFigure({
  report,
  showNotChecked = true,
  className = "",
}: {
  report: GapReport | null | undefined;
  /** False where the surrounding text already asks for the missing sectional percentiles. */
  showNotChecked?: boolean;
  className?: string;
}) {
  if (!report) return null;
  const lines = gapLines(report, { notChecked: showNotChecked });
  if (lines.length === 0) return null;
  const headline = gapHeadline(report);
  const short = anyShort(report);
  return (
    <div
      data-testid="gap-to-figure"
      className={`rounded-lg border p-3 text-[13px] leading-6 ${short ? "border-rose-100 bg-rose-50/60 text-rose-900" : "border-slate-200 bg-slate-50 text-slate-700"} ${className}`}
    >
      {headline && <p className="font-semibold">{headline}</p>}
      <ul className="mt-0.5 space-y-0.5 tabular-nums">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="mt-1 text-[12px] leading-5 text-slate-500">{gapHeading(report)}</p>
    </div>
  );
}
