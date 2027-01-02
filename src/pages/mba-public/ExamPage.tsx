import { Link, Navigate, useParams } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import PageSEO from "@/components/SEO/PageSEO";
import CollegeTable from "@/components/mba-public/CollegeTable";
import CapCutoffTable from "@/components/mba-public/CapCutoffTable";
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
  Th,
} from "@/components/mba-public/MbaPublicUi";
import { examOverview } from "@/content/mbaExamsOverview";
import type { ExamInfo } from "@/data/mbaSnapshotTypes";
import FactsTable from "@/components/mba-public/FactsTable";
import {
  ALL_COLLEGES,
  examInfo,
  formatDay,
  lastCheckedIso,
  shownUpdated,
  lastDayIso,
  articleJsonLd,
  breadcrumbJsonLd,
  faqJsonLd,
  isPublished,
  mbaCrumbs,
  type Faq,
} from "@/lib/mbaPublic";
import { CAP_META } from "@/lib/mahCap";
import { EXAM_PREDICTOR_SLUGS, examPredictorPath } from "@/lib/examPredictorRoutes.mjs";
import { MBA_EXAMS, MBA_PATHS, cityPath, examPath, freeMockPath } from "@/lib/mbaRoutes.mjs";
import { SNAP_ANSWER_KEY_PATH } from "@/lib/snapAnswerKeyRoutes.mjs";
import { PRACTICE_READY_EXAMS } from "@/content/mbaPracticeExams";
import PartnerCollegesWidget from "@/components/mba-public/PartnerCollegesWidget";
import { ExamKeyFacts, ExamTabNav, type ExamTab, type KeyFact } from "@/components/mba-public/ExamSections";
import { LeadHooks } from "@/components/mba-public/LeadHooks";
import { officialBrochure } from "@/lib/mbaCollegeText";
import { XAT_ANSWER_KEY_PATH } from "@/lib/xatRoutes.mjs";
import { BUILD_DATE } from "@/lib/clientReady";
import { nextDay } from "@/lib/catSeason";

/** The preparation guide for an exam, where one is written (src/content/mbaPrepGuides.ts). */
const PREP_GUIDE: Record<string, string> = {
  xat: "/mba-resources/xat-preparation",
  snap: "/mba-resources/snap-preparation",
  nmat: "/mba-resources/nmat-preparation",
};

/** The exam's answer-key page during its result season. */
const ANSWER_KEY_PAGE: Record<string, { label: string; to: string }> = {
  xat: { label: "Answer key", to: XAT_ANSWER_KEY_PATH },
};

type ExamDate = ExamInfo["dates"][number];
const EXAM_DAY = /exam|test date|\(CBT\)|delivery window/i;
const NOT_EXAM_DAY = /admit|registration|answer|result|score ?card|application|correction/i;

/**
 * When the exam is, as of the build. The first matching row used to win, so a
 * page could lead with last cycle's exam (CMAT, Jan 2026), a window's opening
 * day (NMAT) or miss the slots entirely (SNAP 01/02/03). Now: the upcoming
 * exam days in date order, or, if none is left, the last one held.
 */
function examSchedule(e: ExamInfo, today: string = BUILD_DATE): { upcoming: ExamDate[]; lastHeld: ExamDate | null } {
  const rows = e.dates.filter((d) => EXAM_DAY.test(d.label) && !NOT_EXAM_DAY.test(d.label));
  const dated = rows.filter((d) => d.iso);
  if (!dated.length) return { upcoming: rows.slice(0, 1), lastHeld: null };
  const sorted = [...dated].sort((a, b) => a.iso!.localeCompare(b.iso!));
  const upcoming = sorted.filter((d) => lastDayIso(d)! >= today);
  const past = sorted.filter((d) => lastDayIso(d)! < today);
  return { upcoming, lastHeld: past.length ? past[past.length - 1] : null };
}

/**
 * The day the page last changed: the latest check of its documents, or the day
 * after the latest date that has passed, when the copy moved on ("was held").
 */
function examUpdated(e: ExamInfo, today: string = BUILD_DATE): string | undefined {
  const checked = lastCheckedIso([...e.sources, ...e.dates.map((d) => d.source)]);
  const passed = e.dates.map(lastDayIso).filter((d): d is string => !!d && d < today).sort().pop();
  const turned = passed ? nextDay(passed) : undefined;
  return turned && (!checked || turned > checked) ? turned : checked;
}

/** Rows that name the previous cycle ("CMAT 2026 ..."), or carry only its years, once the next cycle's are listed. */
function splitCycles(e: ExamInfo): { current: ExamDate[]; previous: ExamDate[] } {
  const first = e.year ? e.dates.findIndex((d) => d.label.includes(`${e.shortName} ${e.year}`)) : -1;
  const before = first > 0 ? e.dates.slice(0, first) : [];
  const isOld = before.some((d) => d.label.includes(`${e.shortName} ${e.year! - 1}`));
  return isOld ? { current: e.dates.slice(first), previous: before } : { current: e.dates, previous: [] };
}

const tent = (d: ExamDate) => `${d.value}${d.tentative ? " (tentative)" : ""}`;

/** "CMAT 2027 examination", without the dash-and-mode tail of a schedule row. */
const dayName = (d: ExamDate) => d.label.replace(/\s*-\s*test date$/i, "").replace(/\bexamination\b/i, "exam");
/** "on 11 Feb 2027", or "from 28 Jan 2027 to 30 Jan 2027". */
const onDay = (d: ExamDate) => `${/ to /.test(d.value) ? "from" : "on"} ${tent(d)}`;

/** A testing-window exam (NMAT) whose next "exam" row is the day the window closes. */
const isWindowClose = (d: ExamDate | null | undefined): boolean => !!d && /window closes/i.test(d.label);
const region = (d: ExamDate) => d.label.match(/\(([^)]+)\)\s*$/)?.[1] ?? null;

/** One sentence on when the exam is: the next exam days, or the last one held. */
function examWhen(e: ExamInfo, today: string = BUILD_DATE): string | null {
  const { upcoming, lastHeld } = examSchedule(e, today);
  if (upcoming.length) {
    const [next, ...rest] = upcoming.slice(0, 3);
    if (isWindowClose(next)) {
      // "Exam date: 20 Dec" would be wrong: 20 Dec is the last day of a weeks-long window.
      const where = region(next) ? ` in ${region(next)}` : "";
      const opened = lastHeld && /window opens/i.test(lastHeld.label) ? `opened on ${lastHeld.value} and ` : "";
      // Booking usually closes weeks before the window does (NMAT: 31 Oct vs 20 Dec), so say so rather than "book now".
      const booking = e.dates
        .filter((d) => d.iso && d.iso < today && /^(registration|scheduling) closes/i.test(d.label))
        .sort((a, b) => b.iso!.localeCompare(a.iso!))[0];
      return `${e.shortName} is taken in a testing window, not on one day: the window${where} ${opened}closes on ${tent(next)}.${
        booking ? ` Registration and slot booking closed on ${booking.value}, so only candidates who have already booked can take it this cycle.` : ""
      }`;
    }
    if (!next.iso) return `${next.label}: ${tent(next)}.`; // year-round exams (GMAT)
    const held = lastHeld && /^SNAP 0\d/.test(lastHeld.label) ? ` ${dayName(lastHeld)} was held on ${lastHeld.value}.` : "";
    const closed = applyBy(e, today)
      ? undefined
      : e.dates
          .filter((d) => d.iso && d.iso < today && /registration.*closes/i.test(d.label))
          .sort((a, b) => b.iso!.localeCompare(a.iso!))[0];
    return `${dayName(next)} ${/ to /.test(next.value) ? "runs" : "is"} ${onDay(next)}${rest.map((d) => `, then ${dayName(d)} ${onDay(d)}`).join("")}.${held}${
      closed ? ` Registration closed on ${closed.value}.` : ""
    }`;
  }
  if (lastHeld) {
    return `The last ${e.shortName} was held on ${lastHeld.value} (check ${e.officialUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")} for the next exam's dates).`;
  }
  return null;
}

/** The next registration or application deadline still ahead, in one sentence; null once all have passed. */
function applyBy(e: ExamInfo, today: string = BUILD_DATE): string | null {
  const next = e.dates
    .filter((d) => d.iso && d.iso >= today && /registration closes|last date to (apply|register)/i.test(d.label))
    .sort((a, b) => a.iso!.localeCompare(b.iso!))
    .slice(0, 2);
  if (!next.length) return null;
  // "20 Dec 2026 (up to 11:50 PM)", "25 Dec 2026 with a late fee of Rs 500", "21 Dec 2026 (CBT)"
  const tail = (d: ExamDate) =>
    /with a late fee of Rs [\d,]+/i.exec(d.label)?.[0] ?? (/\((up to [^)]+)\)/i.exec(d.label)?.[0] || (/\b(PBT|CBT)\b/.test(d.label) ? `(${/\b(PBT|CBT)\b/.exec(d.label)![1]})` : ""));
  return `The last date to apply is ${next.map((d) => `${tent(d)} ${tail(d)}`.trim()).join(", or ")}.`;
}

const factValue = (e: ExamInfo, label: string) => e.facts.find((f) => f.label === label)?.value ?? null;

function buildFaqs(e: ExamInfo): Faq[] {
  const faqs: Faq[] = [];
  const when = examWhen(e);
  if (when) {
    faqs.push({
      q: `When is ${e.shortName}?`,
      a: `${when}${applyBy(e) ? ` ${applyBy(e)}` : ""} Dates are from the official notice; check ${e.officialUrl} for changes.`,
    });
  }
  if (e.sections.length) {
    const total = e.sections.every((s) => s.questionCount !== null) ? e.sections.reduce((n, s) => n + (s.questionCount ?? 0), 0) : null;
    faqs.push({
      q: `What is the ${e.shortName} exam pattern?`,
      a: `${e.shortName} has ${e.sections.length} sections: ${e.sections.map((s) => s.name).join("; ")}${total ? `, ${total} questions in all` : ""}${e.totalDurationMinutes ? `, in ${e.totalDurationMinutes} minutes` : ""}.${e.markingText ? ` Marking: ${e.markingText}` : ""}`,
    });
  }
  const elig = factValue(e, "Eligibility");
  if (elig) faqs.push({ q: `Who can take ${e.shortName}?`, a: elig });
  const validity = factValue(e, "Score validity");
  if (validity) faqs.push({ q: `How long is ${/^(NMAT|XAT)\b/.test(e.shortName) ? "an" : "a"} ${e.shortName} score valid?`, a: validity });
  if (e.resultAndCounselling) faqs.push({ q: `How are ${e.shortName} results used for admission?`, a: e.resultAndCounselling });
  return faqs;
}

/**
 * "Practise <exam>" — shown only when the student app has published ProCounsel mocks
 * for this exam (src/content/mbaPracticeExams.ts); nothing otherwise.
 */
function PractiseCta({ examId, shortName }: { examId: string; shortName: string }) {
  const count = PRACTICE_READY_EXAMS[examId] ?? 0;
  if (count === 0) return null;
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-[15px] font-semibold text-slate-900">Practise {shortName} for free</p>
        <p className="mt-1 text-[13.5px] leading-6 text-slate-600">
          {count === 1 ? "A full-length mock" : `${count} full-length mocks`} of original questions in the official {shortName} pattern,
          timed and marked the way the exam body describes it, with solutions.
          {isPublished(freeMockPath(examId)) && (
            <>
              {" "}
              <Link to={freeMockPath(examId)} className="font-medium text-[#2F43F2] hover:underline">
                What the free {shortName} mock test includes
              </Link>
            </>
          )}
        </p>
      </div>
      {/* The public mock-test page, not the signed-in app's /mba/mocks, which
          robots.txt blocks: crawlers should not be sent to a page they may not
          read. The public page has its own start button into the app. */}
      <Link
        to={isPublished(freeMockPath(examId)) ? freeMockPath(examId) : `/mba/mocks?exam=${encodeURIComponent(examId)}`}
        rel={isPublished(freeMockPath(examId)) ? undefined : "nofollow"}
        className="inline-flex shrink-0 items-center justify-center rounded-xl bg-[#2F43F2] px-5 py-2.5 text-[14px] font-semibold text-white hover:opacity-90"
      >
        Practise {shortName}
      </Link>
    </div>
  );
}

function Page({ e }: { e: ExamInfo }) {
  const path = examPath(e.id);
  const crumbs = mbaCrumbs({ name: "Entrance exams", to: MBA_PATHS.exams }, { name: e.shortName });
  const overview = examOverview(e.id);
  const accepting = ALL_COLLEGES.filter((c) => c.acceptedExams.includes(e.id));
  const faqs = buildFaqs(e);
  const schedule = examSchedule(e);
  const examDay = schedule.upcoming[0] ?? null;
  const when = examWhen(e);
  const apply = applyBy(e);
  const checked = examUpdated(e);
  const cycles = splitCycles(e);
  const fees = e.facts.filter((f) => f.label.startsWith("Fee"));
  const otherFacts = e.facts.filter((f) => !f.label.startsWith("Fee"));
  const siblings = MBA_EXAMS.filter((x) => x.id !== e.id && isPublished(examPath(x.id)));
  const isMah = e.id === "mah-mba-cet";
  const mahCities = isMah ? ["mumbai", "pune", "nagpur"].filter((c) => isPublished(cityPath(c))) : [];

  const yr = e.year ? ` ${e.year}` : "";
  // The words students search for, year first; the longest that fits a results page.
  const title =
    [
      `${e.shortName}${yr} Exam: Dates, Eligibility, Pattern, Syllabus`,
      `${e.shortName}${yr}: Dates, Pattern, Syllabus, Fees`,
      `${e.shortName}${yr} Exam: Pattern, Dates, Fees`,
      `${e.shortName}${yr} Exam`,
    ].find((t) => t.length <= 47) ?? `${e.shortName}${yr} Exam`;
  const eligibility = otherFacts.find((f) => f.label === "Eligibility");
  const prep = PREP_GUIDE[e.id] && isPublished(PREP_GUIDE[e.id]) ? PREP_GUIDE[e.id] : null;
  const tabs: ExamTab[] = [
    { label: "At a glance", anchor: "key-facts" },
    ...(e.dates.length ? [{ label: "Dates", anchor: "dates" }] : []),
    ...(eligibility ? [{ label: "Eligibility", anchor: "facts" }] : []),
    ...(e.sections.length ? [{ label: "Exam pattern", anchor: "pattern" }] : []),
    ...(e.syllabusAreas.length ? [{ label: "Syllabus", anchor: "syllabus" }] : []),
    ...(fees.length ? [{ label: "Fees", anchor: "fees" }] : []),
    ...(isMah && CAP_META ? [{ label: "Cut-offs", anchor: "cap-cutoffs" }] : []),
    ...(e.acceptedBy.length > 0 || accepting.length > 0 ? [{ label: "Colleges", anchor: "colleges" }] : []),
    ...((PRACTICE_READY_EXAMS[e.id] ?? 0) > 0
      ? [{ label: "Mock test", to: isPublished(freeMockPath(e.id)) ? freeMockPath(e.id) : `/mba/mocks?exam=${encodeURIComponent(e.id)}` }]
      : []),
    ...(e.id === "snap" ? [{ label: "Answer key", to: SNAP_ANSWER_KEY_PATH }] : []),
    ...(ANSWER_KEY_PAGE[e.id] ? [ANSWER_KEY_PAGE[e.id]] : []),
    ...(prep ? [{ label: "Preparation", to: prep }] : []),
    ...(isPublished(MBA_PATHS.deadlines) ? [{ label: "Deadlines", to: MBA_PATHS.deadlines }] : []),
    ...(faqs.length ? [{ label: "FAQs", anchor: "faq" }] : []),
  ];
  const firstFee = fees[0];
  const keyFacts: KeyFact[] = [
    { label: "Full name", value: e.name },
    ...(e.conductingBody || overview?.conductedBy ? [{ label: "Conducted by", value: (e.conductingBody ?? overview?.conductedBy)! }] : []),
    ...(examDay
      ? [
          {
            label: isWindowClose(examDay) ? "Testing window closes" : schedule.upcoming.length > 1 ? "Next exam date" : "Exam date",
            value: tent(examDay),
          },
        ]
      : schedule.lastHeld
        ? [{ label: "Last exam held", value: schedule.lastHeld.value }]
        : []),
    ...otherFacts.filter((f) => /^(Mode|How often it is held)$/.test(f.label)).map((f) => ({ label: f.label, value: f.value })),
    ...(e.totalDurationMinutes ? [{ label: "Duration", value: `${e.totalDurationMinutes} minutes` }] : []),
    ...(e.sections.length
      ? [
          {
            label: "Sections",
            value: `${e.sections.length}: ${e.sections.map((x) => x.name).join(", ")}`,
          },
        ]
      : []),
    ...(firstFee ? [{ label: "Application fee", value: `${firstFee.value} · ${firstFee.label.replace(/^Fee: /, "")}` }] : []),
    ...otherFacts.filter((f) => f.label === "Score validity").map((f) => ({ label: f.label, value: f.value })),
    { label: "Official website", value: e.officialUrl.replace(/^https?:\/\//, "").replace(/\/$/, ""), href: e.officialUrl },
  ];
  const description = `${e.shortName}${yr}: ${
    examDay?.iso ? (isWindowClose(examDay) ? `testing window open until ${examDay.value}, ` : `exam ${onDay(examDay)}, `) : ""
  }pattern, eligibility, fees and the colleges that accept it, from official notices.`;

  const answer = (
    <p>
      {when ? `${when} ` : ""}
      {apply ? `${apply} ` : ""}
      {e.shortName} ({e.name.replace(/ \(.*\)$/, "")})
      {overview ? ` is used for ${lowerFirstWord(overview.usedFor)}` : ` is conducted by ${e.conductingBody ?? "its exam body"}`}.{" "}
      {e.sections.length ? `It has ${e.sections.length} sections${e.totalDurationMinutes ? ` in ${e.totalDurationMinutes} minutes` : ""}. ` : ""}
      Every detail below links to the official notice it comes from.
    </p>
  );

  return (
    <>
      <PageSEO
        title={title}
        description={description}
        canonical={path}
        jsonLd={[
          articleJsonLd({ headline: title, description, path, dateModified: checked }),
          breadcrumbJsonLd(crumbs, path),
          ...(faqs.length ? [faqJsonLd(faqs)] : []),
        ]}
      />
      <PageShell>
        <ExamTabNav label={`${e.shortName} pages`} tabs={tabs} />
        <Hero
          crumbs={crumbs}
          leadExam={e.shortName}
          eyebrow="MBA entrance exam"
          title={`${e.shortName}${yr}: Exam Dates, Eligibility, Pattern, Syllabus and Fees`}
          answer={answer}
          // The same day as the Article schema (lifted to the publish day when the check came first).
          updated={formatDay(shownUpdated(path, checked) ?? checked)}
        >
          <div className="mt-5">
            <LeadHooks name={e.shortName} kind="exam" slug={e.id} exam={e.shortName} brochure={officialBrochure(e.sources)} />
          </div>
          <a
            href={e.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-slate-600 hover:text-[#2F43F2]"
          >
            Official {e.shortName} website <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
        </Hero>

        <Container className="mt-8 space-y-12">
          <ExamKeyFacts name={e.shortName} facts={keyFacts} />
          <PractiseCta examId={e.id} shortName={e.shortName} />

          {e.dates.length > 0 && (
            <Section id="dates" title={`What are the important ${e.shortName} dates?`}>
              <FactsTable facts={cycles.current} caption={`${e.shortName}${yr} key dates`} />
              {cycles.previous.length > 0 && (
                <div className="mt-6">
                  <h3 className="mb-2 text-[15px] font-semibold">
                    {e.shortName} {e.year! - 1} dates, for reference
                  </h3>
                  <FactsTable facts={cycles.previous} caption={`${e.shortName} ${e.year! - 1} key dates`} />
                </div>
              )}
              {isPublished(MBA_PATHS.deadlines) && (
                <p className="mt-3 text-[13.5px]">
                  <Link to={MBA_PATHS.deadlines} className="font-medium text-[#2F43F2] hover:underline">
                    All MBA 2027 admission deadlines, with colleges&rsquo; own application dates
                  </Link>
                </p>
              )}
            </Section>
          )}

          {e.sections.length > 0 && (
            <Section id="pattern" title={`What is the ${e.shortName} exam pattern?`}>
              <TableWrap caption={`${e.shortName} sections`}>
                <thead>
                  <tr>
                    <Th>Section</Th>
                    <Th className="text-right">Questions</Th>
                    <Th className="text-right">Time</Th>
                  </tr>
                </thead>
                <tbody>
                  {e.sections.map((s) => (
                    <tr key={s.name}>
                      <Td>{s.name}</Td>
                      <Td className="text-right tabular-nums">{s.questionCount ?? <span className="text-slate-400">Not stated</span>}</Td>
                      <Td className="text-right tabular-nums">{s.durationMinutes ? `${s.durationMinutes} min` : <span className="text-slate-400">—</span>}</Td>
                    </tr>
                  ))}
                  {e.totalDurationMinutes && (
                    <tr>
                      <Td className="font-semibold">Total time</Td>
                      <Td />
                      <Td className="text-right font-semibold tabular-nums">{e.totalDurationMinutes} min</Td>
                    </tr>
                  )}
                </tbody>
              </TableWrap>
              {e.markingText && (
                <p className="mt-3 max-w-3xl text-[14px] leading-7 text-slate-700">
                  <strong>Marking:</strong> {e.markingText}
                </p>
              )}
              {e.patternNotes && <p className="mt-2 max-w-3xl text-[13px] leading-6 text-slate-600">{e.patternNotes}</p>}
              <p className="mt-2">
                <Cite source={e.patternSource} />
              </p>
            </Section>
          )}

          {e.syllabusAreas.length > 0 && (
            <Section id="syllabus" title={`What does ${e.shortName} test?`}>
              <ul className="max-w-3xl list-disc space-y-1.5 pl-5 text-[14px] leading-7 text-slate-700">
                {e.syllabusAreas.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </Section>
          )}

          {otherFacts.length > 0 && (
            <Section id="facts" title={`Who can take ${e.shortName}, and how is it run?`}>
              <FactsTable facts={otherFacts} caption={`${e.shortName} key facts`} />
            </Section>
          )}

          {fees.length > 0 && (
            <Section id="fees" title={`What is the ${e.shortName} application fee?`}>
              <FactsTable facts={fees.map((f) => ({ ...f, label: f.label.replace(/^Fee: /, "") }))} caption={`${e.shortName} fees`} />
            </Section>
          )}

          {(e.acceptedBy.length > 0 || accepting.length > 0) && (
            <Section id="colleges" title={`Which colleges accept ${e.shortName}?`}>
              {accepting.length > 0 && (
                <div className="mb-4">
                  <CollegeTable colleges={accepting} caption={`Colleges with verified data that accept ${e.shortName}`} columns={["city", "nirf", "fee"]} />
                </div>
              )}
              {e.acceptedBy.length > 0 && (
                <>
                  <p className="text-[13.5px] text-slate-600">Institutes the exam body names:</p>
                  <ul className="mt-2 grid gap-1.5 text-[13.5px] text-slate-700 sm:grid-cols-2">
                    {e.acceptedBy.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                </>
              )}
              {e.acceptedByNote && <p className="mt-2 text-[13px] text-slate-600">{e.acceptedByNote}</p>}
              {e.acceptedByUrl && (
                <a href={e.acceptedByUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-[#2F43F2] hover:underline">
                  Full official list <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </a>
              )}
            </Section>
          )}

          {isMah && CAP_META && (
            <Section
              id="cap-cutoffs"
              title="What MAH-CET percentile do Maharashtra MBA colleges close at?"
              lead={
                <p>
                  Official CAP closing percentiles for every MBA/MMS course in the list, OPEN columns. Filter by city or
                  search for an institute. These are <strong>MAH-MBA/MMS CET percentiles</strong>, not CAT percentiles.
                </p>
              }
            >
              <CapCutoffTable />
              {mahCities.length > 0 && (
                <div className="mt-4">
                  <LinkChips label="MBA colleges by city" items={mahCities.map((c) => ({ to: cityPath(c), label: `MBA colleges in ${c.charAt(0).toUpperCase()}${c.slice(1)}` }))} />
                </div>
              )}
            </Section>
          )}

          {faqs.length > 0 && (
            <Section id="faq" title="Frequently asked questions">
              <FaqList faqs={faqs} />
            </Section>
          )}

          <SourcesList sources={[...e.sources, ...(isMah && CAP_META ? [CAP_META.source] : [])]} />

          <Section id="other-exams" title="Other MBA entrance exams">
            {EXAM_PREDICTOR_SLUGS.includes(e.id) && (
              <p className="mb-4 text-[15px]">
                <Link to={examPredictorPath(e.id)} className="font-semibold text-[#2F43F2] hover:underline">
                  {e.shortName} college predictor: colleges for your score
                </Link>
              </p>
            )}
            <LinkChips label="Other MBA entrance exams" items={siblings.map((x) => ({ to: examPath(x.id), label: x.short }))} />
            <p className="mt-3 text-[13.5px]">
              <Link to="/mba-resources/cat-vs-xat-vs-snap-vs-nmat" className="font-medium text-[#2F43F2] hover:underline">
                CAT vs XAT vs SNAP vs NMAT: which to take
              </Link>
            </p>
            {PREP_GUIDE[e.id] && isPublished(PREP_GUIDE[e.id]) && (
              <p className="mt-2 text-[13.5px]">
                <Link to={PREP_GUIDE[e.id]} className="font-medium text-[#2F43F2] hover:underline">
                  How to prepare for {e.shortName}
                </Link>
              </p>
            )}
          </Section>

          <PartnerCollegesWidget page="exam_page" />


          <MbaConversion intent={`${e.shortName} exam page enquiry`} formId="mba_exam_page" exam={e.shortName} />
        </Container>
      </PageShell>
    </>
  );
}

/** "Admission to MBA" → "admission to MBA", but leave "MBA…", "XLRI's", "NMIMS" alone. */
function lowerFirstWord(text: string): string {
  return /^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

export default function ExamPage() {
  const { exam } = useParams<{ exam: string }>();
  const info = exam ? examInfo(exam) : undefined;
  if (!info || info.id === "cat" || !isPublished(examPath(info.id))) return <Navigate to={MBA_PATHS.exams} replace />;
  return <Page e={info} />;
}
