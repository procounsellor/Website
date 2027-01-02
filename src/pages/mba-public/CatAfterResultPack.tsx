import { useRef } from "react";
import { Link, Navigate } from "react-router-dom";
import { CheckCircle2, ClipboardList, FileDown, ListChecks, MessagesSquare, Scale } from "lucide-react";
import PageSEO from "@/components/SEO/PageSEO";
import LoginGate from "@/components/leads/LoginGate";
import {
  Card,
  Cite,
  Container,
  FaqList,
  Hero,
  MbaConversion,
  MbaToolsNav,
  MinimumsCaveat,
  PageShell,
  RelatedMbaPages,
  Section,
  SourcesList,
  TableWrap,
  Td,
  Th,
  ThresholdCell,
} from "@/components/mba-public/MbaPublicUi";
import { MBA_CATEGORIES } from "@/api/mba";
import {
  CHECKLIST,
  NOT_VERIFIED,
  PACK_COUNTS,
  PACK_PATH,
  PACK_PUBLISHED,
  PACK_UPDATED,
  batchLabel,
  criteriaRows,
  minimumRows,
  minimumsOnLatestCount,
  packSources,
  type MinimumRow,
} from "@/content/catAfterResultPack";
import { GD_TOPICS, PI_PRACTICE_QUESTIONS, QUESTION_BANK_PATH, WAT_PRACTICE_TOPICS, WAT_TOPICS_PATH } from "@/content/mbaWatPiGuides";
import { GDPI_PLAN_PATH } from "@/content/mbaInterviewGuides";
import { useSignedIn } from "@/lib/loginGate";
import {
  LAST_VERIFIED,
  LATEST_POLICY_BATCH,
  articleJsonLd,
  breadcrumbJsonLd,
  faqJsonLd,
  formatDay,
  isPublished,
  mbaCrumbs,
  type Faq,
} from "@/lib/mbaPublic";
import { MBA_PATHS } from "@/lib/mbaRoutes.mjs";

const CRUMBS = mbaCrumbs({ name: "Resources", to: MBA_PATHS.resources }, { name: "CAT 2026 after-result pack" });
const TITLE = "CAT 2026 After-Result Pack: IIM Criteria PDF";
const H1 = "CAT 2026 After-Result Pack: IIM Shortlisting Criteria, Minimum Percentiles and GD-PI Topics";
const DESCRIPTION =
  "Free PDF for after the CAT 2026 result: every IIM's shortlisting weights and minimum percentiles by category, with sources, plus WAT, GD and PI topics.";

const CRITERIA = criteriaRows();
const MINIMUMS = minimumRows(false);
const MINIMUMS_PWD = minimumRows(true);
const SOURCES = packSources();
/** IIMs whose minimums in the pack are already for the latest batch. */
const ON_LATEST = minimumsOnLatestCount();
const GATE_SEARCH = { exam: "CAT", tool: "CAT 2026 after-result pack", summary: "opened the CAT 2026 after-result pack" };

const INSIDE = [
  {
    icon: Scale,
    part: "Part A",
    title: "IIM shortlisting criteria",
    text: `How each of the ${PACK_COUNTS.iims} IIMs ranks candidates for the interview: the parts of its composite score and their weights, the factors used, the policy batch (${PACK_COUNTS.latestPolicies} already ${LATEST_POLICY_BATCH}, the rest labelled as last year's) and a link to the policy.`,
  },
  {
    icon: ListChecks,
    part: "Part B",
    title: "Minimum CAT percentiles by category",
    text: "Each IIM's published overall and sectional minimums for General, EWS, NC-OBC, SC and ST candidates, non-PwD and PwD, with the batch and the official source on every row.",
  },
  {
    icon: MessagesSquare,
    part: "Part C",
    title: "WAT, GD and PI practice topics",
    text: `${PACK_COUNTS.wat} WAT topics across economy, business, technology, society, policy, ethics and abstract themes, ${PACK_COUNTS.gd} GD topics and ${PACK_COUNTS.pi} PI practice questions, written by ProCounsel for practice.`,
  },
  {
    icon: ClipboardList,
    part: "Part D",
    title: "After-result checklist",
    text: `${PACK_COUNTS.checklist} steps from scorecard to interview calls. The only dates are the CAT Centre's and the IIMs' own; where none is announced, the pack says so.`,
  },
];

const FAQS: Faq[] = [
  {
    q: "What is in the CAT 2026 after-result pack?",
    a: `Four parts: every IIM's interview-shortlisting weights (Part A), each IIM's minimum CAT percentiles by category (Part B), ${PACK_COUNTS.wat} WAT, ${PACK_COUNTS.gd} GD and ${PACK_COUNTS.pi} PI practice topics (Part C) and a short after-result checklist (Part D). Every figure shows its policy batch and links to the official document.`,
  },
  {
    q: "Is the pack free?",
    a: "Yes. Log in with your mobile number and a one-time code, and the pack opens on this page. You can then save it as a PDF.",
  },
  {
    q: "Are these the IIM cut-offs for CAT 2026?",
    a: `They are the minimum percentiles each IIM publishes for its first shortlisting stage, not closing cut-offs. ${ON_LATEST} of the ${PACK_COUNTS.iims} IIMs' rows are already from ${LATEST_POLICY_BATCH} policies; the others are last year's, labelled with the batch, until each IIM publishes. Interview calls usually go well above the minimums.`,
  },
  {
    q: "Were these WAT and GD topics asked at the IIMs?",
    a: "No. They are practice topics written by ProCounsel for preparation. No IIM has announced its 2027 topics, and topics are usually revealed only on the day.",
  },
  {
    q: "Does the pack tell me whether I will get an IIM call?",
    a: "No. It sets out each IIM's published rules so you can see where you stand. Shortlists depend on the whole applicant pool, and nothing in the pack guarantees a call or admission. The IIM call predictor applies each formula to your own numbers.",
  },
  {
    q: "How do I download the pack as a PDF?",
    a: "After logging in, press Download PDF above the pack. A print window opens with only the pack in it; choose Save as PDF as the destination.",
  },
  {
    q: "How current is the data?",
    a: `The figures are from each IIM's admission policy as last checked on ${LAST_VERIFIED}. Every row shows the batch it applies to and links to the document, so you can check it yourself.`,
  },
];

// ── PDF (print) ──────────────────────────────────────────────────────────────

const PDF_CSS = `
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0e1629; font-size: 11px; line-height: 1.45; margin: 0; }
  h2 { font-size: 16px; margin: 18px 0 6px; page-break-after: avoid; }
  h3 { font-size: 13px; margin: 12px 0 4px; page-break-after: avoid; }
  p, li { margin: 3px 0; }
  table { width: 100%; border-collapse: collapse; margin: 6px 0 10px; font-size: 10px; }
  th, td { border: 1px solid #cbd5e1; padding: 4px 5px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; }
  tr { page-break-inside: avoid; }
  a { color: #1e3a8a; text-decoration: underline; }
  .flex-col > span { display: block; }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  svg { display: none; }
  [data-no-print] { display: none !important; }
`;

/** Opens only the pack in a print window, so "Save as PDF" gives a clean document. */
function downloadPackPdf(node: HTMLElement | null) {
  if (!node) return;
  const clone = node.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("[data-no-print]").forEach((n) => n.remove());
  const w = window.open("", "_blank");
  if (!w) {
    // Pop-ups blocked: print this page instead (the browser still offers Save as PDF).
    window.print();
    return;
  }
  w.document.open();
  w.document.write(
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>ProCounsel CAT 2026 After-Result Pack</title><style>${PDF_CSS}</style></head><body>${clone.outerHTML}</body></html>`,
  );
  w.document.close();
  w.focus();
  w.setTimeout(() => w.print(), 300);
}

// ── The pack ─────────────────────────────────────────────────────────────────

function BatchCell({ batch, lastYear }: { batch: string | null; lastYear: boolean }) {
  if (!batch) return <span className="text-slate-400">{NOT_VERIFIED}</span>;
  return (
    <>
      {batchLabel(batch)}
      {lastYear && <span className="mt-0.5 block text-[11.5px] font-medium text-amber-700">last year&rsquo;s policy</span>}
    </>
  );
}

function SourceLink({ source }: { source: { url: string | null; title: string } | null }) {
  if (!source?.url) return <span className="text-slate-400">{NOT_VERIFIED}</span>;
  return (
    <a
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
      title={source.title}
      className="text-[12px] text-slate-600 underline decoration-dotted underline-offset-2 hover:text-[#2F43F2]"
    >
      Official policy
    </a>
  );
}

function MinimumsTable({ rows, pwd }: { rows: MinimumRow[]; pwd: boolean }) {
  return (
    <TableWrap caption={`Minimum CAT percentiles by category, ${pwd ? "PwD" : "non-PwD"} candidates`}>
      <thead>
        <tr>
          <Th>IIM</Th>
          <Th>Batch</Th>
          {MBA_CATEGORIES.map((c) => (
            <Th key={c.id}>{c.label}</Th>
          ))}
          <Th>Source</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <Td className="font-semibold">{r.label}</Td>
            <Td className="text-[12.5px]">
              <BatchCell batch={r.batch} lastYear={r.lastYear} />
            </Td>
            {r.byCategory.map((records, i) => (
              <Td key={MBA_CATEGORIES[i].id}>
                <ThresholdCell records={records} />
              </Td>
            ))}
            <Td>
              <SourceLink source={r.source} />
            </Td>
          </tr>
        ))}
      </tbody>
    </TableWrap>
  );
}

function Pack() {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="space-y-5">
      <div data-no-print className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[14px] leading-6 text-emerald-900">
          <CheckCircle2 className="mr-1.5 inline h-4 w-4 align-[-2px]" aria-hidden />
          Your pack is ready. Save it as a PDF to keep it with you through the interview season.
        </p>
        <button
          type="button"
          onClick={() => downloadPackPdf(ref.current)}
          className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#2F43F2] px-5 py-3 text-[14px] font-semibold text-white hover:bg-[#2335d0]"
        >
          <FileDown className="h-4 w-4" aria-hidden /> Download PDF
        </button>
      </div>

      <div ref={ref} id="cat-after-result-pack" className="space-y-10 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
        <header>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#2F43F2]">ProCounsel · CAT 2026 after-result pack</p>
          <p className="mt-1 text-[13px] text-slate-600">
            Figures from each IIM&rsquo;s official admission policy, last checked on {LAST_VERIFIED}. Every row shows its policy
            batch and links to its source. Minimums are not cut-offs, and nothing here guarantees an interview call or admission.
          </p>
        </header>

        <section aria-labelledby="pack-a">
          <h2 id="pack-a" className="font-[Poppins] text-[19px] font-semibold">
            Part A. IIM shortlisting criteria
          </h2>
          <p className="mt-1 max-w-3xl text-[13.5px] leading-6 text-slate-700">
            After the minimum percentiles, each IIM ranks candidates for the interview on its own composite score. Weights are
            as each policy states them (a percentage, or points out of the policy&rsquo;s total). Rows marked &ldquo;last
            year&rsquo;s policy&rdquo; are from {batchLabel(CRITERIA.find((r) => r.lastYear)?.batch ?? "2026-28")}, the latest the IIM
            had published when we checked.
          </p>
          <div className="mt-3">
            <TableWrap caption="IIM interview-shortlisting composite score weights">
              <thead>
                <tr>
                  <Th>IIM</Th>
                  <Th>Batch</Th>
                  <Th>Shortlisting score</Th>
                  <Th>Factors used</Th>
                  <Th>Source</Th>
                </tr>
              </thead>
              <tbody>
                {CRITERIA.map((r) => (
                  <tr key={r.slug}>
                    <Td className="font-semibold">{r.name}</Td>
                    <Td className="text-[12.5px]">
                      <BatchCell batch={r.batch} lastYear={r.lastYear} />
                    </Td>
                    <Td className="text-[13px]">{r.weights}</Td>
                    <Td className="text-[12.5px] text-slate-600">{r.factors}</Td>
                    <Td>
                      <SourceLink source={r.source} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </div>
        </section>

        <section aria-labelledby="pack-b">
          <h2 id="pack-b" className="font-[Poppins] text-[19px] font-semibold">
            Part B. Minimum CAT percentiles by category
          </h2>
          <p className="mt-1 max-w-3xl text-[13.5px] leading-6 text-slate-700">
            Overall minimum in bold, then the VARC / DILR / QA minimums (&ldquo;—&rdquo; = none set). Where a policy sets
            separate minimums by gender, each has its own line. Where the latest policy sets no percentile minimum, last
            year&rsquo;s row follows it, labelled.
          </p>
          <h3 className="mt-4 font-[Poppins] text-[15px] font-semibold">Non-PwD candidates</h3>
          <div className="mt-2">
            <MinimumsTable rows={MINIMUMS} pwd={false} />
          </div>
          <h3 className="mt-6 font-[Poppins] text-[15px] font-semibold">PwD candidates</h3>
          <div className="mt-2">
            <MinimumsTable rows={MINIMUMS_PWD} pwd />
          </div>
          <div className="mt-4">
            <MinimumsCaveat>Academic minimums and positive-raw-score rules some IIMs add are in each policy.</MinimumsCaveat>
          </div>
        </section>

        <section aria-labelledby="pack-c">
          <h2 id="pack-c" className="font-[Poppins] text-[19px] font-semibold">
            Part C. WAT, GD and PI practice topics
          </h2>
          <p className="mt-1 max-w-3xl text-[13.5px] leading-6 text-slate-700">
            ProCounsel practice set for the 2027 interview season. These are not topics or questions any IIM has announced,
            set or asked; they are written for practice.
          </p>
          <h3 className="mt-4 font-[Poppins] text-[15px] font-semibold">WAT practice topics ({WAT_PRACTICE_TOPICS.length})</h3>
          <div className="mt-2">
            <TableWrap caption="WAT practice topics (ProCounsel practice set)" fit>
              <thead>
                <tr>
                  <Th>Theme</Th>
                  <Th>Practice topic</Th>
                </tr>
              </thead>
              <tbody>
                {WAT_PRACTICE_TOPICS.map(([theme, topic]) => (
                  <tr key={topic}>
                    <Td className="text-[12.5px] text-slate-600">{theme}</Td>
                    <Td className="text-[13px]">{topic}</Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </div>
          <h3 className="mt-6 font-[Poppins] text-[15px] font-semibold">GD practice topics ({GD_TOPICS.length})</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13.5px] leading-6 text-slate-700">
            {GD_TOPICS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
          <h3 className="mt-6 font-[Poppins] text-[15px] font-semibold">PI practice questions ({PI_PRACTICE_QUESTIONS.length})</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13.5px] leading-6 text-slate-700">
            {PI_PRACTICE_QUESTIONS.map((q) => (
              <li key={q.question}>
                <span className="mr-1 text-[12px] font-semibold uppercase tracking-wide text-slate-500">{q.theme}:</span>
                {q.question}
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="pack-d">
          <h2 id="pack-d" className="font-[Poppins] text-[19px] font-semibold">
            Part D. After-result checklist
          </h2>
          <ol className="mt-3 list-decimal space-y-3 pl-5 text-[13.5px] leading-6 text-slate-700">
            {CHECKLIST.map((item) => (
              <li key={item.text}>
                {item.when && (
                  <span className="mr-1.5 font-semibold text-[#0E1629]">
                    {item.when}
                    {":"}
                  </span>
                )}
                {item.text}
                {item.link && isPublished(item.link.to) && (
                  <>
                    {" "}
                    <Link to={item.link.to} className="font-medium text-[#2F43F2] underline">
                      {item.link.label}
                    </Link>
                  </>
                )}
                {item.source && (
                  <span className="block">
                    <Cite source={item.source} />
                  </span>
                )}
              </li>
            ))}
          </ol>
        </section>

        <footer className="border-t border-slate-200 pt-4 text-[12.5px] leading-6 text-slate-500">
          Compiled by the ProCounsel counselling team from official documents (procounsel.co.in{PACK_PATH}/). Check each
          IIM&rsquo;s current policy before you rely on a figure: policies change, and admission decisions are always the
          institute&rsquo;s.
        </footer>
      </div>
    </div>
  );
}

/** What a signed-out visitor (and the prerendered page) sees: the outline, never the figures. */
function LockedPreview() {
  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7" aria-label="Pack preview">
      {INSIDE.map((p) => (
        <div key={p.part}>
          <p className="font-[Poppins] text-[15px] font-semibold text-slate-800">
            {p.part}. {p.title}
          </p>
          <div className="mt-2 space-y-1.5">
            <div className="h-3 w-full rounded bg-slate-100" />
            <div className="h-3 w-5/6 rounded bg-slate-100" />
            <div className="h-3 w-2/3 rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function CatAfterResultPack() {
  const signedIn = useSignedIn();
  if (!isPublished(PACK_PATH)) return <Navigate to={MBA_PATHS.resources} replace />;
  const jsonLd = [
    articleJsonLd({ headline: H1, description: DESCRIPTION, path: PACK_PATH, datePublished: PACK_PUBLISHED, dateModified: PACK_UPDATED }),
    breadcrumbJsonLd(CRUMBS, PACK_PATH),
    faqJsonLd(FAQS),
  ];
  return (
    <>
      <PageSEO title={TITLE} description={DESCRIPTION} canonical={PACK_PATH} type="article" jsonLd={jsonLd} />
      <PageShell>
        <Hero
          crumbs={CRUMBS}
          eyebrow="CAT 2026 · after the result"
          title={H1}
          updated={formatDay(PACK_UPDATED)}
          leadHeading="Want help reading the pack?"
          leadSubheading="Share your number and an MBA counsellor will call you after the result to go through your IIM options and interview preparation. Free, no login needed."
          answer={
            <p>
              The CAT 2026 after-result pack is one free PDF for the weeks between the result and your interview calls.
              It has every IIM&rsquo;s shortlisting weights and minimum CAT percentiles by category, each with its official
              source and policy batch, plus {PACK_COUNTS.wat} WAT, {PACK_COUNTS.gd} GD and {PACK_COUNTS.pi} PI practice topics
              and a short checklist.
            </p>
          }
        />

        <Container className="mt-8 space-y-12">
          <Section id="inside" title="What is inside the pack?">
            <div className="grid gap-3 sm:grid-cols-2">
              {INSIDE.map((p) => (
                <Card key={p.part} className="flex gap-3">
                  <p.icon className="mt-0.5 h-5 w-5 shrink-0 text-[#2F43F2]" aria-hidden />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#2F43F2]">{p.part}</p>
                    <h3 className="mt-0.5 font-[Poppins] text-[15.5px] font-semibold">{p.title}</h3>
                    <p className="mt-1 text-[13.5px] leading-6 text-slate-700">{p.text}</p>
                  </div>
                </Card>
              ))}
            </div>
            <p className="mt-4 max-w-3xl text-[13.5px] leading-6 text-slate-600">
              The same official figures are on our{" "}
              <Link to={MBA_PATHS.shortlistingCriteria} className="font-medium text-[#2F43F2] underline">
                IIM shortlisting criteria
              </Link>{" "}
              and{" "}
              <Link to={MBA_PATHS.iimCutoffs} className="font-medium text-[#2F43F2] underline">
                IIM cut-offs
              </Link>{" "}
              pages; the pack puts them, the{" "}
              <Link to={WAT_TOPICS_PATH} className="font-medium text-[#2F43F2] underline">
                WAT and GD topics
              </Link>{" "}
              and the{" "}
              <Link to={QUESTION_BANK_PATH} className="font-medium text-[#2F43F2] underline">
                interview questions
              </Link>{" "}
              in one document you can keep.
            </p>
          </Section>

          <Section id="pack" title="Open your pack">
            <LoginGate
              tool="cat_after_result_pack"
              search={GATE_SEARCH}
              title="Log in free to open the pack"
              message="Verify your mobile number with a one-time code. It takes 20 seconds; the pack opens right here and you can save it as a PDF."
              button="Log in to get the pack"
            >
              {signedIn ? <Pack /> : <LockedPreview />}
            </LoginGate>
          </Section>

          <Section id="next" title="What to do with the pack">
            <ul className="max-w-3xl list-disc space-y-1.5 pl-5 text-[14.5px] leading-7 text-slate-700">
              <li>
                Put your own numbers through each formula with the{" "}
                <Link to={MBA_PATHS.callPredictor} className="font-medium text-[#2F43F2] underline">
                  IIM call predictor
                </Link>
                .
              </li>
              <li>
                Follow shortlist releases on the{" "}
                <Link to={MBA_PATHS.shortlists2027} className="font-medium text-[#2F43F2] underline">
                  IIM shortlist tracker
                </Link>
                .
              </li>
              <li>
                Plan your preparation week by week with the{" "}
                <Link to={GDPI_PLAN_PATH} className="font-medium text-[#2F43F2] underline">
                  GD-PI plan after CAT
                </Link>
                , and practise speaking in the{" "}
                <Link to={MBA_PATHS.mockInterview} className="font-medium text-[#2F43F2] underline">
                  free AI mock interview
                </Link>
                .
              </li>
            </ul>
          </Section>

          <Section id="faq" title="Frequently asked questions">
            <FaqList faqs={FAQS} />
          </Section>

          <MbaToolsNav />

          <RelatedMbaPages current={PACK_PATH} />

          <MbaConversion intent="CAT 2026 after-result pack enquiry" formId="cat_after_result_pack" />

          <SourcesList
            sources={SOURCES}
            intro={<>The official documents behind the pack&rsquo;s figures, each last checked on or before {LAST_VERIFIED}.</>}
          />
        </Container>
      </PageShell>
    </>
  );
}
