import { Link } from "react-router-dom";
import AppPromoCard from "@/components/shared/AppPromoCard";
import { ArrowRight, ExternalLink } from "lucide-react";
import { usePartner } from "@/lib/partnerLinks";
import {
  ApprovalCards,
  KeyStats,
  PartnerApplyButton,
  PartnerHero,
  PhotoGallery,
  ProgrammeCards,
  StickyApplyBar,
  type KeyStat,
  type ProgrammeCardData,
} from "@/components/mba-public/PartnerCollegeUi";
import PageSEO from "@/components/SEO/PageSEO";
import { LeadHooks } from "@/components/mba-public/LeadHooks";
import { CollegeCommunity } from "@/components/mba-public/community/MbaCommunitySections";
import { CollegeTabNav, CutoffMinimums, OnThisPage, ProgramFacts, SelectionSteps, WhyChooseSection } from "@/components/mba-public/CollegeSections";
import {
  Cite,
  Container,
  FaqList,
  Hero,
  LinkChips,
  MbaConversion,
  PageShell,
  Section,
  SourcesList,
  TableWrap,
  Td,
} from "@/components/mba-public/MbaPublicUi";
import { type OfficialSource, type ProgramDetail } from "@/api/mba";
import type { MbaCollege } from "@/data/mbaSnapshotTypes";
import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";
import {
  ALL_COLLEGES,
  ELIGIBILITY_TOOL_PATH,
  formatDay,
  lastCheckedIso,
  MBA_COUNSELLING_PATH,
  NIRF,
  breadcrumbJsonLd,
  describeMinimum,
  educationalOrganizationJsonLd,
  faqJsonLd,
  flagship,
  formatDuration,
  formatInr,
  formatLakh,
  institutePath,
  isPublished,
  mbaCrumbs,
  nirfFor,
  programmesJsonLd,
  webPageJsonLd,
  programsWithCutoffs,
  thresholdRows,
  isCombinedIntake,
  seatSummary,
} from "@/lib/mbaPublic";
import {
  APPROVAL_LABEL,
  bandFor,
  buildFaqs,
  cap,
  dayOrMonth,
  deadlinePassed,
  isLastCycleDeadline,
  degreeKinds,
  lastCycleNote,
  examShort,
  listJoin,
  noMinimumSentence,
  officialBrochure,
  profileTitle,
  programmeLabel,
} from "@/lib/mbaCollegeText";
import {
  MBA_PATHS,
  MBA_SPECIALISATIONS,
  cityPath,
  citySlugFor,
  collegeTabPath,
  collegesOffering,
  examPath,
  percentilePath,
  specialisationPath,
} from "@/lib/mbaRoutes.mjs";
import { whyChooseSection } from "@/lib/mbaWhyChoose";
import { NIRF_RANKING_PATH, PAST_YEARS_PATH, archiveFor, pastYearsAnchor } from "@/lib/mbaArchive";

/** The partner page's key numbers: only figures the page already shows, each from its official source. */
function keyStats(inst: MbaCollege, main: ProgramDetail | undefined): KeyStat[] {
  const stats: KeyStat[] = [];
  if (main?.feeTotal) {
    stats.push({ icon: "fee", label: "Total fee", value: formatLakh(main.feeTotal), hint: inst.programs.length > 1 ? main.name : "Whole programme" });
  }
  const seats = seatSummary(inst);
  if (seats) {
    const hint = !seats.perProgramme
      ? "All 2-year PG programmes (NIRF)"
      : seats.programmes.length > 1
        ? `Across ${seats.programmes.length} programmes`
        : seats.programmes[0].name;
    stats.push({ icon: "seats", label: "Seats", value: String(seats.seats), hint });
  }
  if (main?.medianSalary) {
    stats.push({
      icon: "salary",
      label: "Median salary",
      value: `${formatLakh(main.medianSalary)} a year`,
      hint: main.medianSalaryYear ? `${main.medianSalaryYear} graduating class` : null,
    });
  }
  if (inst.acceptedExams.length) {
    const shown = inst.acceptedExams.slice(0, 3).map(examShort).join(", ");
    stats.push({
      icon: "exams",
      label: "Exams accepted",
      value: inst.acceptedExams.length > 3 ? `${shown} +${inst.acceptedExams.length - 3}` : shown,
      hint: null,
    });
  }
  const deadline = inst.keyDates?.applicationDeadline;
  if (deadline) {
    stats.push({ icon: "deadline", label: isLastCycleDeadline(deadline) ? "Last cycle closed" : deadlinePassed(deadline) ? "Closed on" : "Apply by", value: dayOrMonth(deadline), hint: inst.keyDates?.tentative ? "Tentative" : "Per the admission page" });
  }
  return stats;
}

function programmeCards(inst: MbaCollege): ProgrammeCardData[] {
  return inst.programs.map((p) => {
    const sources = [p.feeSource, p.intakeSource, p.salarySource].filter((x): x is OfficialSource => !!x);
    return {
      code: p.code,
      name: p.name,
      duration: formatDuration(p.durationYears),
      fee: p.feeTotal !== null ? formatInr(p.feeTotal) : null,
      feeNote: p.feeNote,
      seats: p.intake !== null && p.intakeSource && !isCombinedIntake(p) ? p.intake : null,
      salary: p.medianSalary !== null ? `${formatInr(p.medianSalary)} a year${p.medianSalaryYear ? ` (${p.medianSalaryYear})` : ""}` : null,
      salaryNote: p.salaryNote,
      sources: sources.filter((x, i) => sources.findIndex((o) => o.url === x.url && o.title === x.title) === i),
    };
  });
}

function Page({ inst }: { inst: MbaCollege }) {
  const path = institutePath(inst.slug);
  const isIim = inst.group === "IIM";
  const partner = usePartner(inst.slug);
  const crumbs = mbaCrumbs({ name: "MBA colleges", to: MBA_PATHS.colleges }, { name: inst.shortName });
  const codes = programsWithCutoffs(inst);
  const main = flagship(inst);
  const general = codes.length ? thresholdRows(inst, "General", false)[0] : undefined;
  const generalText = general && general.records.length ? describeMinimum(general.records) : null;
  // A latest policy with no CAT percentile minimum (IIM Bangalore 2027-29) says so instead of quoting a figure.
  const noMinimum = noMinimumSentence(inst);
  const generalOverall = general ? Math.min(...general.records.map((r) => r.overall ?? Infinity)) : null;
  const band = bandFor(Number.isFinite(generalOverall ?? NaN) ? generalOverall : null);
  const nirf = nirfFor(inst);
  const why = whyChooseSection(inst);
  const faqs = buildFaqs(inst, partner !== null);
  const batch = general?.policyBatch ?? inst.cutoffs[0]?.policyBatch;
  // Says up front whether the figure is last cycle's, so the first sentence never passes it off as CAT 2026's.
  const cycleNote = general ? lastCycleNote(inst, general.policyBatch) : null;
  const citySlug = citySlugFor(inst.city);
  const cityLive = citySlug && isPublished(cityPath(citySlug)) ? citySlug : null;
  const acceptsCat = inst.acceptedExams.includes("cat");
  // The lead's cycle note rests on the IIM's admissions-policy page, so that page is a source here too.
  const policySource = cycleNote ? (MBA_SNAPSHOT.composite ?? []).find((c) => c.slug === inst.slug)?.source : undefined;
  const pageSources = policySource && !inst.sources.some((s) => s.url === policySource.url && s.title === policySource.title)
    ? [...inst.sources, policySource]
    : inst.sources;
  const checkedIso = lastCheckedIso(pageSources);
  const checked = formatDay(checkedIso);
  const specs = MBA_SPECIALISATIONS.filter(
    (s) => isPublished(specialisationPath(s.slug)) && collegesOffering(MBA_SNAPSHOT, s.slug).some((c) => c.slug === inst.slug),
  );
  const siblings = ALL_COLLEGES.filter((c) => c.slug !== inst.slug && (isIim ? c.group === "IIM" : citySlugFor(c.city) === citySlug || c.group === "Other"));

  const answer = (
    <p>
      {noMinimum ? (
        <>{noMinimum} </>
      ) : generalText ? (
        <>
          {inst.shortName}&rsquo;s {batch} admission policy sets a minimum CAT percentile of {generalText} for General,
          non-PwD candidates. {cycleNote ? `${cycleNote} ` : ""}
        </>
      ) : inst.acceptedExams.length ? (
        <>{inst.shortName} admits students to its {programmeLabel(inst, main)} through {listJoin(inst.acceptedExams.map(examShort), "or")}. </>
      ) : null}
      {nirf && NIRF ? `It is ranked ${nirf.rank} in the NIRF ${NIRF.year} Management ranking. ` : ""}
      {main?.feeTotal ? `Its ${programmeLabel(inst, main)} fee is ${formatInr(main.feeTotal)} for the whole programme. ` : ""}
      {main?.medianSalary
        ? `The reported median salary${main.medianSalaryYear ? ` for the ${main.medianSalaryYear} graduating class` : ""} was ${formatInr(main.medianSalary)} a year. `
        : ""}
      Every figure below links to the institute&rsquo;s own document.
    </p>
  );

  const place = inst.city && !inst.shortName.includes(inst.city) ? `, ${inst.city}` : "";
  const examList = inst.acceptedExams.slice(0, 4).map(examShort).join(", ");
  const core = [
    noMinimum
      ? `${inst.shortName} CAT cut-off: its ${batch} admission policy sets no minimum percentile.`
      : generalText
      ? `${inst.shortName} CAT cut-off (${batch}, General minimum): ${generalText}.`
      : `${inst.shortName}${place}: ${degreeKinds(inst)} admission${examList ? ` via ${examList}` : ", fees and placements"}.`,
    main?.feeTotal ? `Fee ${formatInr(main.feeTotal)}.` : "",
    main?.medianSalary ? `Median salary ${formatInr(main.medianSalary)}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  const description =
    [" Selection steps, exams and dates, each linked to its official source.", " Every figure from official sources.", ""]
      .map((tail) => core + tail)
      .find((d) => d.length <= 155) ?? core;

  const examLinks = inst.acceptedExams
    .filter((id) => isPublished(examPath(id)))
    .map((id) => ({ to: examPath(id), label: `${examShort(id)} exam guide` }));

  const title = `${inst.shortName}: Admission 2027, ${acceptsCat ? "CAT Cut-off, " : ""}Fees and Placements`;
  const tocItems = [
    { id: "overview", label: "At a glance", show: true },
    { id: "why-choose", label: `Why choose ${inst.shortName}`, show: why.length > 0 },
    { id: "minimums", label: "CAT percentile required", show: codes.length > 0 },
    { id: "selection", label: "Selection process", show: inst.selectionProcess.length > 0 },
    { id: "programmes", label: "Fees and salaries", show: true },
    { id: "related", label: "Exams and specialisations", show: examLinks.length > 0 || specs.length > 0 },
    { id: "faq", label: "FAQs", show: faqs.length > 0 },
  ].filter((t) => t.show);
  const approvals = inst.facts.filter((f) => APPROVAL_LABEL.test(f.label));
  const gallery = partner?.gallery ?? [];
  const secondaryActions = (
    <>
      {isIim && (
        <Link
          to={ELIGIBILITY_TOOL_PATH}
          className="inline-flex items-center gap-2 rounded-xl bg-[#2F43F2] px-5 py-3 text-[14px] font-semibold text-white hover:bg-[#2335d0]"
        >
          Check your percentile against {inst.shortName}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
      <Link
        to={MBA_COUNSELLING_PATH}
        className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-[14px] font-semibold text-slate-800 hover:border-[#2F43F2] hover:text-[#2F43F2]"
      >
        Talk to an MBA counsellor
      </Link>
      {inst.website && (
        <a
          href={inst.website}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-2 py-3 text-[13.5px] font-medium text-slate-600 hover:text-[#2F43F2]"
        >
          Official website <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
      )}
      <LeadHooks
        name={inst.shortName}
        kind="college"
        slug={inst.slug}
        exam={acceptsCat ? "CAT" : undefined}
        brochure={officialBrochure(inst.sources)}
      />
    </>
  );

  return (
    <>
      <PageSEO
        title={profileTitle(inst.shortName, acceptsCat, { fee: main?.feeTotal, catMin: generalOverall, isIim: inst.group === "IIM" })}
        description={description}
        canonical={path}
        jsonLd={[
          webPageJsonLd({ name: `${inst.name}: MBA fees, cut-offs and placements`, path, dateModified: checkedIso }),
          educationalOrganizationJsonLd(inst),
          ...programmesJsonLd(inst),
          breadcrumbJsonLd(crumbs, path),
          ...(faqs.length ? [faqJsonLd(faqs)] : []),
        ]}
      />
      <PageShell>
        <CollegeTabNav inst={inst} active="overview" />
        {partner ? (
          <PartnerHero
            crumbs={crumbs}
            slug={inst.slug}
            shortName={inst.shortName}
            fullName={inst.name}
            location={[inst.city, inst.state].filter(Boolean).join(", ")}
            title={title}
            answer={answer}
            updated={checked}
            coverUrl={partner.coverUrl ?? null}
            logoUrl={partner.logoUrl ?? null}
            applyLinks={partner.applyLinks}
            website={inst.website}
            deadline={inst.keyDates?.applicationDeadline ?? null}
            leadFormId={`mba-top-partner-${inst.slug}`}
            actions={secondaryActions}
          />
        ) : (
          <Hero
            crumbs={crumbs}
            eyebrow={[inst.city, inst.state].filter(Boolean).join(", ") || inst.name}
            title={title}
            answer={answer}
            updated={checked}
          >
            <div className="mt-6 flex flex-wrap gap-3">{secondaryActions}</div>
          </Hero>
        )}

        <Container className={`mt-8 space-y-12 ${partner ? "pb-24 lg:pb-0" : ""}`}>
          <OnThisPage items={tocItems} />
          {partner && <KeyStats stats={keyStats(inst, main)} label={`${inst.shortName} key numbers`} />}
          {partner && partner.applyLinks.length > 1 && (
            <Section
              id="apply"
              title={`How do you apply to ${inst.shortName}?`}
              lead={
                <p>
                  Each programme has its own application form on {inst.shortName}&rsquo;s website. Pick the programme you want;
                  the link opens the official form. Check each programme&rsquo;s eligibility and fee below before you apply.
                </p>
              }
            >
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {partner.applyLinks.map((l) => (
                  <li key={l.url} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                    <span className="font-[Poppins] text-[14px] font-semibold text-slate-900">{l.label}</span>
                    <PartnerApplyButton college={inst.slug} collegeName={inst.name} link={l} label="Apply" deadline={inst.keyDates?.applicationDeadline ?? null} />
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {partner && gallery.length > 0 && (
            <Section id="photos" title={`What does ${inst.shortName} look like?`}>
              <PhotoGallery photos={gallery} collegeName={inst.shortName} />
              <p className="mt-2 text-[12px] text-slate-500">Photos provided by {inst.shortName}.</p>
            </Section>
          )}
          {partner && approvals.length > 0 && (
            <Section id="approvals" title={`What approvals and accreditation does ${inst.shortName} have?`}>
              <ApprovalCards items={approvals.map((f) => ({ label: f.label, value: f.value, note: f.note, source: f.source }))} />
            </Section>
          )}
          <Section
            id="overview"
            title={`What should you know about ${inst.shortName} at a glance?`}
          >
            <TableWrap caption={`${inst.shortName} at a glance`} fit>
              <tbody>
                <tr>
                  <Td className="w-[36%] font-medium text-slate-600 sm:w-[190px]">Full name</Td>
                  <Td>{inst.name}</Td>
                </tr>
                {inst.city && (
                  <tr>
                    <Td className="font-medium text-slate-600">Location</Td>
                    <Td>
                      {[inst.city, inst.state].filter(Boolean).join(", ")}
                      {cityLive && (
                        <Link to={cityPath(cityLive)} className="ml-2 text-[13px] font-medium text-[#2F43F2] hover:underline">
                          More MBA colleges in {inst.city}
                        </Link>
                      )}
                    </Td>
                  </tr>
                )}
                {inst.ownership && (
                  <tr>
                    <Td className="font-medium text-slate-600">Type</Td>
                    <Td>{cap(inst.ownership)}</Td>
                  </tr>
                )}
                {inst.acceptedExams.length > 0 && (
                  <tr>
                    <Td className="font-medium text-slate-600">Exams accepted</Td>
                    <Td>{inst.acceptedExams.map(examShort).join(", ")}</Td>
                  </tr>
                )}
                {inst.specialisations.length > 0 && (
                  <tr>
                    <Td className="font-medium text-slate-600">Specialisations listed</Td>
                    <Td>{inst.specialisations.join(", ")}</Td>
                  </tr>
                )}
                {nirf && NIRF && (
                  <tr>
                    <Td className="font-medium text-slate-600">NIRF {NIRF.year} (Management)</Td>
                    <Td>
                      Rank {nirf.rank}
                      {nirf.score !== null ? `, score ${nirf.score}` : ""}
                      <span className="mt-1 block">
                        <Cite source={NIRF.source} />
                      </span>
                      {isPublished(NIRF_RANKING_PATH) && (
                        <Link to={NIRF_RANKING_PATH} className="mt-1 block text-[12.5px] font-medium text-[#2F43F2] hover:underline">
                          NIRF {NIRF.year} management top 100, with last year&rsquo;s ranks
                        </Link>
                      )}
                    </Td>
                  </tr>
                )}
                {/* On partner pages approvals have their own cards above. */}
                {inst.facts
                  .filter((f) => !partner || !APPROVAL_LABEL.test(f.label))
                  .map((f) => (
                    <tr key={f.label}>
                      <Td className="font-medium text-slate-600">{f.label}</Td>
                      <Td>
                        <span className="font-semibold text-[#0E1629]">{f.value}</span>
                        {f.note && <span className="mt-1 block text-[12.5px] leading-5 text-slate-500">{f.note}</span>}
                        <span className="mt-1 block">
                          <Cite source={f.source} />
                        </span>
                      </Td>
                    </tr>
                  ))}
              </tbody>
            </TableWrap>
          </Section>

          <WhyChooseSection shortName={inst.shortName} bullets={why} />

          {codes.length > 0 && (
            <Section
              id="minimums"
              title={`What CAT percentile does ${inst.shortName} require, by category?`}
              lead={
                <p>
                  Minimum percentiles from the {batch} policy for the first, CAT-based shortlisting stage. Each cell is the
                  overall minimum in bold, then VARC / DILR / QA (&ldquo;—&rdquo; = none set).
                  {band && (
                    <>
                      {" "}
                      See every college whose minimum is within reach at{" "}
                      <Link to={percentilePath(band)} className="font-medium text-[#2F43F2] underline">
                        {band} percentile
                      </Link>
                      .
                    </>
                  )}
                </p>
              }
            >
              <CutoffMinimums inst={inst} />
              {isIim && archiveFor(inst.slug)?.batches.some((b) => b.status === "found") && isPublished(collegeTabPath(inst.slug, "cutoff")) && (
                <p className="mt-3 text-[13.5px] text-slate-600">
                  Past years:{" "}
                  <Link to={pastYearsAnchor(inst.slug)} className="font-medium text-[#2F43F2] underline">
                    {inst.shortName} cut-offs for every batch from {archiveFor(inst.slug)!.batches[0].batch} to{" "}
                    {archiveFor(inst.slug)!.batches[archiveFor(inst.slug)!.batches.length - 1].batch}
                  </Link>
                  {isPublished(PAST_YEARS_PATH) && (
                    <>
                      {" "}
                      ·{" "}
                      <Link to={PAST_YEARS_PATH} className="font-medium text-[#2F43F2] underline">
                        every IIM&rsquo;s past cut-offs
                      </Link>
                    </>
                  )}
                </p>
              )}
            </Section>
          )}

          {inst.selectionProcess.length > 0 && (
            <Section id="selection" title={`How does ${inst.shortName} select students?`}>
              <SelectionSteps inst={inst} timeline={!!partner} />
            </Section>
          )}

          <Section id="programmes" title={`What does ${inst.shortName} cost, and what do graduates earn?`}>
            {partner ? (
              <ProgrammeCards programmes={programmeCards(inst)} />
            ) : (
              <div className="space-y-6">
                {inst.programs.map((p) => (
                  <ProgramFacts key={p.code} program={p} />
                ))}
              </div>
            )}
            <p className="mt-3 text-[12.5px] text-slate-500">
              Compare fees and salaries across colleges on the{" "}
              {isPublished(MBA_PATHS.fees) ? (
                <Link to={MBA_PATHS.fees} className="font-medium text-[#2F43F2] underline">
                  MBA fees
                </Link>
              ) : (
                "MBA fees"
              )}{" "}
              and{" "}
              {isPublished(MBA_PATHS.placements) ? (
                <Link to={MBA_PATHS.placements} className="font-medium text-[#2F43F2] underline">
                  MBA placements
                </Link>
              ) : (
                "MBA placements"
              )}{" "}
              pages.
            </p>
          </Section>

          {(examLinks.length > 0 || specs.length > 0) && (
            <Section id="related" title={`Which exams and specialisations lead to ${inst.shortName}?`}>
              <LinkChips
                label="Exams and specialisations"
                items={[
                  ...examLinks,
                  ...specs.map((s) => ({ to: specialisationPath(s.slug), label: `MBA in ${s.name}` })),
                ]}
              />
            </Section>
          )}

          {faqs.length > 0 && (
            <Section id="faq" title="Frequently asked questions">
              <FaqList faqs={faqs} />
            </Section>
          )}

          <CollegeCommunity slug={inst.slug} shortName={inst.shortName} programmes={inst.programs.map((p) => p.name)} />

          <SourcesList
            sources={[...pageSources, ...(nirf && NIRF ? [NIRF.source] : [])]}
            intro={
              partner ? (
                <>
                  Official documents used on this page, last checked on {checked}. {inst.shortName} is a ProCounsel partner
                  institute; the facts above still come only from these documents.
                </>
              ) : (
                <>Official documents used on this page, last checked on {checked}. ProCounsel is not affiliated with {inst.shortName}.</>
              )
            }
          />

          {siblings.length > 0 && (
            <Section id="other-colleges" title={isIim ? "Other IIMs" : "Other MBA colleges with verified data"}>
              <LinkChips label="Other colleges" items={siblings.map((o) => ({ to: institutePath(o.slug), label: o.shortName }))} />
              <p className="mt-3 text-[13.5px]">
                <Link to={MBA_PATHS.colleges} className="font-medium text-[#2F43F2] hover:underline">
                  All MBA colleges and the NIRF ranking
                </Link>
              </p>
            </Section>
          )}

          <AppPromoCard page={path} />

          <MbaConversion
            intent={`${inst.shortName} admission enquiry`}
            formId="mba_college_profile"
            heading={`Planning to apply to ${inst.shortName}?`}
            subheading="A ProCounsel MBA counsellor can review your score, academics and work experience with you and help you build a realistic shortlist. Free call, no login needed. We do not promise admission — the institute decides."
          />
        </Container>
        {partner && <StickyApplyBar slug={inst.slug} shortName={inst.shortName} collegeName={inst.name} applyLinks={partner.applyLinks} website={inst.website} deadline={inst.keyDates?.applicationDeadline ?? null} />}
      </PageShell>
    </>
  );
}

export default function CollegeProfile({ inst }: { inst: MbaCollege }) {
  return <Page inst={inst} />;
}

