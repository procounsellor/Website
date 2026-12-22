import { Link } from "react-router-dom";
import PageSEO from "@/components/SEO/PageSEO";
import QuickLeadForm from "@/components/leads/QuickLeadForm";
import { FaqList } from "@/components/campuses/FaqList";
import { campusFaqJsonLd, type CampusFaq } from "@/lib/campusAnswers";
import { webPageJsonLd } from "@/lib/webPageSchema";
import { absoluteUrl } from "@/lib/siteUrl.mjs";
import { AIIMS_INSTITUTES, MEDICAL_HUB_PATH, medicalCollegePath } from "@/lib/engMedCollegeRoutes.mjs";
import { AIIMS_MCC_CUTOFFS, AIIMS_MCC_RETRIEVED, AIIMS_MCC_ROUNDS, AIIMS_MCC_YEAR } from "@/data/aiimsMccCutoffs";
import { MAIN_AIIMS_QUOTA, MEDICAL_TOOL_LINKS, NO_GUARANTEE, mccClosing, rank } from "@/lib/engMedColleges";
import { Byline, Cite, Crumbs, LinkCards, Section, TableWrap, Td, Th, VerifiedNote } from "@/components/eng-med/EngMedUi";

/**
 * /medical-colleges: Round 1 MBBS closing ranks at every AIIMS, category-wise,
 * from MCC's NEET UG round results (src/data/aiimsMccCutoffs.ts), linking each
 * AIIMS profile.
 */

const Y = AIIMS_MCC_YEAR;
const CATS = ["OPEN", "EWS", "OBC", "SC", "ST"] as const;
const TITLE = `AIIMS NEET Cut-off ${Y}: MBBS Closing Ranks at Every AIIMS`;
const DESCRIPTION = `NEET UG ${Y} MBBS closing ranks at the ${AIIMS_INSTITUTES.length} AIIMS in MCC counselling, category-wise and round by round, from MCC's own results.`;

export default function MedicalCollegesHub() {
  const r1 = AIIMS_MCC_ROUNDS.find((r) => r.round === 1);
  const rows = AIIMS_INSTITUTES.map((a) => {
    const data = AIIMS_MCC_CUTOFFS.find((d) => d.slug === a.slug);
    const cells = Object.fromEntries(CATS.map((c) => [c, data ? mccClosing(data.rows, MAIN_AIIMS_QUOTA, c, 1) : null])) as Record<(typeof CATS)[number], number | null>;
    return { ...a, cells };
  }).sort((a, b) => (a.cells.OPEN ?? Infinity) - (b.cells.OPEN ?? Infinity));
  const first = rows[0];
  const last = [...rows].reverse().find((r) => r.cells.OPEN !== null);

  const faqs: CampusFaq[] = [
    ...(first?.cells.OPEN != null && last?.cells.OPEN != null
      ? [
          {
            question: `What was the AIIMS MBBS cut-off in NEET ${Y}?`,
            answer: `In MCC's NEET UG ${Y} Round 1, General (OPEN) closing ranks at the AIIMS ranged from All India Rank ${rank(first.cells.OPEN)} at ${first.shortName} to ${rank(last.cells.OPEN)} at ${last.shortName}. ${NO_GUARANTEE}`,
          },
        ]
      : []),
    {
      question: "How are AIIMS MBBS seats filled?",
      answer: `Through the Medical Counselling Committee's NEET UG counselling on mcc.nic.in. In MCC's results the AIIMS seats are listed under the ${MAIN_AIIMS_QUOTA}, open to candidates from every state, with reservation by category.`,
    },
    {
      question: "Do AIIMS cut-offs rise in later rounds?",
      answer: "Often, as seats are vacated and re-allotted, but not always. Each AIIMS page shows every round's closing rank, category by category, linked to MCC's result for that round.",
    },
  ];

  const jsonLd = [
    campusFaqJsonLd(faqs),
    ...webPageJsonLd({ name: TITLE, description: DESCRIPTION, path: MEDICAL_HUB_PATH, crumbs: [{ name: "Medical colleges" }], dateModified: AIIMS_MCC_RETRIEVED, type: "CollectionPage" }),
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `AIIMS MBBS closing ranks, NEET UG ${Y}`,
      numberOfItems: rows.length,
      itemListElement: rows.map((r, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: `All India Institute of Medical Sciences, ${r.city}`,
        url: absoluteUrl(medicalCollegePath(r.slug)),
      })),
    },
  ];

  return (
    <main className="min-h-screen bg-[#F4F6FC] pb-16 text-[#0E1629]">
      <PageSEO title={TITLE} description={DESCRIPTION} canonical={MEDICAL_HUB_PATH} jsonLd={jsonLd} />
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-5 pb-9 pt-7 sm:px-6 md:pb-12 md:pt-9 lg:px-10">
          <Crumbs items={[{ name: "Home", to: "/" }, { name: "Medical colleges" }]} />
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-10">
            <div className="min-w-0">
              <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.14em] text-[#0D9488]">Medical colleges · NEET UG {Y}</p>
              <h1 className="mt-2 max-w-3xl font-[Poppins] text-[28px] font-semibold leading-tight sm:text-[36px]">AIIMS MBBS cut-offs {Y}: closing ranks at every AIIMS</h1>
              <p className="mt-4 max-w-3xl text-[15px] leading-7 text-slate-700">
                The {rows.length} AIIMS in MCC's {Y} MBBS results fill their seats through MCC's NEET UG counselling. Below is each one's Round 1 closing rank by category; open an
                AIIMS for every round, each linked to MCC's own result.
              </p>
              <Byline updated={AIIMS_MCC_RETRIEVED} />
              <VerifiedNote />
            </div>
            <aside aria-label="Get MCC counselling help" className="mt-6">
              <QuickLeadForm
                intent="Medical colleges hub"
                formId="medical_colleges_hub"
                course="Medical"
                exam="NEET UG"
                heading="Get free MCC choice-filling help"
                subheading="Tell us your NEET rank and a ProCounsel counsellor will call you back. Free, no login needed."
              />
            </aside>
          </div>
        </div>
      </section>

      <div className="mx-auto mt-8 max-w-6xl space-y-6 px-5 sm:px-6 lg:px-10">
        <Section title={`AIIMS MBBS closing ranks, NEET UG ${Y} Round 1`} lead={<>NEET All India Ranks, {MAIN_AIIMS_QUOTA}. {NO_GUARANTEE}</>}>
          <TableWrap caption={`AIIMS MBBS Round 1 closing ranks, NEET UG ${Y}`} minWidth={680}>
            <thead>
              <tr>
                <Th>AIIMS</Th>
                {CATS.map((c) => (
                  <Th key={c} className="text-right">
                    {c === "OPEN" ? "General (OPEN)" : c}
                  </Th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.slug}>
                  <Td>
                    <Link to={medicalCollegePath(r.slug)} className="font-medium text-[#2F43F2] hover:underline">
                      {r.shortName}
                    </Link>
                    <span className="block text-[12px] text-slate-500">{r.state}</span>
                  </Td>
                  {CATS.map((c) => (
                    <Td key={c} className="text-right tabular-nums">
                      {r.cells[c] !== null ? rank(r.cells[c] as number) : "–"}
                    </Td>
                  ))}
                </tr>
              ))}
            </tbody>
          </TableWrap>
          {r1 && <Cite source={{ title: `MCC NEET UG ${Y}, ${r1.label} result (PDF)`, url: r1.url, retrievedAt: AIIMS_MCC_RETRIEVED }} />}
        </Section>

        <Section title="Plan your MCC choices">
          <LinkCards items={MEDICAL_TOOL_LINKS.filter((l) => l.to !== MEDICAL_HUB_PATH)} />
        </Section>

        <Section title="Quick answers">
          <FaqList faqs={faqs} />
        </Section>
      </div>
    </main>
  );
}
