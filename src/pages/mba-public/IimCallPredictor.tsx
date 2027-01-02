import { useId, useRef, useState, type FormEvent } from "react";
import { ResultAlertCard } from "@/components/mba-public/ResultAlertCard";
import { Link } from "react-router-dom";
import PageSEO from "@/components/SEO/PageSEO";
import PredictorApplyCard from "@/components/predictors/PredictorApplyCard";
import QuickLeadForm from "@/components/leads/QuickLeadForm";
import LoginGate from "@/components/leads/LoginGate";
import AfterResultPackCard from "@/components/mba-public/AfterResultPackCard";
import WhatsAppShare from "@/components/predictors/WhatsAppShare";
import { ProfileForm, ResultRow } from "@/components/mba-public/IimCallPredictorParts";
import { useProfilePrefill } from "@/lib/iimCallPredictorPrefill";
import { useSignedIn } from "@/lib/loginGate";
import { bucket, trackEvent } from "@/lib/analytics";
import {
  Card,
  Container,
  FaqList,
  Hero,
  HowToSteps,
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
  CAT_2026_KEY_DATES,
  IIM_CUTOFFS_PATH,
  LAST_VERIFIED_ISO,
  LATEST_POLICY_BATCH,
  MBA_INSTITUTES,
  PREVIOUS_POLICY_BATCH,
  NIRF,
  breadcrumbJsonLd,
  catYearForBatch,
  faqJsonLd,
  howToJsonLd,
  isPublished,
  mbaCrumbs,
  type Faq,
  type HowToStep,
} from "@/lib/mbaPublic";
import { RESULT_DECLARED_ON } from "@/lib/catSeason";
import { formatDay as formatResultDay } from "@/lib/engMedColleges";
import { MBA_PATHS, iimCallPredictorPath, shortlistingPath } from "@/lib/mbaRoutes.mjs";
import { absoluteUrl } from "@/lib/siteUrl.mjs";
import {
  COMPOSITE_POLICIES,
  EMPTY_PROFILE_DRAFT,
  STATUS_LABEL,
  compositeFor,
  countByStatus,
  latestPolicyStatusSentence,
  leadSummary,
  noMinimumNames,
  predictCalls,
  shareSummary,
  validateProfile,
  weightLabel,
  type IimPrediction,
  type ProfileDraft,
  type ProfileErrors,
} from "@/lib/iimCallPredictor";

const PATH = MBA_PATHS.callPredictor;
const CRUMBS = mbaCrumbs({ name: "IIM call predictor" });
const COUNT = MBA_INSTITUTES.length;
const RESULT_DATE = CAT_2026_KEY_DATES.find((d) => d.label === "Result");
/** The IIMs with a call predictor page of their own (every IIM with official minimums or a formula on record). */
const PER_IIM = MBA_INSTITUTES.filter((inst) => isPublished(iimCallPredictorPath(inst.slug)));

const STEPS: HowToStep[] = [
  {
    name: "Enter your CAT percentiles",
    text: "Your overall percentile, and VARC, DILR and QA if you have them. No result yet? Estimate it first with the CAT percentile predictor.",
  },
  {
    name: "Add category, gender and academics",
    text: "Category, PwD, gender, Class 10 %, Class 12 %, graduation % and discipline, and months of full-time work experience.",
  },
  {
    name: "See every IIM side by side",
    text: `For each of the ${COUNT} IIMs, in NIRF rank order: whether you clear its official minimum percentiles (or which section falls short), and your composite score under its own formula where it can be computed.`,
  },
  {
    name: "Read the formula behind it",
    text: "Each IIM links to its shortlisting criteria page: the weights, point tables, category-wise minimums and the official policy.",
  },
];

const FAQS: Faq[] = [
  {
    q: "How does the IIM call predictor work?",
    a: `It reads each IIM's own admission policy. First it checks your percentiles against the minimums that IIM publishes for your category, PwD status and gender. Then it applies the IIM's shortlisting formula (weights for CAT, Class 10, Class 12, graduation, work experience and diversity) to your profile wherever the formula can be worked out from your own figures. Everything is calculated in your browser.`,
  },
  {
    q: "Is this a prediction of my IIM interview call?",
    a: "It is an estimate, not a call. IIMs publish their minimum percentiles and their formulas, but not the composite score at which interview calls stopped, and that depends on everyone who applied. So the tool tells you where you clear the official minimums, by how many percentile points, and what your composite is under each formula. It never says you will or will not get a call.",
  },
  {
    q: `Which IIMs have published their ${LATEST_POLICY_BATCH} shortlisting policy?`,
    a: latestPolicyStatusSentence(),
  },
  {
    q: "Why can't it calculate my composite for some IIMs?",
    a: "Some IIMs score CAT by your scaled score divided by the top or maximum score, or normalise Class 10 and 12 marks within your board, or standardise against the mean of all applicants. None of those figures are published, so a student cannot compute those parts. The tool shows the parts you can pin down and says which ones it cannot.",
  },
  {
    q: "What does the estimated composite assume?",
    a: "Where an IIM divides part of the score by a figure from the applicant pool (IIM Ahmedabad divides the application rating by the average of the top 50), the estimate divides by the maximum possible points instead. That keeps the number reproducible but makes it an upper bound, so treat it as a comparison between your options, not as the IIM's own figure.",
  },
  {
    q: "Do I need my sectional percentiles?",
    a: "They help. Most IIMs set sectional minimums as well as an overall one, and IIM Sambalpur uses sectional percentiles in its composite. Without them those IIMs show as 'Can't tell' rather than a guess.",
  },
  {
    q: "When will IIM interview calls come?",
    a: RESULT_DECLARED_ON
      ? `The CAT 2026 result was declared on ${formatResultDay(RESULT_DECLARED_ON)}. Each IIM now publishes its own shortlist; the dates are in its admission policy.`
      : `After the CAT 2026 result, which the CAT bulletin says is ${RESULT_DATE?.value ?? "expected in early January 2027"}. Each IIM then publishes its own shortlist; the dates are in its admission policy.`,
  },
  {
    q: "Do I need to log in, and do you store my marks?",
    a: "The result needs a free login with your mobile number (a one-time code), so an MBA counsellor can follow up if you want help. Your marks are not sent anywhere to calculate the result; a one-line summary is attached to your enquiry so the counsellor knows your profile.",
  },
];

export default function IimCallPredictor() {
  const uid = useId();
  const signedIn = useSignedIn();
  const [draft, setDraft] = useState<ProfileDraft>(EMPTY_PROFILE_DRAFT);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [rows, setRows] = useState<IimPrediction[] | null>(null);
  const [summary, setSummary] = useState("");
  const resultRef = useRef<HTMLDivElement>(null);

  useProfilePrefill(setDraft);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const { profile, errors: found } = validateProfile(draft);
    setErrors(found);
    if (!profile) {
      setRows(null);
      return;
    }
    const result = predictCalls(profile);
    setRows(result);
    setSummary(leadSummary(profile, result));
    trackEvent("mba_college_predictor_used", {
      tool: "iim_call_predictor",
      percentile_bucket: bucket(profile.overall),
      results: countByStatus(result).meets,
    });
    requestAnimationFrame(() => resultRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }));
  };

  const counts = rows ? countByStatus(rows) : null;
  const sources = COMPOSITE_POLICIES.flatMap((c) => [c.source, ...c.extraSources]);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "IIM Call Predictor and Composite Score Calculator",
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web",
      url: absoluteUrl(PATH),
      description: `Checks a CAT profile against the official minimums of ${COUNT} IIMs and estimates the shortlisting composite under each IIM's own published formula.`,
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      ...(LAST_VERIFIED_ISO ? { dateModified: LAST_VERIFIED_ISO } : {}),
    },
    faqJsonLd(FAQS),
    howToJsonLd("How to use the IIM call predictor", PATH, STEPS),
    breadcrumbJsonLd(CRUMBS, PATH),
  ];

  return (
    <>
      <PageSEO
        title="IIM Call Predictor 2027: Composite Calculator"
        description={`Free IIM call predictor for CAT 2026: check ${COUNT} IIMs' official minimums and estimate your shortlisting composite from each IIM's own formula.`}
        canonical={PATH}
        jsonLd={jsonLd}
      />
      <PageShell>
        <Hero
          lead={false}
          aside={<PredictorApplyCard exam="mba" page="iim_call_predictor" />}
          asideOnPhones={false}
          crumbs={CRUMBS}
          eyebrow="Free tool · estimate"
          title="IIM Call Predictor: Your Composite Score at Every IIM"
          answer={
            <p>
              For each of the {COUNT} IIMs, this shows whether your CAT percentiles clear its official minimum percentiles
              {/* Phones: straight to the tool. The note under this line and "How is the estimate worked out?" say the rest. */}
              <span className="hidden md:inline"> (and if not, on which section)</span>, and your composite score under the
              shortlisting formula in its own admission policy. Enter your percentiles, category, academics and work experience.
              <span className="hidden md:inline">
                {" "}
                It is an estimate: IIMs do not publish the composite at which calls stop.
              </span>
            </p>
          }
        >
          <p className="mt-3 max-w-3xl text-[11.5px] leading-5 text-slate-500">
            An estimate from official policies, not an IIM call. Every formula is linked to its source.
          </p>
        </Hero>

        <Container className="mt-6 space-y-12">
          <Card>
            <h2 className="font-[Poppins] text-[18px] font-semibold">Your CAT and academic profile</h2>
            <ProfileForm uid={uid} draft={draft} setDraft={setDraft} errors={errors} onSubmit={submit} submitLabel="Predict my IIM calls" />
          </Card>

          {rows && counts && (
            <div ref={resultRef} className="scroll-mt-24 space-y-6">
              <LoginGate
                tool="iim_call_predictor"
                search={{ exam: "CAT", tool: "IIM Call Predictor", summary }}
                title="Your IIM call estimate is ready"
                message="Log in free with your mobile number to see your composite at every IIM and which minimums you clear. It takes 20 seconds and your result opens right here."
                button="Log in to see my IIM calls"
              >
                <Section id="result" title="Your estimate, IIM by IIM">
                  <ul className="grid gap-3 sm:grid-cols-3">
                    <li className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                      <p className="font-[Poppins] text-[26px] font-semibold text-emerald-800">{counts.meets}</p>
                      <p className="text-[13px] text-emerald-900">IIMs whose official minimums you clear</p>
                    </li>
                    <li className="rounded-2xl border border-slate-200 bg-white p-4">
                      <p className="font-[Poppins] text-[26px] font-semibold text-slate-800">{counts.unknown}</p>
                      <p className="text-[13px] text-slate-600">Can&rsquo;t tell (a sectional or category minimum is missing)</p>
                    </li>
                    <li className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
                      <p className="font-[Poppins] text-[26px] font-semibold text-rose-800">{counts.below}</p>
                      <p className="text-[13px] text-rose-900">IIMs where you are below a minimum</p>
                    </li>
                  </ul>
                  <p className="mt-3 max-w-3xl text-[12.5px] leading-6 text-slate-500">
                    IIMs are listed in NIRF {NIRF?.year} Management rank order, not by your chances. Clearing a minimum makes you eligible to be ranked;
                    actual calls usually go to candidates well above it. All figures are estimates.
                    {noMinimumNames(rows) && (
                      <>
                        {" "}
                        {noMinimumNames(rows)} sets no CAT percentile minimum in its latest policy, so it is counted as cleared;
                        its other conditions are in its row.
                      </>
                    )}
                  </p>
                  <WhatsAppShare summary={shareSummary(rows)} path={PATH} predictor="iim_call_predictor" className="my-4" />
                  <ol className="grid gap-3 lg:grid-cols-2">
                    {rows.map((r) => (
                      <ResultRow key={r.inst.slug} row={r} />
                    ))}
                  </ol>
                </Section>
              </LoginGate>
              {signedIn && (
                <QuickLeadForm
                  intent={`IIM call predictor: ${summary}`}
                  course="MBA"
                  exam="CAT"
                  formId="iim_call_predictor_result"
                  heading="Want a counsellor to go through your IIM list?"
                  subheading="An MBA counsellor can review your composite, academics and work experience with you and plan applications and WAT-PI prep. Free call."
                />
              )}
            </div>
          )}

          {/* Phones: the partner card comes right after the form and its result, not above the tool. */}
          <div className="mt-8 lg:hidden">
            <PredictorApplyCard exam="mba" page="iim_call_predictor" />
          </div>

          <HowToSteps title="How do you use the IIM call predictor?" steps={STEPS} />

          <Section id="method" title="How is the estimate worked out?">
            <Card>
              <ol className="list-decimal space-y-3 pl-5 text-[14px] leading-7 text-slate-700">
                <li>
                  <strong>Official minimums.</strong> Your overall and sectional percentiles are compared with the minimums each
                  IIM publishes for your category, PwD status and gender (the same figures as the{" "}
                  <Link to={MBA_PATHS.predictor} className="text-[#2F43F2] underline">
                    CAT college predictor
                  </Link>
                  ). A figure equal to the minimum meets it.
                </li>
                <li>
                  <strong>Your composite, under each IIM&rsquo;s formula.</strong> The weights and point tables come from each
                  IIM&rsquo;s admission policy. Where the IIM divides a part by a figure from the applicant pool, we divide by the
                  maximum possible points instead, so the score is an upper bound. Parts that need data no student has (scaled
                  scores divided by a top score, board-wise normalisation) are shown as not computable, never guessed.
                </li>
                <li>
                  <strong>A transparent band, not a probability.</strong> IIMs do not publish the composite at which calls
                  stopped. So each IIM is labelled only as clearing its official minimums, below them (naming the section), or
                  can&rsquo;t tell (naming what is missing). IIMs are listed in NIRF Management rank order, not by how far you
                  clear a minimum: a lower minimum is not a better chance of a call.
                </li>
              </ol>
            </Card>
          </Section>

          <Section
            id="weights"
            title="What does each IIM weigh at the shortlisting stage?"
            lead={
              <p>
                The parts of each IIM&rsquo;s interview-shortlisting score, from its own policy. The{" "}
                <Link to={MBA_PATHS.shortlistingCriteria} className="font-medium text-[#2F43F2] underline">
                  IIM shortlisting criteria guide
                </Link>{" "}
                compares them in detail.
              </p>
            }
          >
            <TableWrap caption="IIM shortlisting score weights">
              <thead>
                <tr>
                  <Th>IIM</Th>
                  <Th>Shortlisting score</Th>
                  <Th>Policy used</Th>
                </tr>
              </thead>
              <tbody>
                {MBA_INSTITUTES.map((inst) => {
                  const c = compositeFor(inst.slug);
                  const page = shortlistingPath(inst.slug);
                  return (
                    <tr key={inst.slug}>
                      <Td className="font-semibold">
                        {isPublished(page) ? (
                          <Link to={page} className="hover:text-[#2F43F2]">
                            {inst.shortName}
                          </Link>
                        ) : (
                          inst.shortName
                        )}
                      </Td>
                      <Td className="text-[13px]">
                        {c && c.parts.length > 0
                          ? c.parts.map((p) => `${p.label} ${weightLabel(c, p)}`).join(" + ")
                          : "No shortlisting weights published"}
                      </Td>
                      <Td className="text-[13px] text-slate-600">{c ? STATUS_LABEL[c.status] : "Not checked"}</Td>
                    </tr>
                  );
                })}
              </tbody>
            </TableWrap>
            <p className="mt-3 max-w-3xl text-[14px] leading-7 text-slate-700">
              The category-wise minimums are in the{" "}
              <Link to={IIM_CUTOFFS_PATH} className="font-medium text-[#2F43F2] underline">
                IIM cut-offs table
              </Link>
              .
              {isPublished(MBA_PATHS.admissionChanges) && (
                <>
                  {" "}
                  Which IIMs have published their {LATEST_POLICY_BATCH} policy, and what changed from {PREVIOUS_POLICY_BATCH}, is in{" "}
                  <Link to={MBA_PATHS.admissionChanges} className="font-medium text-[#2F43F2] underline">
                    what changed for CAT {catYearForBatch(LATEST_POLICY_BATCH)} admissions
                  </Link>
                  .
                </>
              )}
            </p>
          </Section>

          {PER_IIM.length > 0 && (
            <Section
              id="each-iim"
              title="Call predictor for one IIM"
              lead={<p>Each page checks your profile against one IIM&rsquo;s own policy: its minimums for your category, its composite formula and the gap to each minimum.</p>}
            >
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {PER_IIM.map((inst) => (
                  <li key={inst.slug}>
                    <Link
                      to={iimCallPredictorPath(inst.slug)}
                      className="block rounded-xl border border-slate-200 bg-white px-4 py-3 text-[14px] font-medium text-slate-800 hover:border-[#2F43F2] hover:text-[#2F43F2]"
                    >
                      {inst.shortName} call predictor
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <AfterResultPackCard />

          <ResultAlertCard page={PATH} />

          <Section id="faq" title="Frequently asked questions">
            <FaqList faqs={FAQS} />
          </Section>

          <MbaToolsNav current={PATH} />

          <RelatedMbaPages current={PATH} />

          <MbaConversion
            intent="IIM call predictor enquiry"
            formId="iim_call_predictor_page"
            heading="Not sure which IIMs to apply to?"
          />

          <SourcesList sources={sources} intro={<>Each IIM&rsquo;s admission policy used for the formulas on this page.</>} />
        </Container>
      </PageShell>
    </>
  );
}
