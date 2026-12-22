import { Link } from "react-router-dom";
import { ArrowRight, ExternalLink } from "lucide-react";
import { BUILD_DATE } from "@/lib/clientReady";
import { formatDay, isPublished } from "@/lib/mbaPublic";
import { MBA_PATHS } from "@/lib/mbaRoutes.mjs";
import { catWhatsNew, type CatWhatsNewEntry } from "@/content/catWhatsNew";

const isExternal = (href: string) => /^https?:\/\//.test(href);

function dateLabel(e: CatWhatsNewEntry, today: string): string {
  const day = formatDay(e.date);
  if (e.dateKind === "checked") return `Checked ${day}`;
  return e.date > today ? `${day} · upcoming` : day;
}

/**
 * "What's New": the latest dated official updates for CAT 2026 admissions
 * (content/catWhatsNew.ts), on the CAT hub and the CAT exam page. Built from
 * BUILD_DATE so the prerendered list and the first render agree.
 */
export default function CatWhatsNew({ limit = 7, today = BUILD_DATE }: { limit?: number; today?: string }) {
  const entries = catWhatsNew(today).slice(0, limit);
  const changes = MBA_PATHS.admissionChanges;
  return (
    <section aria-labelledby="cat-whats-new" className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 id="cat-whats-new" className="font-[Poppins] text-[18px] font-semibold text-[#0E1629]">
        What&rsquo;s new for CAT 2026 admissions
      </h2>
      <ol className="mt-3 divide-y divide-slate-100">
        {entries.map((e) => (
          <li key={e.id} data-entry={e.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:gap-4">
            <time dateTime={e.date} className="shrink-0 text-[12.5px] font-semibold tabular-nums text-slate-500 sm:w-40">
              {dateLabel(e, today)}
            </time>
            <div className="min-w-0 text-[14.5px] leading-6 text-slate-700">
              <p>
                {e.text}{" "}
                {isExternal(e.href) ? (
                  <a href={e.href} target="_blank" rel="noopener noreferrer" className="font-medium text-[#2F43F2] hover:underline">
                    Details
                  </a>
                ) : (
                  <Link to={e.href} className="font-medium text-[#2F43F2] hover:underline">
                    Details
                  </Link>
                )}
              </p>
              {e.source?.url && (
                <p className="mt-0.5 text-[12px] text-slate-500">
                  Source:{" "}
                  <a href={e.source.url} target="_blank" rel="noopener noreferrer" className="underline decoration-dotted underline-offset-2 hover:text-[#2F43F2]">
                    {e.source.title}
                    <ExternalLink className="ml-0.5 inline h-3 w-3 align-[-1px]" aria-hidden />
                  </a>
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
      {isPublished(changes) && (
        <Link to={changes} className="mt-2 inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#2F43F2] hover:underline">
          What changed for CAT 2026 admissions, IIM by IIM <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
    </section>
  );
}
