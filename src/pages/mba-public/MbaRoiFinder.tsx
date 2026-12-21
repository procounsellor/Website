import { Link, Navigate } from "react-router-dom";
import PageSEO from "@/components/SEO/PageSEO";
import QuickLeadForm from "@/components/leads/QuickLeadForm";
import LoginGate from "@/components/leads/LoginGate";
import { useSignedIn } from "@/lib/loginGate";
import { SrcLink } from "@/components/mba-public/CollegeTable";
import {
  Card,
  Cite,
  Container,
  FaqList,
  Hero,
  LinkChips,
  MbaConversion,
  MbaToolsNav,
  PageShell,
  RelatedMbaPages,
  Section,
  SourcesList,
  TableWrap,
  Td,
  Th,
} from "@/components/mba-public/MbaPublicUi";
import {
  ALL_COLLEGES,
  LAST_VERIFIED_ISO,
  breadcrumbJsonLd,
  faqJsonLd,
  formatLakh,
  institutePath,
  isPublished,
  itemListJsonLd,
  mbaCrumbs,
  webPageJsonLd,
  type Faq,
} from "@/lib/mbaPublic";
import { ROI_REASONS, formatRoi, rankMbaRoi, type RoiExcludedRow, type RoiRankedRow } from "@/lib/mbaRoiRanking";
import { MBA_PATHS } from "@/lib/mbaRoutes.mjs";

const PATH = MBA_PATHS.bestRoi;
const CRUMBS = mbaCrumbs({ name: "MBA colleges", to: MBA_PATHS.colleges }, { name: "Best ROI" });

/** Built once from the bundled snapshot: every published profile's programmes. */
const RANKING = rankMbaRoi(ALL_COLLEGES);
const TOP = RANKING.ranked.slice(0, 3);
const NOT_VERIFIED = "Not Verified";

const programmeLabel = (r: { shortName: string; programme: string }) => `${r.shortName}, ${r.programme}`;

const FAQS: Faq[] = [
  {
    q: "What does ROI mean on this page?",
    a: "A simple ratio: a programme's published median salary divided by the same programme's published total fee. A ratio of 1.50× means the median salary of the reported batch was one and a half times the total fee. It describes past published figures; it is not a prediction of what any student will earn.",
  },
  {
    q: "Why are some well-known colleges missing from the ranking?",
    a: "A programme is ranked only when its institute publishes both a total fee and a median salary for that programme in official documents. Many publish only an average, a highest package or no figures at all; those programmes are listed as excluded with the reason, never estimated.",
  },
  {
    q: "Why not use the average salary when there is no median?",
    a: "An average can be pulled up by a few very high offers, so it is not comparable with a median. Mixing the two would make the ranking unfair, so an average is never used in place of a median here.",
  },
  {
    q: "Do the fee and the salary come from the same year?",
    a: "Not always. The median is for the latest graduating batch an institute has reported, while the fee is usually for a current or upcoming batch. Each row states both years so you can see the gap.",
  },
  {
    q: "Does a higher ratio mean a better college for me?",
    a: "Not on its own. The ratio leaves out living costs, loan interest, tax, scholarships and how your profile fits the programme. Use it to start a shortlist, then read each programme's fee note and placement report. No admission, placement or salary is guaranteed.",
  },
];

function RoiFigure({ roi }: { roi: number }) {
  return <span className="font-[Poppins] text-[26px] font-semibold tabular-nums text-[#2F43F2]">{formatRoi(roi)}</span>;
}

function TopCard({ r }: { r: RoiRankedRow }) {
  return (
    <li className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#2F43F2]/10 text-[14px] font-semibold text-[#2F43F2]">
          {r.rank}
        </span>
        <RoiFigure roi={r.roi} />
      </div>
      <h3 className="mt-3 font-[Poppins] text-[16px] font-semibold leading-snug">
        <Link to={institutePath(r.slug)} className="hover:text-[#2F43F2] hover:underline">
          {r.shortName}
        </Link>
      </h3>
      <p className="mt-0.5 text-[13px] text-slate-600">{r.programme}</p>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
        <div>
          <dt className="text-slate-500">{r.measure}</dt>
          <dd className="font-semibold tabular-nums">{formatLakh(r.medianSalary)}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Total fee</dt>
          <dd className="font-semibold tabular-nums">{formatLakh(r.feeTotal)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-[12.5px] leading-5 text-slate-600">{r.label}</p>
      <div className="mt-2 flex flex-col gap-1">
        <Cite source={r.salarySource} prefix="Salary source" />
        <Cite source={r.feeSource} prefix="Fee source" />
      </div>
    </li>
  );
}

function RankedTable({ rows }: { rows: RoiRankedRow[] }) {
  return (
    <TableWrap caption={`All ${rows.length} ranked programmes, by median salary ÷ total fee`}>
      <thead>
        <tr>
          <Th className="text-right">#</Th>
          <Th>Programme</Th>
          <Th className="text-right">Median salary</Th>
          <Th className="text-right">Total fee</Th>
          <Th className="text-right">Ratio</Th>
          <Th>Basis</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <Td className="text-right tabular-nums text-slate-500">{r.rank}</Td>
            <Td>
              <Link to={institutePath(r.slug)} className="font-semibold text-[#2F43F2] hover:underline">
                {r.shortName}
              </Link>
              <span className="block text-[12.5px] text-slate-600">{r.programme}</span>
            </Td>
            <Td className="whitespace-nowrap text-right tabular-nums">
              {formatLakh(r.medianSalary)}
              <SrcLink url={r.salarySource.url} label={`${r.shortName} median salary`} />
            </Td>
            <Td className="whitespace-nowrap text-right tabular-nums">
              {formatLakh(r.feeTotal)}
              <SrcLink url={r.feeSource.url} label={`${r.shortName} fee`} />
            </Td>
            <Td className="whitespace-nowrap text-right font-semibold tabular-nums">{formatRoi(r.roi)}</Td>
            <Td className="min-w-[240px] text-[12.5px] leading-5 text-slate-600">{r.label}</Td>
          </tr>
        ))}
      </tbody>
    </TableWrap>
  );
}

const feeShown = (e: RoiExcludedRow) => e.feeTotal !== null && !e.reasons.includes(ROI_REASONS.feeNoSource);
const salaryShown = (e: RoiExcludedRow) =>
  e.medianSalary !== null && !e.reasons.includes(ROI_REASONS.salaryNoSource) && !e.reasons.includes(ROI_REASONS.notMedian);

function ExcludedTable({ rows }: { rows: RoiExcludedRow[] }) {
  return (
    <TableWrap caption={`Excluded (${rows.length}): programmes without the figures the ranking needs`}>
      <thead>
        <tr>
          <Th>Programme</Th>
          <Th className="text-right">Total fee</Th>
          <Th className="text-right">Median salary</Th>
          <Th>Why it is not ranked</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((e) => (
          <tr key={e.key}>
            <Td>
              <Link to={institutePath(e.slug)} className="font-semibold text-[#2F43F2] hover:underline">
                {e.shortName}
              </Link>
              <span className="block text-[12.5px] text-slate-600">{e.programme}</span>
            </Td>
            <Td className="whitespace-nowrap text-right tabular-nums">
              {feeShown(e) ? formatLakh(e.feeTotal!) : <span className="text-slate-400">{NOT_VERIFIED}</span>}
            </Td>
            <Td className="whitespace-nowrap text-right tabular-nums">
              {salaryShown(e) ? formatLakh(e.medianSalary!) : <span className="text-slate-400">{NOT_VERIFIED}</span>}
            </Td>
            <Td className="text-[12.5px] leading-5 text-slate-600">{e.reason}</Td>
          </tr>
        ))}
      </tbody>
    </TableWrap>
  );
}

/** What the prerendered page and signed-out visitors get under the lock: the shape of the list, no figures. */
function LockedPreview() {
  return (
    <div className="space-y-6">
      <Card>
        <p className="font-[Poppins] text-[16px] font-semibold">Full ranking: {RANKING.ranked.length} programmes</p>
        <ul className="mt-3 space-y-2">
          {[4, 5, 6, 7, 8].map((n) => (
            <li key={n} className="flex items-center gap-3">
              <span className="w-6 text-right text-[13px] text-slate-400">{n}</span>
              <span className="h-3 flex-1 rounded-full bg-slate-100" />
              <span className="h-3 w-14 rounded-full bg-slate-100" />
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <p className="font-[Poppins] text-[16px] font-semibold">Excluded ({RANKING.excluded.length})</p>
        <p className="mt-1 text-[13.5px] text-slate-600">Each programme left out, with the reason.</p>
      </Card>
    </div>
  );
}

function FullLists() {
  const signedIn = useSignedIn();
  return (
    <div className="space-y-8">
      <LoginGate
        tool="mba_best_roi"
        search={{ exam: "CAT", tool: "Best ROI MBA Colleges", summary: `viewed the ROI ranking (${RANKING.ranked.length} programmes)` }}
        title="See the full ranking"
        message={`Log in free with your mobile number to see all ${RANKING.ranked.length} ranked programmes and the ${RANKING.excluded.length} left out, with the reason for each. It takes 20 seconds and the list opens right here.`}
        button="Log in to see the full list"
      >
        {signedIn ? (
          <div className="space-y-10">
            <Section id="full-ranking" title={`Full ranking: all ${RANKING.ranked.length} programmes`}>
              <RankedTable rows={RANKING.ranked} />
            </Section>
            <Section
              id="excluded"
              title={`Excluded (${RANKING.excluded.length})`}
              lead={
                <p>
                  Programmes in our data that cannot be ranked, with the reason. &ldquo;{NOT_VERIFIED}&rdquo; means no figure
                  with an official source is on record; nothing here is estimated.
                </p>
              }
            >
              <ExcludedTable rows={RANKING.excluded} />
            </Section>
          </div>
        ) : (
          <LockedPreview />
        )}
      </LoginGate>
      {signedIn && (
        <QuickLeadForm
          intent="Best ROI MBA colleges list"
          course="MBA"
          exam="CAT"
          formId="mba_best_roi_result"
          heading="Want help weighing fees against outcomes?"
          subheading="A ProCounsel MBA counsellor can go through fees, scholarships and placement reports for the programmes on your list. Free call."
        />
      )}
    </div>
  );
}

function Page() {
  const lead = TOP[0];
  const jsonLd = [
    webPageJsonLd({ name: "Best ROI MBA colleges: median salary vs total fee", path: PATH, dateModified: LAST_VERIFIED_ISO }),
    itemListJsonLd(
      "MBA programmes with the highest published median salary to total fee ratio",
      TOP.map((r) => ({ name: programmeLabel(r), path: institutePath(r.slug) })),
    ),
    faqJsonLd(FAQS),
    breadcrumbJsonLd(CRUMBS, PATH),
  ];
  return (
    <>
      <PageSEO
        title="Best ROI MBA Colleges: Median Salary vs Fee"
        description={`${RANKING.ranked.length} MBA programmes ranked by official median salary ÷ total fee, each with its sources and years. A simple ratio, not a prediction.`}
        canonical={PATH}
        jsonLd={jsonLd}
      />
      <PageShell>
        <Hero
          lead={false}
          crumbs={CRUMBS}
          eyebrow="Free tool"
          title="Best ROI MBA Colleges: Median Salary Against Total Fee"
          answer={
            <p>
              ROI here is a programme&rsquo;s published median salary divided by its published total fee. {RANKING.ranked.length}{" "}
              programmes have both figures from official documents
              {lead ? (
                <>
                  ; {programmeLabel(lead)} has the highest ratio, {formatRoi(lead.roi)}
                </>
              ) : null}
              . It is a ratio of past figures, not a prediction, and no salary or placement is guaranteed.
            </p>
          }
        />
        <Container className="mt-8 space-y-12">
          {TOP.length > 0 && (
            <Section
              id="top"
              title="Which MBA programmes have the highest median salary to fee ratio?"
              lead={
                <p>
                  The top {TOP.length} by median salary ÷ total fee. Each card states the year of the median, the document it
                  comes from and the year of the fee document.
                </p>
              }
            >
              <ol className="grid gap-4 md:grid-cols-3">
                {TOP.map((r) => (
                  <TopCard key={r.key} r={r} />
                ))}
              </ol>
            </Section>
          )}

          <FullLists />

          <Section id="method" title="How is the ratio worked out?">
            <Card>
              <ul className="list-disc space-y-2 pl-5 text-[14px] leading-7 text-slate-700">
                <li>
                  <strong>Ratio = median salary ÷ total fee</strong>, both for the same programme. A ratio of 2.00× means the
                  reported batch&rsquo;s median salary was twice the programme&rsquo;s total fee.
                </li>
                <li>
                  Only a <strong>median</strong> counts. Where an institute publishes only an average, a highest package or a
                  range, the programme is listed under Excluded. IIMs that report the median &ldquo;Maximum Earning
                  Potential&rdquo; are labelled Median MEP.
                </li>
                <li>
                  Both figures need an <strong>official source</strong> (the institute&rsquo;s fee document and its placement
                  report or NIRF submission), linked on every row. Figures in other currencies are not used.
                </li>
                <li>
                  Programmes are sorted from the highest ratio down; equal ratios are listed by institute name.
                </li>
                <li>
                  Nothing is estimated or converted. A missing year is shown as &ldquo;year not stated&rdquo;.
                </li>
              </ul>
            </Card>
          </Section>

          <Section id="limitations" title="What does the ratio leave out?">
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-[14px] leading-7 text-amber-900">
              It is a simple ratio of published figures, not a forecast. Fees cover different things (some include hostel and
              food) and often belong to a later batch than the salary. Medians describe a past batch: half of it earned less,
              and some figures combine several programmes. Living costs, loan interest, tax and scholarships are not included.
              No admission, placement or salary is guaranteed by any institute or by ProCounsel.
            </div>
            <div className="mt-4">
              <LinkChips
                label="Related"
                items={[
                  { to: MBA_PATHS.roiCalculator, label: "MBA fees & ROI calculator" },
                  { to: MBA_PATHS.fees, label: "MBA fees compared" },
                  { to: MBA_PATHS.placements, label: "MBA placements compared" },
                  { to: MBA_PATHS.compare, label: "Compare MBA colleges" },
                ].filter((x) => isPublished(x.to))}
              />
            </div>
          </Section>

          <Section id="faq" title="Frequently asked questions">
            <FaqList faqs={FAQS} />
          </Section>

          <MbaToolsNav current={PATH} />

          <RelatedMbaPages current={PATH} />

          <MbaConversion intent="Best ROI MBA colleges enquiry" formId="mba_best_roi_page" />

          <SourcesList sources={TOP.flatMap((r) => [r.salarySource, r.feeSource])} />
        </Container>
      </PageShell>
    </>
  );
}

export default function MbaRoiFinder() {
  if (!isPublished(PATH)) return <Navigate to={MBA_PATHS.colleges} replace />;
  return <Page />;
}
