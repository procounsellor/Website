import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronRight, ExternalLink, Info, ShieldCheck, UserCheck } from "lucide-react";
import { EDITORIAL_AUTHOR, NOT_VERIFIED, REVIEWER, formatDay } from "@/lib/engMedColleges";

/**
 * Building blocks for the engineering and medical college pages: the same
 * visual language and byline as the MBA college pages, without their data.
 */

export interface Crumb {
  name: string;
  to?: string;
}

export function Crumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
      {items.map((c, i) => (
        <span key={c.name} className="inline-flex items-center gap-1.5">
          {i > 0 && <ChevronRight className="h-3.5 w-3.5" aria-hidden />}
          {c.to ? (
            <Link to={c.to} className="hover:text-[#2F43F2]">
              {c.name}
            </Link>
          ) : (
            <span className="font-medium text-slate-700" aria-current="page">
              {c.name}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}

/** Author, reviewer and last-updated date. */
export function Byline({ updated }: { updated: string }) {
  return (
    <p className="mt-4 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px] text-slate-500" data-testid="byline">
      <UserCheck className="h-4 w-4 text-[#2F43F2]" aria-hidden />
      <span>
        By <span className="font-medium text-slate-700">{EDITORIAL_AUTHOR}</span>
      </span>
      <span aria-hidden>·</span>
      <span>Reviewed by {REVIEWER}</span>
      <span aria-hidden>·</span>
      <span>Last updated {formatDay(updated)}</span>
    </p>
  );
}

export function VerifiedNote() {
  return (
    <p className="mt-1 inline-flex items-center gap-1.5 text-[12px] text-slate-500">
      <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden />
      Official sources only · each source shows the day we checked it
    </p>
  );
}

export interface SourceRef {
  title: string;
  url: string;
  retrievedAt: string;
}

/** "Source: <title> ↗ · last verified <day>" under every figure. */
export function Cite({ source }: { source: SourceRef }) {
  return (
    <p className="mt-2 text-[12px] leading-5 text-slate-500" data-testid="cite">
      Source:{" "}
      <a href={source.url} target="_blank" rel="noopener noreferrer" className="wrap-anywhere underline decoration-dotted underline-offset-2 hover:text-[#2F43F2]">
        {source.title}
        <ExternalLink className="ml-0.5 inline h-3 w-3 align-[-1px]" aria-hidden />
      </a>{" "}
      · last verified {formatDay(source.retrievedAt)}
    </p>
  );
}

export function NotVerified({ children }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 text-slate-500" data-testid="not-verified">
      <Info className="h-3.5 w-3.5" aria-hidden />
      {children ?? NOT_VERIFIED}
    </span>
  );
}

export function Section({ id, title, lead, children }: { id?: string; title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-[20px] border border-slate-200 bg-white p-5 md:p-7">
      <h2 className="font-[Poppins] text-[19px] font-semibold text-[#0E1629] md:text-[22px]">{title}</h2>
      {lead && <div className="mt-2 max-w-3xl text-[14.5px] leading-7 text-slate-700">{lead}</div>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export interface Fact {
  label: string;
  /** null renders "Not verified yet". */
  value: ReactNode | null;
}

export function KeyFacts({ facts }: { facts: Fact[] }) {
  return (
    <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-xl bg-slate-200 sm:grid-cols-2">
      {facts.map(({ label, value }) => (
        <div key={label} className="bg-white px-4 py-3.5">
          <dt className="font-[Poppins] text-[12.5px] text-slate-500">{label}</dt>
          <dd className="mt-0.5 font-[Poppins] text-[14px] font-medium leading-snug text-[#0E1629]">{value ?? <NotVerified />}</dd>
        </div>
      ))}
    </dl>
  );
}

export function TableWrap({ caption, children, minWidth = 560 }: { caption: string; children: ReactNode; minWidth?: number }) {
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full border-collapse text-left font-[Poppins] text-[13.5px]" style={{ minWidth }}>
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

export function Th({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return <th className={`border-b border-slate-200 px-2 py-2 text-[11.5px] font-semibold uppercase tracking-wide text-slate-500 ${className}`}>{children}</th>;
}

export function Td({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return <td className={`border-b border-slate-100 px-2 py-2.5 align-top text-slate-700 ${className}`}>{children}</td>;
}

export interface LinkItem {
  to: string;
  label: string;
  detail: string;
}

export function LinkCards({ items }: { items: LinkItem[] }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map((l) => (
        <li key={l.to}>
          <Link to={l.to} className="group flex h-full items-start justify-between gap-3 rounded-xl border border-slate-200 p-4 hover:border-[#2F43F2]/40 hover:bg-[#F5F7FF]">
            <span>
              <span className="block font-[Poppins] text-[14.5px] font-semibold text-[#0E1629]">{l.label}</span>
              <span className="mt-0.5 block text-[13px] text-slate-500">{l.detail}</span>
            </span>
            <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[#2F43F2]" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Steps({ steps }: { steps: string[] }) {
  return (
    <ol className="space-y-3 font-[Poppins] text-[14.5px] leading-relaxed text-slate-700">
      {steps.map((step, i) => (
        <li key={step} className="flex gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EEF0FE] text-[12px] font-semibold text-[#2F43F2]">{i + 1}</span>
          <span>{step}</span>
        </li>
      ))}
    </ol>
  );
}
