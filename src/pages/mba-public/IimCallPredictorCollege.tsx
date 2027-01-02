import { useId, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import PageSEO from "@/components/SEO/PageSEO";
import PredictorApplyCard from "@/components/predictors/PredictorApplyCard";
import QuickLeadForm from "@/components/leads/QuickLeadForm";
import LoginGate from "@/components/leads/LoginGate";
import WhatsAppShare from "@/components/predictors/WhatsAppShare";
import AfterResultPackCard from "@/components/mba-public/AfterResultPackCard";
import { ResultAlertCard } from "@/components/mba-public/ResultAlertCard";
import { MinimumsTable, NoMinimumCutoffs } from "@/components/mba-public/CollegeSections";
import { ProfileForm, ResultRow } from "@/components/mba-public/IimCallPredictorParts";
import { useProfilePrefill } from "@/lib/iimCallPredictorPrefill";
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
  AfterResultReading,
  Section,
  SourcesList,
  TableWrap,
  Td,
  Th,
} from "@/components/mba-public/MbaPublicUi";
import { useSignedIn } from "@/lib/loginGate";
import { bucket, trackEvent } from "@/lib/analytics";
import { MBA_CATEGORIES, type OfficialSource } from "@/api/mba";
import type { CompositePolicy, MbaCollege } from "@/data/mbaSnapshotTypes";
import {
  IIM_CUTOFFS_PATH,
  LATEST_POLICY_BATCH,
  MBA_INSTITUTES,
  breadcrumbJsonLd,
  catYearForBatch,
  describeMinimum,
  faqJsonLd,
  formatDay,
  isPublished,
  joinNames,
  lastCheckedIso,
  mbaCrumbs,
  programsWithCutoffs,
  setsNoMinimum,
  thresholdRows,
  type Faq,
} from "@/lib/mbaPublic";
import { noMinimumSentence } from "@/lib/mbaCollegeText";
import { MBA_PATHS, collegePath, collegeTabPath, iimCallPredictorPath, shortlistingPath } from "@/lib/mbaRoutes.mjs";
import { PAST_YEARS_PATH, hasPastYears, pastYearsAnchor } from "@/lib/mbaArchiveIndex";
import { absoluteUrl } from "@/lib/siteUrl.mjs";
import {
  EMPTY_PROFILE_DRAFT,
  STATUS_LABEL,
  compositeFor,
  factorsUsed,
  isCatOnly,
  oneIimLeadSummary,
  predictCalls,
  validateProfile,
  weightLabel,
  type IimPrediction,
  type ProfileDraft,
  type ProfileErrors,
} from "@/lib/iimCallPredictor";

/**
 * One IIM's call predictor (/iim-call-predictor/iim-ahmedabad): the all-IIM
 * predictor's form and result, scoped to this IIM's own policy. The page says
 * what the shortlisting criteria page does not repeat in full: which policy is
 * used, the weights in one table (point tables stay on the criteria page), the
 * minimums the check uses, and the gap to them. The result stays behind the
 * login, as on the all-IIM predictor. Every figure is from the snapshot.
 */

/** Where the data holds no figure, the page says so rather than estimate one. */
const NOT_VERIFIED = "Not verified";

const fmt = (n: number) => String(Math.round(n * 100) / 100);

/** "2026-28 (CAT 2025)" */
const batchLabel = (batch: string) => {
  const y = catYearForBatch(batch);
  return y ? `${batch} (CAT ${y})` : batch;
};

/** What the page knows about one IIM, from the snapshot alone. */
function factsFor(inst: MbaCollege) {
  const policy = compositeFor(inst.slug);
  const hasWeights = !!policy && policy.status !== "not_published" && policy.parts.length > 0;
  const code = programsWithCutoffs(inst)[0] ?? null;
  const general = code ? thresholdRows(inst, "General", false).find((r) => r.programCode === code) : undefined;
  const noMinimum = setsNoMinimum(general?.records ?? []);
  const minBatch = general?.policyBatch ?? null;
  const byCategory = code
    ? MBA_CATEGORIES.map((c) => ({
        label: c.label,
        records: thresholdRows(inst, c.id, false).find((r) => r.programCode === code)?.records ?? [],
      }))
    : [];
  return {
    policy,
    hasWeights,
    catOnly: hasWeights && isCatOnly(policy!),
    code,
    general,
    noMinimum,
    minBatch,
    /** The minimums on record are from an earlier batch than the latest (IIM Udaipur's 2026-28). */
    minPast: minBatch !== null && minBatch !== LATEST_POLICY_BATCH,
    byCategory,
    blocked: hasWeights ? policy!.parts.flatMap((p) => p.components).filter((c) => !c.computable) : [],
  };
}
type Facts = ReturnType<typeof factsFor>;

const weightsText = (policy: CompositePolicy) => policy.parts.map((p) => `${p.label} ${weightLabel(policy, p)}`).join(" + ");

function minimumsAnswer(inst: MbaCollege, f: Facts): string {
  const name = inst.shortName;
  if (f.noMinimum) return noMinimumSentence(inst) ?? `${name}'s ${f.minBatch} policy sets no minimum CAT percentile.`;
  const rows = f.byCategory
    .map((r) => ({ label: r.label, text: describeMinimum(r.records) }))
    .filter((r): r is { label: string; text: string } => !!r.text);
  if (!f.minBatch || rows.length === 0) return inst.cutoffNotes ?? `${NOT_VERIFIED}: no official minimum for ${name} is on record.`;
  return (
    `Under ${name}'s ${batchLabel(f.minBatch)} policy, the minimums for non-PwD candidates are: ` +
    `${rows.map((r) => `${r.label} ${r.text}`).join("; ")}.` +
    (f.minPast ? ` These are the latest minimums on record; the ${LATEST_POLICY_BATCH} figures may differ.` : "") +
    " They are minimums to be considered, not the percentile at which calls stopped."
  );
}

function faqsFor(inst: MbaCollege, f: Facts): Faq[] {
  const name = inst.shortName;
  const { policy } = f;
  const checked = policy ? formatDay(policy.source.retrievedAt) : "";
  const minimumStep = f.noMinimum
    ? `Its ${f.minBatch} policy sets no CAT percentile minimum, so there is none to check; the result says what applies instead.`
    : `First it checks your overall and sectional percentiles against the minimums ${name} publishes for your category, PwD status and gender.`;
  const compositeStep = !f.hasWeights
    ? `${name} publishes no shortlisting weights, so no composite is shown.`
    : f.catOnly
      ? `${name} ranks the interview shortlist on the CAT percentile alone, so that is the score shown.`
      : `Then it applies ${name}'s shortlisting formula (${weightsText(policy!)}) to your figures wherever they are enough to work it out.`;
  const faqs: Faq[] = [
    {
      q: `How does the ${name} call predictor work?`,
      a: `It reads ${name}'s own admission policy. ${minimumStep} ${compositeStep} Everything is calculated in your browser.`,
    },
    {
      q: `Will my percentile get me an ${name} interview call?`,
      a: `The tool cannot say. ${name} publishes ${f.hasWeights ? "its minimums and its formula" : "its minimums"}, not the score at which calls stopped, and that depends on everyone who applied. So it tells you whether you clear the minimums and by how many percentile points${f.hasWeights && !f.catOnly ? ", and your composite under the formula" : ""}. It never says you will or will not get a call.`,
    },
    { q: `What is the minimum CAT percentile for ${name} in each category?`, a: minimumsAnswer(inst, f) },
    {
      q: `What does ${name} weigh when shortlisting for the interview?`,
      a: f.hasWeights
        ? `Under its ${policy!.policyBatch} policy: ${weightsText(policy!)}.${f.catOnly ? " Academics and work experience do not change a candidate's place in the interview shortlist." : ""}`
        : policy
          ? policy.formulaSummary
          : `${NOT_VERIFIED}: no shortlisting policy for ${name} is on record.`,
    },
  ];
  if (policy) {
    faqs.push({
      q: `Which ${name} admission policy does the predictor use?`,
      a:
        (policy.status === "published"
          ? `The ${policy.policyBatch} policy, for the batch admitted through CAT ${policy.catYear}.`
          : `The ${batchLabel(policy.policyBatch)} policy, labelled as such: ${name}'s ${LATEST_POLICY_BATCH} policy was not published when we last checked on ${checked}, so the formula may change.`) +
        (f.minBatch && f.minBatch !== policy.policyBatch ? ` The minimums come from the ${batchLabel(f.minBatch)} policy, the latest on record.` : ""),
    });
  }
  if (f.blocked.length > 0) {
    faqs.push({
      q: `Which parts of the ${name} score can the predictor not work out?`,
      a: `${joinNames(f.blocked.map((c) => c.label))}. They need figures ${name} does not publish (such as the top score or the applicant pool's mean), so they are shown as not computable rather than guessed.`,
    });
  }
  faqs.push({
    q: `Do I need to log in to see my ${name} result?`,
    a: "Yes, the result needs a free login with your mobile number (a one-time code), so an MBA counsellor can follow up if you want help. Your marks are not sent anywhere to calculate the result; a one-line summary is attached to your enquiry so the counsellor knows your profile.",
  });
  return faqs;
}

function heroAnswer(inst: MbaCollege, f: Facts): string {
  const name = inst.shortName;
  const { policy } = f;
  const which = policy ? ` ${batchLabel(policy.policyBatch)}` : "";
  const minimum = f.noMinimum
    ? `its ${f.minBatch} policy sets no CAT percentile minimum, so you see what applies instead`
    : "you see whether you clear its minimum percentiles for your category, and by how much";
  const composite = !f.hasWeights
    ? `. ${name} publishes no shortlisting weights, so no composite is shown`
    : f.catOnly
      ? `. ${name} ranks the interview shortlist on the CAT percentile alone`
      : `, and your composite under its own formula (${factorsUsed(policy!).join(", ")})`;
  // Answer first, in its own sentence: the lead splits after it when the
  // whole runs past the answer-first word budget (lib/splitLead).
  const detail = minimum.charAt(0).toUpperCase() + minimum.slice(1);
  return `This tool checks your CAT percentiles, category, academics and work experience against ${name}'s official${which} shortlisting policy. ${detail}${composite}. It is an estimate, not a call.`;
}

/** The composite in one table: each part's weight and what it scores (point tables stay on the criteria page). */
function WeightsTable({ policy }: { policy: CompositePolicy }) {
  return (
    <TableWrap caption={`${policy.shortName} shortlisting score weights`}>
      <thead>
        <tr>
          <Th>Part</Th>
          <Th>Weight</Th>
          <Th>Scored on</Th>
        </tr>
      </thead>
      <tbody>
        {policy.parts.map((part) => (
          <tr key={part.id}>
            <Td className="font-semibold">{part.label}</Td>
            <Td className="tabular-nums">{weightLabel(policy, part)}</Td>
            <Td className="text-[13px]">
              <ul className="space-y-0.5">
                {part.components.map((c) => (
                  <li key={c.id}>
                    {c.label}: {c.maxPoints != null ? `up to ${c.maxPoints} points` : <span className="text-slate-500">points {NOT_VERIFIED.toLowerCase()}</span>}
                    {!c.computable && <span className="text-slate-500"> (not computable by a student)</span>}
                  </li>
                ))}
              </ul>
              {part.combine === "oneOf" && <p className="mt-1 text-[12px] text-slate-500">Only one of these counts.</p>}
            </Td>
          </tr>
        ))}
      </tbody>
    </TableWrap>
  );
}

function CollegePredictor({ inst }: { inst: MbaCollege }) {
  const uid = useId();
  const signedIn = useSignedIn();
  const [draft, setDraft] = useState<ProfileDraft>(EMPTY_PROFILE_DRAFT);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [row, setRow] = useState<IimPrediction | null>(null);
  const [summary, setSummary] = useState("");
  const [overall, setOverall] = useState<number | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  useProfilePrefill(setDraft);

  const name = inst.shortName;
  const path = iimCallPredictorPath(inst.slug);
  const f = factsFor(inst);
  const { policy } = f;
  const criteria = shortlistingPath(inst.slug);
  const hasCriteria = isPublished(criteria);
  const cutoffTab = collegeTabPath(inst.slug, "cutoff");
  const crumbs = mbaCrumbs({ name: "IIM call predictor", to: MBA_PATHS.callPredictor }, { name });
  const faqs = faqsFor(inst, f);
  const cutoffSource = f.general?.source ?? null;
  const sources: OfficialSource[] = [...(policy ? [policy.source, ...policy.extraSources] : []), ...(cutoffSource ? [cutoffSource] : [])];
  const updatedIso = lastCheckedIso(sources);
  const others = MBA_INSTITUTES.filter((i) => i.slug !== inst.slug && isPublished(iimCallPredictorPath(i.slug)));
  const otherCodes = programsWithCutoffs(inst).slice(1);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const { profile, errors: found } = validateProfile(draft);
    setErrors(found);
    if (!profile) {
      setRow(null);
      return;
    }
    const [result] = predictCalls(profile, [inst]);
    setRow(result);
    setOverall(profile.overall);
    setSummary(oneIimLeadSummary(profile, result));
    trackEvent("mba_college_predictor_used", {
      tool: "iim_call_predictor_college",
      percentile_bucket: bucket(profile.overall),
      results: result.minimum.status === "meets" ? 1 : 0,
    });
    requestAnimationFrame(() => resultRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }));
  };

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: `${name} Call Predictor`,
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web",
      url: absoluteUrl(path),
      description: `Checks a CAT profile against ${name}'s official minimum percentiles${f.hasWeights ? " and estimates the shortlisting composite under its published formula" : ""}.`,
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      ...(updatedIso ? { dateModified: updatedIso } : {}),
    },
    faqJsonLd(faqs),
    breadcrumbJsonLd(crumbs, path),
  ];

  const composite = row?.composite;
  const scored = composite && (composite.kind === "full" || composite.kind === "partial") ? composite.scores : [];

  return (
    <>
      <PageSEO
        title={`${name} Call Predictor 2027`}
        description={`Free ${name} call predictor for CAT 2026: check its official minimum percentiles${f.hasWeights && !f.catOnly ? " and estimate your shortlisting composite" : " for your category"}.`}
        canonical={path}
        jsonLd={jsonLd}
      />
      <PageShell>
        <Hero
          lead={false}
          aside={<PredictorApplyCard exam="mba" page="iim_call_predictor_college" />}
          asideOnPhones={false}
          crumbs={crumbs}
          eyebrow={`Free tool · ${policy ? STATUS_LABEL[policy.status] : "estimate"}`}
          title={`${name} Call Predictor 2027`}
          updated={formatDay(updatedIso)}
          answer={<p>{heroAnswer(inst, f)}</p>}
        >
          {policy && policy.status === "previous_policy" && (
            <p className="mt-3 max-w-3xl rounded-xl bg-amber-50 px-3 py-2 text-[13px] leading-6 text-amber-900">
              Uses {name}&rsquo;s {batchLabel(policy.policyBatch)} policy, the latest official one when we last checked on{" "}
              {formatDay(policy.source.retrievedAt)}. The {LATEST_POLICY_BATCH} formula may differ.
            </p>
          )}
        </Hero>

        <Container className="mt-6 space-y-12">
          <Card>
            <h2 className="font-[Poppins] text-[18px] font-semibold">Your CAT and academic profile for {name}</h2>
            <ProfileForm uid={uid} draft={draft} setDraft={setDraft} errors={errors} onSubmit={submit} submitLabel={`Predict my ${name} call`} />
          </Card>

          {row && (
            <div ref={resultRef} className="scroll-mt-24 space-y-6">
              <LoginGate
                tool="iim_call_predictor_college"
                search={{ exam: "CAT", tool: `${name} Call Predictor`, summary }}
                title={`Your ${name} estimate is ready`}
                message={`Log in free with your mobile number to see whether you clear ${name}'s minimums and your score under its formula. It takes 20 seconds and your result opens right here.`}
                button={`Log in to see my ${name} result`}
              >
                <Section id="result" title={`Your ${name} estimate`}>
                  <ol>
                    <ResultRow row={row} />
                  </ol>
                  {scored.length > 0 && (
                    <TableWrap caption={`Your ${name} score, part by part`}>
                      <thead>
                        <tr>
                          <Th>Component</Th>
                          <Th className="text-right">Your points</Th>
                          <Th className="text-right">Max</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {scored.map((s) => (
                          <tr key={s.component.id}>
                            <Td>{s.component.label}</Td>
                            <Td className="text-right tabular-nums">
                              {s.points !== null ? fmt(s.points) : <span className="text-slate-500">{s.missing === "not_computable" ? "Not computable" : "Not covered"}</span>}
                            </Td>
                            <Td className="text-right tabular-nums">{s.component.maxPoints ?? "—"}</Td>
                          </tr>
                        ))}
                      </tbody>
                    </TableWrap>
                  )}
                  <p className="mt-3 max-w-3xl text-[12.5px] leading-6 text-slate-500">
                    Clearing a minimum makes you eligible to be ranked; actual calls usually go to candidates well above it. All
                    figures are estimates from {name}&rsquo;s published policy, not a call.
                  </p>
                  <WhatsAppShare
                    summary={`I checked my CAT profile against ${name}'s official shortlisting policy. Check yours:`}
                    path={path}
                    predictor="iim_call_predictor_college"
                    className="my-4"
                  />
                  <p className="text-[13.5px] text-slate-700">
                    <Link
                      to={overall !== null ? `${MBA_PATHS.callPredictor}?percentile=${overall}` : MBA_PATHS.callPredictor}
                      className="font-medium text-[#2F43F2] underline"
                    >
                      Check the same profile at all {MBA_INSTITUTES.length} IIMs
                    </Link>
                  </p>
                </Section>
              </LoginGate>
              {signedIn && (
                <QuickLeadForm
                  intent={`${name} call predictor: ${summary}`}
                  course="MBA"
                  exam="CAT"
                  formId="iim_call_predictor_college_result"
                  heading={`Want a counsellor to go through your ${name} application?`}
                  subheading="An MBA counsellor can review your composite, academics and work experience with you and plan applications and WAT-PI prep. Free call."
                />
              )}
            </div>
          )}

          <div className="mt-8 lg:hidden">
            <PredictorApplyCard exam="mba" page="iim_call_predictor_college" />
          </div>

          <Section
            id="composite"
            title={`How does ${name} build its shortlisting score?`}
            lead={
              policy ? (
                <p>
                  {policy.stageLabel}.{policy.status !== "not_published" && <> Formula from the {STATUS_LABEL[policy.status]}.</>}
                </p>
              ) : undefined
            }
          >
            {policy && f.hasWeights ? (
              <>
                <WeightsTable policy={policy} />
                {f.catOnly && (
                  <p className="mt-3 max-w-3xl text-[14px] leading-7 text-slate-700">
                    The interview shortlist is ranked on the CAT percentile alone, once a candidate clears the minimums.
                  </p>
                )}
                {policy.poolNormalisation && (
                  <p className="mt-3 max-w-3xl text-[13.5px] leading-6 text-slate-700">
                    <strong>After the formula:</strong> {policy.poolNormalisation}
                  </p>
                )}
                {f.blocked.length > 0 && (
                  <p className="mt-3 max-w-3xl text-[13.5px] leading-6 text-slate-700">
                    Not computable by a student, so never guessed: {joinNames(f.blocked.map((c) => c.label))}.
                  </p>
                )}
              </>
            ) : (
              <Card>
                <p className="text-[14px] leading-7 text-slate-700">
                  <strong>No shortlisting weights published.</strong>{" "}
                  {policy ? policy.formulaSummary : `${NOT_VERIFIED}: no shortlisting policy for ${name} is on record.`}
                </p>
              </Card>
            )}
            {policy && (
              <p className="mt-2">
                <Cite source={policy.source} />
              </p>
            )}
            <p className="mt-3 max-w-3xl text-[14px] leading-7 text-slate-700">
              {hasCriteria ? (
                <>
                  Point tables and a worked example are on the{" "}
                  <Link to={criteria} className="font-medium text-[#2F43F2] underline">
                    {name} shortlisting criteria
                  </Link>{" "}
                  page.
                </>
              ) : (
                <>
                  How every IIM shortlists is compared in the{" "}
                  <Link to={MBA_PATHS.shortlistingCriteria} className="font-medium text-[#2F43F2] underline">
                    IIM shortlisting criteria guide
                  </Link>
                  .
                </>
              )}
            </p>
          </Section>

          <Section
            id="minimums"
            title={f.noMinimum ? `Does ${name} set a CAT percentile minimum?` : `Minimum percentiles the ${name} predictor checks`}
            lead={f.noMinimum || !f.code ? undefined : <p>Overall, then VARC / DILR / QA, for each category. Your result shows how far you are from the one for your profile.</p>}
          >
            {f.code && f.noMinimum ? (
              <NoMinimumCutoffs inst={inst} code={f.code} />
            ) : f.code && f.minBatch ? (
              <>
                {f.minPast && (
                  <p className="mb-3 max-w-3xl rounded-xl bg-amber-50 px-3 py-2 text-[13px] leading-6 text-amber-900">
                    These are from the {batchLabel(f.minBatch)} policy, the latest minimums on record for {name}. The{" "}
                    {LATEST_POLICY_BATCH} figures may differ.
                  </p>
                )}
                <MinimumsTable inst={inst} code={f.code} caption={`${name} ${f.code} minimums the call predictor checks (${f.minBatch} policy)`} />
              </>
            ) : (
              <p className="text-[14px] leading-7 text-slate-700">{inst.cutoffNotes ?? `${NOT_VERIFIED}: no official minimum for ${name} is on record.`}</p>
            )}
            {otherCodes.length > 0 && (
              <p className="mt-2 text-[13px] leading-6 text-slate-600">
                The predictor checks the {f.code} programme. Minimums for {joinNames(otherCodes)} are on the{" "}
                <Link to={isPublished(cutoffTab) ? cutoffTab : collegePath(inst.slug)} className="font-medium text-[#2F43F2] underline">
                  {name} cut-off page
                </Link>
                .
              </p>
            )}
            <div className="mt-4">
              <MinimumsCaveat />
            </div>
          </Section>

          <AfterResultPackCard />

          <ResultAlertCard page={path} />

          <Section id="faq" title="Frequently asked questions">
            <FaqList faqs={faqs} />
          </Section>

          <Section id="more" title={`More on ${name} and other IIMs`}>
            <p className="max-w-3xl text-[14px] leading-7 text-slate-700">
              Check every IIM at once with the{" "}
              <Link to={MBA_PATHS.callPredictor} className="font-medium text-[#2F43F2] underline">
                IIM call predictor
              </Link>
              , read the{" "}
              <Link to={collegePath(inst.slug)} className="font-medium text-[#2F43F2] underline">
                {name} profile
              </Link>{" "}
              for fees, intake and placements, or compare minimums in the{" "}
              <Link to={IIM_CUTOFFS_PATH} className="font-medium text-[#2F43F2] underline">
                IIM cut-offs table
              </Link>
              .
              {hasPastYears(inst.slug) && isPublished(collegeTabPath(inst.slug, "cutoff")) && (
                <>
                  {" "}
                  {name}&rsquo;s minimums for earlier batches are in{" "}
                  <Link to={pastYearsAnchor(inst.slug)} className="font-medium text-[#2F43F2] underline">
                    {name} cut-offs in past years
                  </Link>
                  {isPublished(PAST_YEARS_PATH) && (
                    <>
                      , and every IIM&rsquo;s in{" "}
                      <Link to={PAST_YEARS_PATH} className="font-medium text-[#2F43F2] underline">
                        IIM cut-offs since 2021-23
                      </Link>
                    </>
                  )}
                  .
                </>
              )}
            </p>
            {others.length > 0 && (
              <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {others.map((o) => (
                  <li key={o.slug}>
                    <Link
                      to={iimCallPredictorPath(o.slug)}
                      className="block rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13.5px] font-medium text-slate-800 hover:border-[#2F43F2] hover:text-[#2F43F2]"
                    >
                      {o.shortName} call predictor
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <MbaToolsNav />

          <AfterResultReading current={path} />
          <RelatedMbaPages current={path} />

          <MbaConversion intent={`${name} call predictor enquiry`} formId="iim_call_predictor_college_page" heading={`Planning your ${name} application?`} />

          <SourcesList sources={sources} intro={<>Official documents used on this page{updatedIso ? `, last checked on ${formatDay(updatedIso)}` : ""}.</>} />
        </Container>
      </PageShell>
    </>
  );
}

export default function IimCallPredictorCollege() {
  const { slug } = useParams<{ slug: string }>();
  const inst = MBA_INSTITUTES.find((i) => i.slug === slug);
  if (!inst || !isPublished(iimCallPredictorPath(inst.slug))) return <Navigate to={MBA_PATHS.callPredictor} replace />;
  // Keyed by IIM, so moving to another IIM's page starts from a fresh form and result.
  return <CollegePredictor key={inst.slug} inst={inst} />;
}
