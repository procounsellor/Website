import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { MBA_CATEGORIES } from "@/api/mba";
import type { ArchiveBatch, ArchivedSource, CutoffArchive, MbaCollege } from "@/data/mbaSnapshotTypes";
import { TableWrap, Td, Th, ThresholdCell } from "@/components/mba-public/MbaPublicUi";
import {
  archiveFor,
  NOT_FOUND_LABEL,
  PAST_YEARS_PATH,
  archiveKind,
  archiveProgramCodes,
  archiveRecords,
  cutoffTypeLabel,
  headlineOverall,
} from "@/lib/mbaArchive";
import { formatDay, isPublished, pct } from "@/lib/mbaPublic";

/**
 * Past years' CAT cut-offs of one IIM (cutoff-archive/), shown on its cut-off
 * tab: a trend of the General overall figure, then every batch's table by
 * category with its official document. Missing batches say so; nothing is
 * filled in.
 */

const linkClass = "underline decoration-dotted underline-offset-2 hover:text-[#2F43F2]";

/** "Official document ↗ · archived copy we read ↗" for one source. */
export function ArchiveSourceLinks({ source, label = "Official document" }: { source: ArchivedSource; label?: string }) {
  if (source.offlineSince && source.archiveUrl) {
    return (
      <span className="text-[12px] leading-5 text-slate-500">
        <a href={source.archiveUrl} target="_blank" rel="noopener noreferrer" title={`Archived copy of: ${source.title}`} className={`wrap-anywhere ${linkClass}`}>
          {label} (archived copy)
          <ExternalLink className="ml-0.5 inline h-3 w-3 align-[-1px]" aria-hidden />
        </a>
        {" · "}no longer on the IIM&rsquo;s site (checked {formatDay(source.offlineSince)})
      </span>
    );
  }
  return (
    <span className="text-[12px] leading-5 text-slate-500">
      <a href={source.url} target="_blank" rel="noopener noreferrer" title={source.title} className={`wrap-anywhere ${linkClass}`}>
        {label}
        <ExternalLink className="ml-0.5 inline h-3 w-3 align-[-1px]" aria-hidden />
      </a>
      {source.archiveUrl && (
        <>
          {" · "}
          <a href={source.archiveUrl} target="_blank" rel="noopener noreferrer" title={`Archived copy of: ${source.title}`} className={linkClass}>
            archived copy we read
          </a>
        </>
      )}
      {source.retrievedAt ? <> · checked {formatDay(source.retrievedAt)}</> : null}
    </span>
  );
}

export function TentativeBadge() {
  return (
    <span className="ml-1.5 inline-block rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800">
      Tentative
    </span>
  );
}

/** One plotted point per found batch with an overall figure; the line breaks at a missing batch. */
function TrendChart({ archive }: { archive: CutoffArchive }) {
  const points = archive.batches.map((b) => ({ batch: b.batch, value: headlineOverall(b) }));
  const values = points.map((p) => p.value).filter((v): v is number => v !== null);
  if (values.length < 2) return null;
  const W = 560;
  const H = 150;
  const PAD = { l: 34, r: 16, t: 22, b: 26 };
  const lo = Math.max(0, Math.floor((Math.min(...values) - 5) / 5) * 5);
  const hi = 100;
  const x = (i: number) => PAD.l + (i * (W - PAD.l - PAD.r)) / (points.length - 1);
  const y = (v: number) => PAD.t + ((hi - v) * (H - PAD.t - PAD.b)) / (hi - lo);
  const segments: string[] = [];
  let current: string[] = [];
  points.forEach((p, i) => {
    if (p.value === null) {
      if (current.length > 1) segments.push(current.join(" "));
      current = [];
      return;
    }
    current.push(`${x(i).toFixed(1)},${y(p.value).toFixed(1)}`);
  });
  if (current.length > 1) segments.push(current.join(" "));
  const label = `General overall ${archiveKind(archive) === "applied_cutoff" ? "cut-off" : "minimum"} by batch: ${points
    .map((p) => `${p.batch} ${p.value === null ? "not shown" : p.value}`)
    .join(", ")}`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full max-w-[560px]">
      {[lo, hi].map((v) => (
        <g key={v}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="#E2E8F0" />
          <text x={PAD.l - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#64748B">
            {v}
          </text>
        </g>
      ))}
      {segments.map((s) => (
        <polyline key={s} points={s} fill="none" stroke="#2F43F2" strokeWidth="2" />
      ))}
      {points.map((p, i) => (
        <g key={p.batch}>
          {p.value !== null && (
            <>
              <circle cx={x(i)} cy={y(p.value)} r="3.5" fill="#2F43F2" />
              <text x={x(i)} y={y(p.value) - 8} textAnchor="middle" fontSize="11" fontWeight="600" fill="#0E1629">
                {pct(p.value)}
              </text>
            </>
          )}
          <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#64748B">
            {p.batch}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** General, non-PwD, flagship figures per batch: the trend, as a table (and a small chart). */
export function ArchiveTrend({ inst, archive }: { inst: MbaCollege; archive: CutoffArchive }) {
  return (
    <div className="space-y-3">
      <TrendChart archive={archive} />
      <TableWrap caption={`${inst.shortName} General (non-PwD) CAT percentiles by batch, 2021-23 to 2026-28`}>
        <thead>
          <tr>
            <Th>Batch</Th>
            <Th>CAT</Th>
            <Th>General: overall · VARC / DILR / QA</Th>
            <Th>Source</Th>
          </tr>
        </thead>
        <tbody>
          {archive.batches.map((b) => (
            <tr key={b.batch}>
              <Td className="whitespace-nowrap font-medium">
                {b.batch}
                {b.tentative && <TentativeBadge />}
              </Td>
              <Td className="tabular-nums">{b.catYear}</Td>
              <Td>
                {b.status === "found" ? (
                  <ThresholdCell records={archiveRecords(b, "General", false)} />
                ) : (
                  <span className="text-slate-500">{NOT_FOUND_LABEL}</span>
                )}
              </Td>
              <Td>{b.source ? <ArchiveSourceLinks source={b.source} /> : <span className="text-slate-400">—</span>}</Td>
            </tr>
          ))}
        </tbody>
      </TableWrap>
    </div>
  );
}

/** One batch, every category, PwD and non-PwD, one table per programme. */
export function ArchiveBatchTables({ inst, batch }: { inst: MbaCollege; batch: ArchiveBatch }) {
  if (batch.status !== "found") {
    return (
      <p className="text-[14px] text-slate-600">
        <strong className="font-semibold text-slate-800">{NOT_FOUND_LABEL}.</strong> We could not find an official{" "}
        {inst.shortName} document with CAT percentile figures for the {batch.batch} batch (CAT {batch.catYear}), so none
        are shown. ProCounsel does not estimate missing years.
      </p>
    );
  }
  const codes = archiveProgramCodes(batch);
  return (
    <div className="space-y-4">
      {codes.map((code) => {
        const name = code ? (inst.programs.find((p) => p.code === code)?.name ?? code) : (inst.programs[0]?.name ?? null);
        return (
          <div key={code ?? "flagship"}>
            {codes.length > 1 && <h4 className="mb-2 text-[14px] font-semibold text-slate-800">{name ?? code}</h4>}
            <TableWrap caption={`${inst.shortName} ${code ?? ""} CAT percentiles, ${batch.batch} batch, by category`.replace(/\s+/g, " ")}>
              <thead>
                <tr>
                  <Th>Category</Th>
                  <Th>Non-PwD</Th>
                  <Th>PwD</Th>
                </tr>
              </thead>
              <tbody>
                {MBA_CATEGORIES.map((c) => (
                  <tr key={c.id}>
                    <Td className="font-medium">{c.label}</Td>
                    <Td>
                      <ThresholdCell records={archiveRecords(batch, c.id, false, code)} />
                    </Td>
                    <Td>
                      <ThresholdCell records={archiveRecords(batch, c.id, true, code)} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </div>
        );
      })}
      {batch.source && (
        <p>
          <ArchiveSourceLinks source={batch.source} label={batch.source.title} />
        </p>
      )}
      {batch.extraSources.length > 0 && (
        <ul className="space-y-1">
          {batch.extraSources.map((s) => (
            <li key={`${s.url}|${s.title}`}>
              <ArchiveSourceLinks source={s} label={`Also: ${s.title}`} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The "past years" block of an IIM's cut-off tab. */
export function PastYearsCutoffs({ inst, archive }: { inst: MbaCollege; archive: CutoffArchive }) {
  const applied = archiveKind(archive) === "applied_cutoff";
  const newestFirst = [...archive.batches].reverse();
  return (
    <div className="space-y-6">
      <p className="max-w-3xl text-[14.5px] leading-7 text-slate-700">
        {applied ? (
          <>
            These are the <strong className="font-semibold">cut-offs {inst.shortName} says it applied</strong> to prepare its
            first shortlist for each batch, as printed in its own admission documents. Those called for interviews scored
            higher.
          </>
        ) : (
          <>
            These are the <strong className="font-semibold">minimum percentiles {inst.shortName} published</strong> for each
            batch&rsquo;s first shortlisting stage, from its own admission documents. They are minimums, not the percentiles
            at which interview calls closed.
          </>
        )}{" "}
        Cells show the overall figure in bold, then VARC / DILR / QA (&ldquo;—&rdquo; = none set).
        {isPublished(PAST_YEARS_PATH) && (
          <>
            {" "}
            <Link to={PAST_YEARS_PATH} className="font-medium text-[#2F43F2] underline">
              Compare every IIM&rsquo;s past cut-offs
            </Link>
            .
          </>
        )}
      </p>
      <div>
        <h3 className="mb-2 font-[Poppins] text-[16px] font-semibold">
          General category trend, {archive.batches[0].batch} to {archive.batches[archive.batches.length - 1].batch}
        </h3>
        <ArchiveTrend inst={inst} archive={archive} />
      </div>
      <div className="space-y-3">
        <h3 className="font-[Poppins] text-[16px] font-semibold">Every category, batch by batch</h3>
        {newestFirst.map((b, i) => (
          <details key={b.batch} open={i === 0} className="rounded-2xl border border-slate-200 bg-white p-4">
            <summary className="cursor-pointer text-[14.5px] font-semibold text-slate-800">
              {b.batch} batch (CAT {b.catYear})
              {b.status === "found" ? (
                <span className="ml-2 text-[12.5px] font-medium text-slate-500">{cutoffTypeLabel(b)}</span>
              ) : (
                <span className="ml-2 text-[12.5px] font-medium text-slate-500">{NOT_FOUND_LABEL}</span>
              )}
              {b.tentative && <TentativeBadge />}
            </summary>
            <div className="mt-3">
              {b.tentative && (
                <p className="mb-3 text-[13px] text-amber-800">
                  The official document marks this table as tentative.
                </p>
              )}
              <ArchiveBatchTables inst={inst} batch={b} />
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}

/**
 * The cut-off tab's past-years block, loaded lazily (React.lazy in CollegeTabPage) so the
 * archive data stays out of the tab's main chunk. Renders nothing for an IIM without one.
 */
export function PastYearsForCollege({ inst }: { inst: MbaCollege }) {
  const archive = archiveFor(inst.slug);
  return archive ? <PastYearsCutoffs inst={inst} archive={archive} /> : null;
}

/** A compact cell for the all-IIM hub: General, non-PwD, flagship. */
export function GeneralArchiveCell({ batch }: { batch: ArchiveBatch }) {
  if (batch.status !== "found") return <span className="text-[12.5px] text-slate-500">{NOT_FOUND_LABEL}</span>;
  const records = archiveRecords(batch, "General", false);
  return (
    <span className="flex flex-col gap-0.5">
      <ThresholdCell records={records} />
      {batch.tentative && (
        <span>
          <TentativeBadge />
        </span>
      )}
      {batch.source && (
        <a
          href={batch.source.url}
          target="_blank"
          rel="noopener noreferrer"
          title={batch.source.title}
          className="text-[11.5px] text-slate-500 underline decoration-dotted underline-offset-2 hover:text-[#2F43F2]"
        >
          Source
        </a>
      )}
    </span>
  );
}
