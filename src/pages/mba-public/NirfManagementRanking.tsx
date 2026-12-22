import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageSEO from "@/components/SEO/PageSEO";
import {
  Card,
  Container,
  FaqList,
  Hero,
  LinkChips,
  MbaConversion,
  MbaToolsNav,
  PageShell,
  RelatedMbaPages,
  Section,
  TableWrap,
  Td,
  Th,
} from "@/components/mba-public/MbaPublicUi";
import {
  NIRF_LATEST,
  NIRF_PREVIOUS,
  NIRF_RANKING_PATH,
  biggestMoves,
  parentMatchLabel,
  rankingRows,
  rankingStates,
  type RankingGroup,
  type RankingRow,
} from "@/lib/mbaArchive";
import {
  IIM_CUTOFFS_PATH,
  breadcrumbJsonLd,
  faqJsonLd,
  formatDay,
  institutePath,
  isPublished,
  itemListJsonLd,
  joinNames,
  mbaCrumbs,
  webPageJsonLd,
  type Faq,
} from "@/lib/mbaPublic";
import { MBA_PATHS, collegePath } from "@/lib/mbaRoutes.mjs";

/**
 * /mba-colleges/nirf-ranking: the latest NIRF Management edition (ranks 1-100)
 * with each institute's rank in the edition before, matched only by NIRF's own
 * institute ID. Rows are linked to our profile where the data maps them; where
 * NIRF ranks a parent IIT or university, the row says so.
 */

const PATH = NIRF_RANKING_PATH;
const CRUMBS = mbaCrumbs({ name: "MBA colleges", to: MBA_PATHS.colleges }, { name: "NIRF Management ranking" });
const ROWS = rankingRows();
const YEAR = NIRF_LATEST?.year ?? 0;
const PREV = NIRF_PREVIOUS?.year ?? null;
const NEXT = YEAR + 1;
const CHECKED = NIRF_LATEST?.source.retrievedAt ?? null;
const STATES = rankingStates(ROWS);
const IIMS = ROWS.filter((r) => r.group === "IIM");
const TOP5 = ROWS.slice(0, 5).map((r) => r.name);
const PARENTS = ROWS.filter((r) => r.match === "parent");
const UP = biggestMoves(ROWS, "up");
const DOWN = biggestMoves(ROWS, "down");
const linked = (r: RankingRow) => (r.profileSlug && isPublished(collegePath(r.profileSlug)) ? r.profileSlug : null);

const GROUPS: { id: "all" | RankingGroup; label: string }[] = [
  { id: "all", label: "All" },
  { id: "IIM", label: "IIMs" },
  { id: "IIT", label: "IITs" },
  { id: "Other", label: "Other institutes" },
];

const moveText = (r: RankingRow) => `${r.name} (${r.previousRank} to ${r.rank})`;

const FAQS: Faq[] = [
  {
    q: `Is the NIRF ${NEXT} management ranking out?`,
    a: `No. When we last checked, on ${formatDay(CHECKED)}, NIRF had not published India Rankings ${NEXT}: Management. The latest edition is ${YEAR}${
      NIRF_LATEST?.releasedOn ? `, released on ${formatDay(NIRF_LATEST.releasedOn)}` : ""
    }. This page will move to ${NEXT} when it is published.`,
  },
  {
    q: `Which is the top B-school in NIRF ${YEAR}?`,
    a: `${TOP5[0]} is ranked 1 in NIRF ${YEAR} Management, followed by ${joinNames(TOP5.slice(1))}.`,
  },
  {
    q: `How many IIMs are in the NIRF ${YEAR} management top 100?`,
    a: `${IIMS.length}. The highest is ${IIMS[0]?.name} at rank ${IIMS[0]?.rank} and the lowest ${IIMS[IIMS.length - 1]?.name} at rank ${IIMS[IIMS.length - 1]?.rank}.`,
  },
  ...(PARENTS.length
    ? [
        {
          q: "Why are IITs and universities in a management ranking?",
          a: `NIRF ranks the institution that submits data, not its business school. ${PARENTS.length} rows in the ${YEAR} top 100 are a parent IIT or university whose MBA is run by one of its schools or departments (for example ${PARENTS[0].name}). Those rows say "Rank is for ... as a whole".`,
        },
      ]
    : []),
  {
    q: "Does a NIRF rank decide admission?",
    a: "No. NIRF ranks institutions on teaching, research, graduation outcomes, outreach and perception. Admission depends on each institute's own criteria, such as CAT percentile minimums and composite scores, and a rank never guarantees a call or a seat.",
  },
];

export default function NirfManagementRanking() {
  const [group, setGroup] = useState<"all" | RankingGroup>("all");
  const [state, setState] = useState("");
  const shown = useMemo(() => ROWS.filter((r) => (group === "all" || r.group === group) && (!state || r.state === state)), [group, state]);

  const sources = [NIRF_LATEST, NIRF_PREVIOUS].filter((e) => !!e);
  const description = `NIRF ${YEAR} Management top 100 with scores, ${PREV ? `${PREV} ranks and change, ` : ""}filters for IIMs, IITs and states. From the official NIRF list.`;
  return (
    <>
      <PageSEO
        title={`NIRF Management Ranking ${YEAR}: Top 100 B-Schools`}
        description={description}
        canonical={PATH}
        jsonLd={[
          webPageJsonLd({ name: `NIRF Management Ranking ${YEAR}: top 100`, path: PATH, dateModified: CHECKED }),
          breadcrumbJsonLd(CRUMBS, PATH),
          itemListJsonLd(
            `NIRF ${YEAR} Management ranking`,
            ROWS.map((r) => {
              const slug = linked(r);
              return { name: r.name, path: slug ? institutePath(slug) : null };
            }),
          ),
          faqJsonLd(FAQS),
        ]}
      />
      <PageShell>
        <Hero
          crumbs={CRUMBS}
          eyebrow={`NIRF ${YEAR} · Ministry of Education`}
          title={`NIRF Management Ranking ${YEAR}: Top 100 with ${PREV ?? "Previous"} Ranks`}
          updated={formatDay(CHECKED)}
          answer={
            <p>
              The top five in NIRF {YEAR} Management (India Rankings {YEAR}) are {joinNames(TOP5)}. {IIMS.length} IIMs are in
              the top 100. {PREV ? `Each row shows the institute's NIRF ${PREV} rank and how far it moved. ` : ""}NIRF had not
              published its {NEXT} ranking when we checked on {formatDay(CHECKED)}.
            </p>
          }
        />

        <Container className="mt-8 space-y-12">
          <Section
            id="ranking"
            title={`What is the NIRF ${YEAR} management ranking?`}
            lead={
              <p>
                Rank, name, city and state as NIRF prints them, with the score out of 100.
                {PREV ? ` The ${PREV} rank is matched by NIRF's own institute ID; "—" means the ${PREV} top 100 has no row with that ID.` : ""}{" "}
                Institutes with a ProCounsel profile are linked.
              </p>
            }
          >
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1" role="group" aria-label="Type of institute">
                {GROUPS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={group === g.id}
                    onClick={() => setGroup(g.id)}
                    className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-[13px] font-semibold ${group === g.id ? "bg-[#2F43F2] text-white" : "text-slate-600"}`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
              <label className="inline-flex items-center gap-2 text-[13px] font-medium text-slate-700">
                State
                <select
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[13px]"
                >
                  <option value="">All states</option>
                  {STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <span className="text-[12.5px] text-slate-500" aria-live="polite">
                {shown.length} of {ROWS.length} shown
              </span>
            </div>
            <TableWrap caption={`NIRF ${YEAR} Management ranking, top ${ROWS.length}${PREV ? `, with ${PREV} ranks` : ""}`}>
              <thead>
                <tr>
                  <Th className="w-[64px]">Rank</Th>
                  <Th>Institute</Th>
                  <Th>City, state</Th>
                  <Th className="text-right">Score</Th>
                  {PREV && <Th className="text-right">{PREV} rank</Th>}
                  {PREV && <Th className="text-right">Change</Th>}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => {
                  const slug = linked(r);
                  const parent = parentMatchLabel(r);
                  return (
                    <tr key={r.nirfInstituteId}>
                      <Td className="tabular-nums font-semibold">{r.rank}</Td>
                      <Td>
                        {slug ? (
                          <Link to={institutePath(slug)} className="font-semibold text-[#2F43F2] hover:underline">
                            {r.name}
                          </Link>
                        ) : (
                          r.name
                        )}
                        {parent && (
                          <span className="mt-0.5 block text-[12px] text-slate-600">
                            <strong className="font-semibold">{parent}.</strong> {r.matchNote}
                          </span>
                        )}
                      </Td>
                      <Td>
                        {r.city}, {r.state}
                      </Td>
                      <Td className="text-right tabular-nums">{r.score}</Td>
                      {PREV && <Td className="text-right tabular-nums">{r.previousRank ?? "—"}</Td>}
                      {PREV && (
                        <Td className="text-right tabular-nums">
                          {r.change === null ? (
                            "—"
                          ) : r.change > 0 ? (
                            <span className="font-semibold text-emerald-700">
                              <span aria-hidden>▲</span> up {r.change}
                            </span>
                          ) : r.change < 0 ? (
                            <span className="font-semibold text-rose-700">
                              <span aria-hidden>▼</span> down {-r.change}
                            </span>
                          ) : (
                            <span className="text-slate-500">no change</span>
                          )}
                        </Td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </TableWrap>
            <p className="mt-3 max-w-3xl text-[13px] leading-6 text-slate-600">
              Ties share a rank, so a rank can be skipped. NIRF also publishes a 101-125 band without individual ranks; it is
              not listed here.
            </p>
          </Section>

          {PREV && (UP.length > 0 || DOWN.length > 0) && (
            <Section id="movers" title={`Which institutes moved most between NIRF ${PREV} and ${YEAR}?`}>
              <ul className="max-w-3xl list-disc space-y-1.5 pl-5 text-[14.5px] leading-7 text-slate-700">
                {UP.length > 0 && (
                  <li>
                    <strong className="font-semibold">Biggest rises:</strong> {joinNames(UP.map(moveText))}.
                  </li>
                )}
                {DOWN.length > 0 && (
                  <li>
                    <strong className="font-semibold">Biggest falls:</strong> {joinNames(DOWN.map(moveText))}.
                  </li>
                )}
                <li>Only institutes in both top-100 lists under the same NIRF institute ID are compared.</li>
              </ul>
            </Section>
          )}

          <Section id="how-nirf-ranks" title="How does NIRF rank management institutes?">
            <p className="max-w-3xl text-[14.5px] leading-7 text-slate-700">
              NIRF, run by the Ministry of Education, scores each institute that submits data on five parameter groups:
              Teaching, Learning and Resources; Research and Professional Practice; Graduation Outcomes; Outreach and
              Inclusivity; and Perception. The total is out of 100. A rank describes the institution, not your chances: for
              admission, check each institute&rsquo;s own criteria, such as the{" "}
              <Link to={IIM_CUTOFFS_PATH} className="font-medium text-[#2F43F2] underline">
                IIM CAT cut-offs
              </Link>
              .
            </p>
          </Section>

          <Section id="faq" title="Frequently asked questions">
            <FaqList faqs={FAQS} />
          </Section>

          <Section id="more" title="More ways to shortlist MBA colleges">
            <LinkChips
              label="MBA college lists"
              items={[
                { to: MBA_PATHS.colleges, label: "MBA colleges with verified profiles" },
                ...(isPublished(MBA_PATHS.bestRoi) ? [{ to: MBA_PATHS.bestRoi, label: "Best ROI MBA colleges" }] : []),
                ...(isPublished(MBA_PATHS.compare) ? [{ to: MBA_PATHS.compare, label: "Compare MBA colleges" }] : []),
                { to: IIM_CUTOFFS_PATH, label: "IIM CAT cut-offs" },
              ]}
            />
          </Section>

          <Section id="sources" title="Sources">
            <Card>
              <ul className="space-y-3 text-[13.5px] leading-6 text-slate-700">
                {sources.map((e) => (
                  <li key={e!.year}>
                    <a href={e!.source.url} target="_blank" rel="noopener noreferrer" className="font-medium wrap-anywhere underline decoration-dotted underline-offset-2 hover:text-[#2F43F2]">
                      {e!.source.title}
                    </a>
                    {e!.source.archiveUrl && (
                      <>
                        {" "}
                        (official page;{" "}
                        <a href={e!.source.archiveUrl} target="_blank" rel="noopener noreferrer" className="wrap-anywhere underline decoration-dotted underline-offset-2 hover:text-[#2F43F2]">
                          the archived copy we read
                        </a>
                        , checked {formatDay(e!.source.retrievedAt)})
                      </>
                    )}
                    {e!.releaseSource && (
                      <span className="block text-[12.5px] text-slate-500">
                        Release:{" "}
                        <a href={e!.releaseSource.url} target="_blank" rel="noopener noreferrer" className="underline decoration-dotted underline-offset-2 hover:text-[#2F43F2]">
                          {e!.releaseSource.title}
                        </a>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          </Section>

          <MbaToolsNav current={PATH} />

          <RelatedMbaPages current={PATH} />

          <MbaConversion intent="NIRF management ranking enquiry" formId="nirf_management_ranking" />
        </Container>
      </PageShell>
    </>
  );
}
