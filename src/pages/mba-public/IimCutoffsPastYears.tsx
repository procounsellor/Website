import { Link } from "react-router-dom";
import PageSEO from "@/components/SEO/PageSEO";
import {
  Container,
  FaqList,
  Hero,
  LinkChips,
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
} from "@/components/mba-public/MbaPublicUi";
import { GeneralArchiveCell } from "@/components/mba-public/CutoffArchive";
import {
  CUTOFF_ARCHIVE,
  NOT_FOUND_LABEL,
  PAST_YEARS_PATH,
  archiveCounts,
  archiveKind,
  archiveSources,
  headlineMoves,
  headlineOverall,
  pastYearsAnchor,
} from "@/lib/mbaArchive";
import {
  ELIGIBILITY_TOOL_PATH,
  IIM_CUTOFFS_PATH,
  MBA_INSTITUTES,
  breadcrumbJsonLd,
  faqJsonLd,
  formatDay,
  institutePath,
  isPublished,
  joinNames,
  mbaCrumbs,
  pct,
  webPageJsonLd,
  type Faq,
} from "@/lib/mbaPublic";
import { MBA_PATHS, archiveSlugs, collegeTabPath, iimCallPredictorPath } from "@/lib/mbaRoutes.mjs";
import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";

/**
 * /mba-colleges/iim-cutoffs/past-years: every IIM's General minimum (overall and
 * sectional), batch by batch from 2021-23 to 2026-28, each cell linked to its
 * official document. The full category-wise tables live on each IIM's cut-off
 * tab (#past-years), so this page does not repeat them.
 */

const PATH = PAST_YEARS_PATH;
const CRUMBS = mbaCrumbs(
  { name: "MBA colleges", to: MBA_PATHS.colleges },
  { name: "IIM CAT cut-offs", to: IIM_CUTOFFS_PATH },
  { name: "Past years" },
);

const SLUGS = new Set(archiveSlugs(MBA_SNAPSHOT));
const ARCHIVES = CUTOFF_ARCHIVE.filter((a) => SLUGS.has(a.slug));
const SHORT = new Map(MBA_INSTITUTES.map((i) => [i.slug, i.shortName]));
const short = (slug: string, fallback: string) => SHORT.get(slug) ?? fallback;
const BATCHES = ARCHIVES[0]?.batches.map((b) => ({ batch: b.batch, catYear: b.catYear })) ?? [];
const FIRST = BATCHES[0]?.batch ?? "";
const LAST = BATCHES[BATCHES.length - 1]?.batch ?? "";
const COUNTS = archiveCounts(ARCHIVES);
const MOVES = headlineMoves(ARCHIVES);
const APPLIED = ARCHIVES.filter((a) => archiveKind(a) === "applied_cutoff").map((a) => short(a.slug, a.name));
const lastFigures = ARCHIVES.map((a) => ({ a, v: headlineOverall(a.batches[a.batches.length - 1]) })).filter((x) => x.v !== null) as {
  a: (typeof ARCHIVES)[number];
  v: number;
}[];
const LAST_MIN = lastFigures.length ? Math.min(...lastFigures.map((x) => x.v)) : null;
const LAST_MAX = lastFigures.length ? Math.max(...lastFigures.map((x) => x.v)) : null;
const namesAt = (v: number | null) => joinNames(lastFigures.filter((x) => x.v === v).map((x) => short(x.a.slug, x.a.name)));
const MISSING_TEXT = joinNames(
  [...new Set(COUNTS.missing.map((m) => m.a.slug))].map((slug) => {
    const a = ARCHIVES.find((x) => x.slug === slug)!;
    return `${short(a.slug, a.name)} (${COUNTS.missing.filter((m) => m.a.slug === slug).map((m) => m.b.batch).join(", ")})`;
  }),
);
const TENTATIVE_TEXT = joinNames(COUNTS.tentative.map((t) => `${short(t.a.slug, t.a.name)} ${t.b.batch}`));
const CHECKED = ARCHIVES.flatMap((a) => archiveSources(a).map((s) => s.retrievedAt)).filter(Boolean).sort().pop() ?? null;
const moveList = (list: typeof MOVES.up) =>
  joinNames(list.map((m) => `${short(m.archive.slug, m.archive.name)} (${pct(m.from)} to ${pct(m.to)})`));

const FAQS: Faq[] = [
  {
    q: `Have IIM cut-offs gone up since ${FIRST}?`,
    a: `Comparing the General overall figure for ${FIRST} (CAT ${BATCHES[0]?.catYear}) with ${LAST} (CAT ${BATCHES[BATCHES.length - 1]?.catYear}), ${MOVES.up.length} of the ${
      MOVES.up.length + MOVES.down.length + MOVES.same.length
    } IIMs with both figures are higher${MOVES.up.length ? `: ${moveList(MOVES.up)}` : ""}. ${MOVES.down.length} ${MOVES.down.length === 1 ? "is" : "are"} lower${
      MOVES.down.length ? ` (${moveList(MOVES.down)})` : ""
    } and ${MOVES.same.length} unchanged. These are minimums: they do not show where interview calls closed.`,
  },
  {
    q: "Which past years are missing, and why?",
    a: `${COUNTS.missing.length} of ${COUNTS.total} batches are not shown: ${MISSING_TEXT}. We found no official document with CAT percentile figures for them, so the table says "${NOT_FOUND_LABEL}". ProCounsel never estimates a missing year.`,
  },
  ...(APPLIED.length
    ? [
        {
          q: `Why are ${joinNames(APPLIED)}'s figures different from the other IIMs'?`,
          a: `${joinNames(APPLIED)} ${APPLIED.length === 1 ? "prints" : "print"} the cut-offs ${APPLIED.length === 1 ? "it" : "they"} actually applied to prepare the first shortlist for each batch, in the next year's admission document. The other IIMs publish minimum percentiles for that stage before shortlisting. Both are first-stage figures; those called for interviews scored higher.`,
        },
      ]
    : []),
  ...(COUNTS.tentative.length
    ? [
        {
          q: "What does a tentative table mean?",
          a: `The IIM's own document calls the table tentative: ${TENTATIVE_TEXT}. Each is labelled "Tentative" here and shown as published.`,
        },
      ]
    : []),
  {
    q: "Can past cut-offs tell me my chances for CAT 2026?",
    a: `Only as a guide. Each batch's figures are minimums${
      APPLIED.length ? ` (or, for ${joinNames(APPLIED)}, first-shortlist cut-offs)` : ""
    } that changed from year to year, and clearing them never guarantees an interview call or admission. For CAT 2026 use the latest policy figures and your composite score.`,
  },
];

export default function IimCutoffsPastYears() {
  const description = `Every IIM's General CAT minimum, batch by batch from ${FIRST} to ${LAST}, from official admission documents. Missing years marked, never estimated.`;
  const sources = ARCHIVES.flatMap((a) => archiveSources(a));
  return (
    <>
      <PageSEO
        title={`IIM Cut-offs Past Years: ${FIRST} to ${LAST}`}
        description={description}
        canonical={PATH}
        jsonLd={[
          webPageJsonLd({ name: `IIM cut-offs in past years, ${FIRST} to ${LAST}`, path: PATH, dateModified: CHECKED }),
          breadcrumbJsonLd(CRUMBS, PATH),
          faqJsonLd(FAQS),
        ]}
      />
      <PageShell>
        <Hero
          crumbs={CRUMBS}
          eyebrow="Official data · batches 2021-23 to 2026-28"
          title={`IIM Cut-offs in Past Years: ${FIRST} to ${LAST}`}
          updated={formatDay(CHECKED)}
          answer={
            <p>
              For the {LAST} batch (CAT {BATCHES[BATCHES.length - 1]?.catYear}), IIM General overall figures ranged from{" "}
              {pct(LAST_MIN)} ({namesAt(LAST_MIN)}) to {pct(LAST_MAX)} ({namesAt(LAST_MAX)}). This page has {ARCHIVES.length} IIMs&rsquo;
              figures for every batch from {FIRST}: {COUNTS.found} of {COUNTS.total} batches are from official IIM documents,
              and {COUNTS.missing.length} were not found, so they are marked, not estimated.
            </p>
          }
        />

        <Container className="mt-8 space-y-12">
          <Section
            id="table"
            title={`What were each IIM's General CAT cut-offs from ${FIRST} to ${LAST}?`}
            lead={
              <p>
                General category, non-PwD, flagship programme. Each cell shows the overall figure in bold, then VARC / DILR /
                QA (&ldquo;—&rdquo; = none set), with a link to the IIM&rsquo;s document for that batch. Where an IIM set
                separate figures by gender, each has its own line. Every category, PwD and other programmes are on each
                IIM&rsquo;s cut-off page.
              </p>
            }
          >
            <TableWrap caption={`IIM General CAT percentiles by batch, ${FIRST} to ${LAST}`}>
              <thead>
                <tr>
                  <Th>IIM</Th>
                  {BATCHES.map((b) => (
                    <Th key={b.batch}>
                      {b.batch}
                      <span className="block text-[11px] font-medium normal-case tracking-normal text-slate-500">CAT {b.catYear}</span>
                    </Th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ARCHIVES.map((a) => (
                  <tr key={a.slug}>
                    <Td>
                      <Link to={institutePath(a.slug)} className="font-semibold text-[#2F43F2] hover:underline">
                        {short(a.slug, a.name)}
                      </Link>
                      {archiveKind(a) === "applied_cutoff" && (
                        <span className="block text-[11.5px] font-medium text-slate-600">Applied cut-offs</span>
                      )}
                      {isPublished(collegeTabPath(a.slug, "cutoff")) && (
                        <Link to={pastYearsAnchor(a.slug)} className="mt-0.5 block text-[11.5px] text-slate-500 underline decoration-dotted underline-offset-2">
                          All categories
                        </Link>
                      )}
                    </Td>
                    {a.batches.map((b) => (
                      <Td key={b.batch}>
                        <GeneralArchiveCell batch={b} />
                      </Td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <div className="mt-4">
              <MinimumsCaveat>
                {APPLIED.length ? (
                  <>
                    {joinNames(APPLIED)}&rsquo;s figures are the cut-offs {APPLIED.length === 1 ? "it" : "they"} applied for the first
                    shortlist, also below the scores of those called for interviews.
                  </>
                ) : null}
              </MinimumsCaveat>
            </div>
          </Section>

          <Section id="how-to-read" title="How do you read past IIM cut-offs?">
            <ul className="max-w-3xl list-disc space-y-1.5 pl-5 text-[14.5px] leading-7 text-slate-700">
              <li>
                <strong className="font-semibold">Batch and CAT year.</strong> The {LAST} batch was admitted on CAT{" "}
                {BATCHES[BATCHES.length - 1]?.catYear} scores; each column names both.
              </li>
              <li>
                <strong className="font-semibold">Published minimums.</strong> Most IIMs publish the lowest percentile they
                will consider before shortlisting. Candidates above it are ranked on a composite score.
              </li>
              {APPLIED.length > 0 && (
                <li>
                  <strong className="font-semibold">Applied cut-offs.</strong> {joinNames(APPLIED)} {APPLIED.length === 1 ? "prints" : "print"} the
                  cut-offs {APPLIED.length === 1 ? "it" : "they"} used for the first shortlist, after the fact.
                </li>
              )}
              <li>
                <strong className="font-semibold">{NOT_FOUND_LABEL}.</strong> {MISSING_TEXT}: no official document with
                the figures was found. Nothing is filled in.
              </li>
              {COUNTS.tentative.length > 0 && (
                <li>
                  <strong className="font-semibold">Tentative.</strong> {TENTATIVE_TEXT}: the IIM&rsquo;s document calls the
                  table tentative.
                </li>
              )}
              <li>
                <strong className="font-semibold">This year.</strong> The{" "}
                <Link to={IIM_CUTOFFS_PATH} className="font-medium text-[#2F43F2] underline">
                  IIM cut-offs for CAT 2026
                </Link>{" "}
                table has the latest policies; the{" "}
                <Link to={ELIGIBILITY_TOOL_PATH} className="font-medium text-[#2F43F2] underline">
                  CAT college predictor
                </Link>{" "}
                checks your percentile against them.
              </li>
            </ul>
          </Section>

          <Section id="faq" title="Frequently asked questions">
            <FaqList faqs={FAQS} />
          </Section>

          {isPublished(MBA_PATHS.callPredictor) && (
            <Section id="call-predictors" title="Check your chances at each IIM">
              <LinkChips
                label="IIM call predictors"
                items={ARCHIVES.filter((a) => isPublished(iimCallPredictorPath(a.slug))).map((a) => ({
                  to: iimCallPredictorPath(a.slug),
                  label: `${short(a.slug, a.name)} call predictor`,
                }))}
              />
            </Section>
          )}

          <SourcesList
            sources={sources}
            intro={
              <>
                Only the IIMs&rsquo; own admission documents. Older
                documents that are no longer online were read from archived copies, linked next to each figure. Last
                checked on {formatDay(CHECKED)}.
              </>
            }
          />

          <MbaToolsNav current={PATH} />

          <RelatedMbaPages current={PATH} />

          <MbaConversion intent="IIM past cut-offs enquiry" formId="iim_cutoffs_past_years" />
        </Container>
      </PageShell>
    </>
  );
}
