import { Link } from "react-router-dom";
import PageSEO from "@/components/SEO/PageSEO";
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
  Section,
  SourcesList,
  TableWrap,
  Td,
  Th,
} from "@/components/mba-public/MbaPublicUi";
import type { OfficialSource } from "@/api/mba";
import {
  IIM_CUTOFFS_PATH,
  LATEST_POLICY_BATCH,
  PREVIOUS_POLICY_BATCH,
  articleJsonLd,
  breadcrumbJsonLd,
  catYearForBatch,
  faqJsonLd,
  formatDay,
  institutePath,
  isPublished,
  joinNames,
  lastCheckedIso,
  mbaCrumbs,
  type Faq,
} from "@/lib/mbaPublic";
import { MBA_PATHS, shortlistingPath } from "@/lib/mbaRoutes.mjs";
import { PAST_YEARS_PATH } from "@/lib/mbaArchiveIndex";
import { latestPolicyStatusSentence } from "@/lib/iimCallPredictor";
import {
  INSTITUTE_CHANGES,
  POLICY_STATE_LABEL,
  PUBLISHED_CHANGES,
  changePhrase,
  changeSummary,
  changesInState,
  formulaLine,
  formulaStatus,
  type InstituteChange,
} from "@/lib/catPolicyChanges";

const PATH = MBA_PATHS.admissionChanges;
const CAT_YEAR = catYearForBatch(LATEST_POLICY_BATCH);
const TITLE = `What Changed for CAT ${CAT_YEAR} Admissions (IIM ${LATEST_POLICY_BATCH})`;
const H1 = `What Changed for CAT ${CAT_YEAR} Admissions: IIM Policies for the ${LATEST_POLICY_BATCH} Batch`;
const DESCRIPTION = `IIM by IIM: which ${LATEST_POLICY_BATCH} admission policies are out, what changed from ${PREVIOUS_POLICY_BATCH} (minimums, rules) and the official link for each.`;
const CRUMBS = mbaCrumbs({ name: "Resources", to: MBA_PATHS.resources }, { name: `CAT ${CAT_YEAR} admission changes` });

const COUNT = INSTITUTE_CHANGES.length;
const names = (list: InstituteChange[]) => list.map((c) => c.inst.shortName);
const NO_MINIMUM = changesInState("latest-no-minimum");
const LATEST = changesInState("latest");
const PENDING = changesInState("latest-minimums-pending");
const PREVIOUS = changesInState("previous");
const UNCHANGED = LATEST.filter((c) => c.minimums.kind === "same" || c.minimums.kind === "unchanged-per-policy");
const CHANGED = LATEST.filter((c) => c.minimums.kind === "changed");
const NOT_COMPARED = LATEST.filter((c) => c.minimums.kind === "latest-only");
/** The day the IIMs still on the previous batch were last checked for a newer policy. */
const PREVIOUS_CHECKED = PREVIOUS.map((c) => c.checkedOn ?? "").filter(Boolean).sort().pop() ?? null;

const SOURCES: OfficialSource[] = INSTITUTE_CHANGES.flatMap((c) => (c.source ? [c.source] : []));
const UPDATED = lastCheckedIso(SOURCES);

const is = (n: number) => (n === 1 ? "has" : "have");

function answerText(): string {
  const parts = [
    `${PUBLISHED_CHANGES.length} of the ${COUNT} IIMs have published their ${LATEST_POLICY_BATCH} admission policy (the batch admitted through CAT ${CAT_YEAR}): ${joinNames(names(PUBLISHED_CHANGES))}.`,
  ];
  if (NO_MINIMUM.length)
    parts.push(
      `${joinNames(names(NO_MINIMUM))} now ${NO_MINIMUM.length === 1 ? "sets" : "set"} no CAT ${CAT_YEAR} percentile minimum${
        NO_MINIMUM.every((c) => c.minimums.kind === "removed") ? `, after publishing cut-offs for ${PREVIOUS_POLICY_BATCH}` : ""
      }.`,
    );
  if (UNCHANGED.length) parts.push(`${joinNames(names(UNCHANGED))} kept ${UNCHANGED.length === 1 ? "its" : "their"} ${PREVIOUS_POLICY_BATCH} minimums.`);
  if (PREVIOUS.length)
    parts.push(
      `The other ${PREVIOUS.length} had not published when we last checked${PREVIOUS_CHECKED ? ` on ${formatDay(PREVIOUS_CHECKED)}` : ""}, so their ${PREVIOUS_POLICY_BATCH} policies are the latest official ones.`,
    );
  return parts.join(" ");
}

const FAQS: Faq[] = [
  {
    q: `Which IIMs have published their ${LATEST_POLICY_BATCH} admission policy?`,
    a: latestPolicyStatusSentence("the IIM call predictor"),
  },
  ...(NO_MINIMUM.length
    ? [
        {
          q: `Which IIM has no CAT ${CAT_YEAR} percentile minimum?`,
          a: NO_MINIMUM.map(changeSummary).join(" "),
        },
      ]
    : []),
  {
    q: `Did the IIMs' minimum CAT percentiles change for CAT ${CAT_YEAR}?`,
    a: [
      UNCHANGED.length ? `${joinNames(names(UNCHANGED))} state${UNCHANGED.length === 1 ? "s" : ""} the same minimums as for ${PREVIOUS_POLICY_BATCH}.` : "",
      CHANGED.length ? `${joinNames(names(CHANGED))} changed some figures; each change is listed above with its source.` : "",
      NOT_COMPARED.length
        ? `For ${joinNames(names(NOT_COMPARED))} we hold only the ${LATEST_POLICY_BATCH} minimums, so this page shows them without claiming a change.`
        : "",
      PREVIOUS.length ? `The other IIMs have not published ${LATEST_POLICY_BATCH} minimums yet.` : "",
    ]
      .filter(Boolean)
      .join(" "),
  },
  {
    q: "Did the IIM shortlisting weights change?",
    a: `We hold each IIM's latest shortlisting formula only, not the one before it, so this page lists the ${LATEST_POLICY_BATCH} weights where they are out and does not claim any change in them. The IIM shortlisting criteria guide explains each formula.`,
  },
  {
    q: "Does clearing an IIM's minimum percentile mean I will get a call?",
    a: "No. A minimum only makes you eligible to be considered. Each IIM then ranks eligible candidates on its own composite score, and the percentile of the last candidate called is usually well above the minimum. No one can guarantee an IIM call or admission.",
  },
];

const link = "font-medium text-[#2F43F2] underline decoration-[#2F43F2]/30 underline-offset-2 hover:decoration-[#2F43F2]";

function InstituteName({ c }: { c: InstituteChange }) {
  const to = institutePath(c.inst.slug);
  return isPublished(to) ? (
    <Link to={to} className="hover:text-[#2F43F2]">
      {c.inst.shortName}
    </Link>
  ) : (
    <>{c.inst.shortName}</>
  );
}

function ChangeCard({ c }: { c: InstituteChange }) {
  const m = c.minimums;
  const formula = c.composite?.policyBatch === LATEST_POLICY_BATCH ? formulaLine(c.composite) : null;
  const formulaPage = shortlistingPath(c.inst.slug);
  return (
    <Card>
      <article aria-labelledby={`change-${c.inst.slug}`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id={`change-${c.inst.slug}`} className="font-[Poppins] text-[17px] font-semibold text-[#0E1629]">
            <InstituteName c={c} />
          </h3>
          <span className="rounded-full bg-[#2F43F2]/[0.06] px-2.5 py-0.5 text-[12px] font-semibold text-[#2335d0]">{POLICY_STATE_LABEL[c.state]}</span>
        </div>
        <p className="mt-2 text-[15px] leading-7 text-slate-700">{changeSummary(c)}</p>
        {m.kind === "removed" && (
          <div className="mt-3">
            <TableWrap caption={`${c.inst.shortName}: ${PREVIOUS_POLICY_BATCH} cut-offs against ${LATEST_POLICY_BATCH}`} fit>
              <thead>
                <tr>
                  <Th>Group</Th>
                  <Th>{PREVIOUS_POLICY_BATCH} (CAT {catYearForBatch(PREVIOUS_POLICY_BATCH)})</Th>
                  <Th>{LATEST_POLICY_BATCH} (CAT {CAT_YEAR})</Th>
                </tr>
              </thead>
              <tbody>
                {m.previous.map((r) => (
                  <tr key={`${r.programCode}-${r.group}`}>
                    <Td className="font-medium">{r.group}</Td>
                    <Td>{r.previous}</Td>
                    <Td className="font-medium text-emerald-800">No percentile minimum</Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </div>
        )}
        {m.kind === "changed" && (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-[14px] leading-6 text-slate-700">
            {m.changes.map((x) => (
              <li key={`${x.programCode}-${x.group}-${x.field}`}>
                {x.group}: {changePhrase(x)}
              </li>
            ))}
          </ul>
        )}
        {formula && (
          <p className="mt-3 text-[14px] leading-6 text-slate-700">
            <span className="font-semibold text-[#0E1629]">{LATEST_POLICY_BATCH} shortlisting score:</span> {formula}
            {isPublished(formulaPage) && (
              <>
                {" "}
                <Link to={formulaPage} className={link}>
                  How it is scored
                </Link>
              </>
            )}
          </p>
        )}
        <p className="mt-2">
          <Cite source={c.latestSource} prefix="Official policy" />
        </p>
      </article>
    </Card>
  );
}

export default function Cat2026AdmissionChanges() {
  const jsonLd = [
    articleJsonLd({ headline: H1, description: DESCRIPTION, path: PATH, dateModified: UPDATED }),
    breadcrumbJsonLd(CRUMBS, PATH),
    faqJsonLd(FAQS),
  ];
  return (
    <>
      <PageSEO title={TITLE} description={DESCRIPTION} canonical={PATH} jsonLd={jsonLd} />
      <PageShell>
        <Hero
          crumbs={CRUMBS}
          eyebrow={`CAT ${CAT_YEAR} admissions · ${LATEST_POLICY_BATCH} batch`}
          title={H1}
          updated={formatDay(UPDATED)}
          answer={<p>{answerText()}</p>}
        />

        <Container className="mt-8 space-y-12 text-[16px]">
          <Section
            id="changes"
            title={`What changed at each IIM that has published for ${LATEST_POLICY_BATCH}?`}
            lead={
              <p>
                Each IIM&rsquo;s {LATEST_POLICY_BATCH} policy against its {PREVIOUS_POLICY_BATCH} one, only where our data holds
                both. Where we hold only the new figures, they are shown without claiming a change. We hold each IIM&rsquo;s
                latest shortlisting formula, not the one before it, so weights are shown, never compared.
              </p>
            }
          >
            <div className="grid gap-4">
              {[...NO_MINIMUM, ...CHANGED, ...UNCHANGED, ...NOT_COMPARED, ...PENDING].map((c) => (
                <ChangeCard key={c.inst.slug} c={c} />
              ))}
            </div>
          </Section>

          {PREVIOUS.length > 0 && (
            <Section id="not-published" title={`Which IIMs have not published their ${LATEST_POLICY_BATCH} policy yet?`}>
              <p className="max-w-3xl text-[15px] leading-7 text-slate-700">
                {joinNames(names(PREVIOUS))} {is(PREVIOUS.length)} not published a {LATEST_POLICY_BATCH} policy for CAT {CAT_YEAR}{" "}
                as of our last check{PREVIOUS_CHECKED ? ` on ${formatDay(PREVIOUS_CHECKED)}` : ""}. Until they do, the{" "}
                <Link to={IIM_CUTOFFS_PATH} className={link}>
                  IIM cut-offs table
                </Link>{" "}
                and the{" "}
                <Link to={MBA_PATHS.callPredictor} className={link}>
                  IIM call predictor
                </Link>{" "}
                use their {PREVIOUS_POLICY_BATCH} policies and say so. Their next policy may change the figures, so treat
                last year&rsquo;s as a guide.
              </p>
            </Section>
          )}

          <Section
            id="status"
            title="Which policy do the tools use for each IIM?"
            lead={<p>{latestPolicyStatusSentence("the IIM call predictor")}</p>}
          >
            <TableWrap caption={`IIM admission policy status for the ${LATEST_POLICY_BATCH} batch`}>
              <thead>
                <tr>
                  <Th>IIM</Th>
                  <Th>Policy status</Th>
                  <Th>Minimums used (General)</Th>
                  <Th>Shortlisting formula</Th>
                  <Th>Checked</Th>
                  <Th>Official link</Th>
                </tr>
              </thead>
              <tbody>
                {INSTITUTE_CHANGES.map((c) => (
                  <tr key={c.inst.slug} data-state={c.state}>
                    <Td className="font-semibold">
                      <InstituteName c={c} />
                    </Td>
                    <Td className="text-[13px]">{POLICY_STATE_LABEL[c.state]}</Td>
                    <Td className="text-[13px]">
                      {c.state === "latest-no-minimum"
                        ? "No percentile minimum"
                        : c.generalMinimum
                          ? `${c.generalMinimum} (${c.minimumsBatch})`
                          : "Not published"}
                    </Td>
                    <Td className="text-[13px] text-slate-600">{formulaStatus(c)}</Td>
                    <Td className="whitespace-nowrap text-[13px] tabular-nums">{formatDay(c.checkedOn) || "—"}</Td>
                    <Td className="text-[13px]">
                      {c.source ? (
                        <a href={c.source.url} target="_blank" rel="noopener noreferrer" className={link}>
                          {c.inst.shortName} {c.sourceBatch ?? ""} policy
                        </a>
                      ) : (
                        "—"
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <div className="mt-4">
              <MinimumsCaveat />
            </div>
          </Section>

          <Section id="next" title="What should you do with this?">
            <ul className="max-w-3xl list-disc space-y-2 pl-5 text-[15px] leading-7 text-slate-700">
              <li>
                Check your percentiles against every IIM&rsquo;s minimums in the{" "}
                <Link to={MBA_PATHS.predictor} className={link}>
                  CAT college predictor
                </Link>
                , and your composite under each formula in the{" "}
                <Link to={MBA_PATHS.callPredictor} className={link}>
                  IIM call predictor
                </Link>
                .
              </li>
              <li>
                See every category&rsquo;s minimums in the{" "}
                <Link to={IIM_CUTOFFS_PATH} className={link}>
                  IIM cut-offs table
                </Link>
                {isPublished(MBA_PATHS.shortlistingCriteria) && (
                  <>
                    {" "}
                    and how each IIM weighs your profile in the{" "}
                    <Link to={MBA_PATHS.shortlistingCriteria} className={link}>
                      IIM shortlisting criteria
                    </Link>
                  </>
                )}
                .
              </li>
              {isPublished(PAST_YEARS_PATH) && (
                <li>
                  See how each IIM&rsquo;s minimums moved before this year in{" "}
                  <Link to={PAST_YEARS_PATH} className={link}>
                    IIM cut-offs in past years (2021-23 to 2026-28)
                  </Link>
                  .
                </li>
              )}
              <li>
                Follow interview calls on the{" "}
                <Link to={MBA_PATHS.shortlists2027} className={link}>
                  IIM shortlists 2027 tracker
                </Link>
                .
              </li>
            </ul>
          </Section>

          <Section id="faq" title="Frequently asked questions">
            <FaqList faqs={FAQS} />
          </Section>

          <SourcesList sources={SOURCES} />

          <MbaToolsNav current={PATH} />

          <MbaConversion
            intent={`CAT ${CAT_YEAR} admission changes`}
            formId="mba_cat_admission_changes"
            exam="CAT"
            subheading="An MBA counsellor will go through your CAT percentile and profile against each IIM's latest policy, and help you plan applications and interviews. Free call, no login needed. We guide; admission decisions are always the institute's."
          />
        </Container>
      </PageShell>
    </>
  );
}
