import { Link } from "react-router-dom";
import PageSEO from "@/components/SEO/PageSEO";
import {
  Container,
  FaqList,
  Hero,
  LinkCards,
  MbaConversion,
  PageShell,
  Section,
  SourcesList,
  TableWrap,
  Td,
  Th,
} from "@/components/mba-public/MbaPublicUi";
import { MBA_EXAM_OVERVIEW } from "@/content/mbaExamsOverview";
import {
  CAT_2026_KEY_DATES,
  CAT_LATEST,
  LAST_VERIFIED_ISO,
  articleJsonLd,
  breadcrumbJsonLd,
  examInfo,
  faqJsonLd,
  isPublished,
  itemListJsonLd,
  mbaCrumbs,
  type Faq,
} from "@/lib/mbaPublic";
import { catHeld } from "@/lib/catSeason";
import { MBA_EXAMS, MBA_PATHS, examPath } from "@/lib/mbaRoutes.mjs";
import { BUILD_DATE } from "@/lib/clientReady";

const PATH = MBA_PATHS.exams;
const CRUMBS = mbaCrumbs({ name: "Entrance exams" });
const TITLE = "MBA Entrance Exams 2027: CAT, XAT, SNAP, NMAT and More";
const DESCRIPTION =
  "MBA entrance exams for 2027 admission: CAT, XAT, SNAP, NMAT, CMAT, MAH-CET, MAT and GMAT — who conducts each, exam dates and which colleges use them.";

const MONTHS: Record<string, string> = { jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12" };

/** The last "12 Dec 2026"-style date in a value, as YYYY-MM-DD (null if none). */
function lastDateIn(value: string): string | null {
  const all = [...value.matchAll(/(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{4})/g)];
  const m = all[all.length - 1];
  const month = m && MONTHS[m[2].toLowerCase()];
  return m && month ? `${m[3]}-${month}-${m[1].padStart(2, "0")}` : null;
}

/**
 * The next test date: the first exam-like date that hasn't passed. "Passed" is
 * judged against the build day, so the saved page and the browser agree (the
 * column showed CMAT 25 Jan 2026 and MAH-CET April 2026 in November 2026).
 */
function examDay(id: string): string | null {
  if (id === "cat") {
    const day = CAT_2026_KEY_DATES.find((d) => d.label === "Exam date")?.value.split(",").slice(0, 2).join(",") ?? null;
    if (!day || !catHeld(BUILD_DATE)) return day;
    return `CAT ${CAT_LATEST.year + 1} dates not announced yet (CAT ${CAT_LATEST.year} was held on ${day})`;
  }
  const e = examInfo(id);
  const candidates = (e?.dates ?? []).filter(
    (x) => /exam|test date|test window|slot|SNAP 0\d|CBT/i.test(x.label) && !/admit|registration|result/i.test(x.label),
  );
  const next = candidates.find((x) => {
    const end = lastDateIn(x.value);
    return !end || end >= BUILD_DATE;
  });
  if (next) {
    // NMAT lists the two ends of its testing window, so a bare end date would read as a test day.
    const until = /window closes/i.test(next.label) ? "Testing window open until " : "";
    return `${until}${next.value}${next.tentative ? " (tentative)" : ""}`;
  }
  return candidates.length ? "Next dates not announced yet" : null;
}

const FAQS: Faq[] = [
  {
    q: "Which is the most important MBA entrance exam in India?",
    a: "CAT. All the IIMs and most top B-schools use it. The other exams matter for the specific institutes that rely on them — XAT for XLRI, SNAP for Symbiosis, NMAT for NMIMS and MAH-CET for MBA/MMS seats in Maharashtra.",
  },
  {
    q: "How many MBA entrance exams should I take?",
    a: "Usually two or three: CAT plus the exams your shortlisted colleges use. Taking every exam spreads your preparation thin, and the scores only help if you would join the colleges that read them.",
  },
  {
    q: "Can I use one exam score for many colleges?",
    a: "Yes. A CAT score is accepted by the IIMs and by many other institutes, and CMAT and MAT scores are accepted widely by AICTE-approved and private colleges. Each college still runs its own application and selection.",
  },
];

export default function EntranceExamsHub() {
  const published = MBA_EXAMS.filter((e) => isPublished(examPath(e.id)));
  const jsonLd = [
    articleJsonLd({ headline: TITLE, description: DESCRIPTION, path: PATH, dateModified: LAST_VERIFIED_ISO }),
    breadcrumbJsonLd(CRUMBS, PATH),
    itemListJsonLd("MBA entrance exams", published.map((e) => ({ name: `${e.short} — ${e.name}`, path: examPath(e.id) }))),
    faqJsonLd(FAQS),
  ];
  const sources = [CAT_LATEST.source, ...MBA_EXAMS.flatMap((e) => examInfo(e.id)?.sources.slice(0, 1) ?? [])];

  return (
    <>
      <PageSEO title="MBA Entrance Exams 2027: CAT, XAT, SNAP, NMAT" description={DESCRIPTION} canonical={PATH} jsonLd={jsonLd} />
      <PageShell>
        <Hero
          crumbs={CRUMBS}
          eyebrow="MBA entrance exams"
          title={TITLE}
          answer={
            <p>
              Eight entrance exams cover almost every MBA seat in India. CAT is the one the IIMs and most top B-schools use;
              XAT, SNAP and NMAT lead to XLRI, Symbiosis and NMIMS; CMAT and MAT are accepted by many AICTE-approved and
              private colleges; MAH-CET fills Maharashtra&rsquo;s MBA/MMS seats; GMAT covers international and some Indian
              programmes. Choose by the colleges you want.
            </p>
          }
        />

        <Container className="mt-8 space-y-12">
          <Section id="compare" title="How do the MBA entrance exams compare?">
            <TableWrap caption="MBA entrance exams compared">
              <thead>
                <tr>
                  <Th>Exam</Th>
                  <Th>Conducted by</Th>
                  <Th>Next test</Th>
                  <Th>Used for</Th>
                </tr>
              </thead>
              <tbody>
                {MBA_EXAMS.map((e) => {
                  const o = MBA_EXAM_OVERVIEW.find((x) => x.id === e.id);
                  return (
                    <tr key={e.id}>
                      <Td>
                        {isPublished(examPath(e.id)) ? (
                          <Link to={examPath(e.id)} className="font-semibold text-[#2F43F2] hover:underline">
                            {e.short}
                          </Link>
                        ) : (
                          <strong>{e.short}</strong>
                        )}
                        <span className="block text-[12px] text-slate-500">{e.name}</span>
                      </Td>
                      <Td className="text-[13px]">{o?.conductedBy}</Td>
                      <Td className="text-[13px]">{examDay(e.id) ?? "See the official site"}</Td>
                      <Td className="text-[13px]">{o?.usedFor}</Td>
                    </tr>
                  );
                })}
              </tbody>
            </TableWrap>
            <p className="mt-2 text-[12.5px] text-slate-500">Test dates are from each exam body&rsquo;s official notice, linked on the exam&rsquo;s page.</p>
          </Section>

          <Section id="which" title="Which MBA entrance exam should you take?">
            <ul className="max-w-3xl space-y-2 text-[14px] leading-7 text-slate-700">
              {MBA_EXAM_OVERVIEW.map((o) => {
                const e = MBA_EXAMS.find((x) => x.id === o.id)!;
                return (
                  <li key={o.id}>
                    <strong>{e.short}:</strong> {o.whenToConsider}
                  </li>
                );
              })}
            </ul>
          </Section>

          <Section id="guides" title="What should you read next?">
            <LinkCards
              label="Exam guides"
              items={[
                ...published.map((e) => ({ to: examPath(e.id), label: `${e.short} exam guide`, detail: e.name })),
                { to: "/mba-resources/cat-vs-xat-vs-snap-vs-nmat", label: "CAT vs XAT vs SNAP vs NMAT", detail: "Which exams to take" },
                { to: "/mba-without-cat", label: "MBA without CAT", detail: "Other exams and direct admission" },
                { to: MBA_PATHS.eligibility, label: "MBA eligibility", detail: "Degree and marks each exam asks for" },
                { to: MBA_PATHS.deadlines, label: "MBA admission deadlines 2027", detail: "Official application and exam dates" },
              ].filter((x) => isPublished(x.to))}
            />
          </Section>

          <Section id="faq" title="Frequently asked questions">
            <FaqList faqs={FAQS} />
          </Section>

          <SourcesList sources={sources} />

          <MbaConversion intent="MBA entrance exams enquiry" formId="mba_exams_hub" />
        </Container>
      </PageShell>
    </>
  );
}
