import { Link } from "react-router-dom";
import PageSEO from "@/components/SEO/PageSEO";
import QuickLeadForm from "@/components/leads/QuickLeadForm";
import { FaqList } from "@/components/campuses/FaqList";
import { campusFaqJsonLd, type CampusFaq } from "@/lib/campusAnswers";
import { webPageJsonLd } from "@/lib/webPageSchema";
import { absoluteUrl } from "@/lib/siteUrl.mjs";
import { ENGINEERING_HUB_PATH, IIT_INSTITUTES, IIT_SLUGS_WITH_CUTOFFS, engineeringCollegePath } from "@/lib/engMedCollegeRoutes.mjs";
import { IIT_SUMMARY_SOURCE, JOSAA_INSTITUTE_SUMMARY, JOSAA_SUMMARY_FINAL, JOSAA_SUMMARY_SOURCE as JOSAA_SOURCE_SUMMARY } from "@/data/josaaInstituteSummary";
import { NOT_VERIFIED, NO_GUARANTEE, quotaLabel, rank, splitProgramme } from "@/lib/engMedColleges";
import { Byline, Cite, Crumbs, LinkCards, NotVerified, Section, TableWrap, Td, Th, VerifiedNote } from "@/components/eng-med/EngMedUi";

/**
 * /engineering-colleges: every NIT's lowest JoSAA closing rank (from
 * src/data/josaaInstituteSummary.ts), linking each profile, and the IITs,
 * whose ranks are not verified yet.
 */

const { year: Y, round: R } = JOSAA_SUMMARY_FINAL;
const TITLE = `NIT and IIT Cut-offs ${Y}: JoSAA Closing Ranks`;
const DESCRIPTION = `JoSAA ${Y} final-round closing ranks for all ${JOSAA_INSTITUTE_SUMMARY.filter((i) => i.type === "NIT").length} institutes in the NIT group and ${JOSAA_INSTITUTE_SUMMARY.filter((i) => i.type === "IIT").length} IITs, programme by programme, with how to get in through JEE Main, JEE Advanced and JoSAA.`;

export default function EngineeringCollegesHub() {
  const nits = JOSAA_INSTITUTE_SUMMARY.filter((i) => i.type === "NIT").sort(
    (a, b) => (a.bestOpen?.closing ?? Infinity) - (b.bestOpen?.closing ?? Infinity),
  );
  const iits = IIT_INSTITUTES.map((i) => ({ ...i, data: JOSAA_INSTITUTE_SUMMARY.find((s) => s.slug === i.slug && IIT_SLUGS_WITH_CUTOFFS.includes(s.slug)) ?? null }));
  const first = nits[0];
  const firstIit = iits.filter((i) => i.data?.bestOpen).sort((a, b) => a.data!.bestOpen!.closing - b.data!.bestOpen!.closing)[0];
  const updated = [JOSAA_SOURCE_SUMMARY.retrievedAt, ...(firstIit ? [IIT_SUMMARY_SOURCE.retrievedAt] : [])].sort().at(-1)!;

  const faqs: CampusFaq[] = [
    ...(first?.bestOpen
      ? [
          {
            question: `Which NIT had the lowest closing rank in JoSAA ${Y}?`,
            answer: `${first.short}: ${splitProgramme(first.bestOpen.programme).name} closed at OPEN gender-neutral rank ${rank(first.bestOpen.closing)} (${quotaLabel(first.bestOpen.quota)} quota) in round ${R}, the final round. ${NO_GUARANTEE}`,
          },
        ]
      : []),
    {
      question: "Which rank do NITs use for admission?",
      answer: "Your JEE Main rank: the common rank list (CRL) rank for OPEN seats and your category rank for EWS, OBC-NCL, SC and ST seats. Seats are allotted through JoSAA, with Home State and Other State quotas at most NITs.",
    },
    firstIit?.data?.bestOpen
      ? {
          question: `Which IIT had the lowest closing rank in JoSAA ${Y}?`,
          answer: `${firstIit.shortName}: ${splitProgramme(firstIit.data.bestOpen.programme).name} closed at OPEN gender-neutral JEE Advanced rank ${rank(firstIit.data.bestOpen.closing)} in round ${R}, the final round. IIT seats are All India quota; there is no home state quota. ${NO_GUARANTEE}`,
        }
      : {
          question: "Why are IIT closing ranks not shown?",
          answer: `${NOT_VERIFIED}. We publish closing ranks only after checking them against JoSAA's own tables, and we have not added the IIT tables yet. Each IIT page shows the admission route in the meantime.`,
        },
  ];

  const jsonLd = [
    campusFaqJsonLd(faqs),
    ...webPageJsonLd({ name: TITLE, description: DESCRIPTION, path: ENGINEERING_HUB_PATH, crumbs: [{ name: "Engineering colleges" }], dateModified: updated, type: "CollectionPage" }),
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `NIT closing ranks, JoSAA ${Y}`,
      numberOfItems: nits.length,
      itemListElement: nits.map((n, i) => ({ "@type": "ListItem", position: i + 1, name: n.institute, url: absoluteUrl(engineeringCollegePath(n.slug)) })),
    },
  ];

  return (
    <main className="min-h-screen bg-[#F4F6FC] pb-16 text-[#0E1629]">
      <PageSEO title={TITLE} description={DESCRIPTION} canonical={ENGINEERING_HUB_PATH} jsonLd={jsonLd} />
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-5 pb-9 pt-7 sm:px-6 md:pb-12 md:pt-9 lg:px-10">
          <Crumbs items={[{ name: "Home", to: "/" }, { name: "Engineering colleges" }]} />
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-10">
            <div className="min-w-0">
              <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.14em] text-[#2F43F2]">Engineering colleges · JoSAA {Y}</p>
              <h1 className="mt-2 max-w-3xl font-[Poppins] text-[28px] font-semibold leading-tight sm:text-[36px]">NIT and IIT cut-offs {Y}: JoSAA closing ranks</h1>
              <p className="mt-4 max-w-3xl text-[15px] leading-7 text-slate-700">
                The NITs admit on JEE Main ranks through JoSAA. Below is each institute's lowest OPEN gender-neutral closing rank in JoSAA {Y}'s final round
                (round {R}); open an institute for every programme, quota and category.{" "}
                {firstIit ? "IITs admit on JEE Advanced ranks: their closing ranks are further down." : "IIT pages show the admission route; their ranks are not verified yet."}
              </p>
              <Byline updated={updated} />
              <VerifiedNote />
            </div>
            <aside aria-label="Get JoSAA counselling help" className="mt-6">
              <QuickLeadForm
                intent="Engineering colleges hub"
                formId="engineering_colleges_hub"
                course="Engineering"
                exam="JEE Main"
                heading="Get free JoSAA choice-filling help"
                subheading="Tell us your rank and a ProCounsel counsellor will call you back. Free, no login needed."
              />
            </aside>
          </div>
        </div>
      </section>

      <div className="mx-auto mt-8 max-w-6xl space-y-6 px-5 sm:px-6 lg:px-10">
        <Section
          title={`NITs: lowest OPEN closing rank, JoSAA ${Y} round ${R}`}
          lead={<>Ranks are JEE Main (Paper 1) common rank list ranks, gender-neutral seats; B.Arch and B.Planning, which use Paper 2 ranks, are left out. {NO_GUARANTEE}</>}
        >
          <TableWrap caption={`Lowest OPEN closing rank at each NIT, JoSAA ${Y} round ${R}`} minWidth={640}>
            <thead>
              <tr>
                <Th>Institute</Th>
                <Th>State</Th>
                <Th className="text-right">Programmes</Th>
                <Th className="text-right">Lowest OPEN closing rank</Th>
              </tr>
            </thead>
            <tbody>
              {nits.map((n) => (
                <tr key={n.slug}>
                  <Td>
                    <Link to={engineeringCollegePath(n.slug)} className="font-medium text-[#2F43F2] hover:underline">
                      {n.short}
                    </Link>
                    <span className="block text-[12px] text-slate-500">{n.institute}</span>
                  </Td>
                  <Td>{n.state}</Td>
                  <Td className="text-right tabular-nums">{n.programmeCount}</Td>
                  <Td className="text-right">
                    {n.bestOpen ? (
                      <>
                        <span className="font-semibold tabular-nums text-[#0E1629]">{rank(n.bestOpen.closing)}</span>
                        <span className="block text-[12px] text-slate-500">
                          {splitProgramme(n.bestOpen.programme).name}, {n.bestOpen.quota}
                        </span>
                      </>
                    ) : (
                      <NotVerified />
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <Cite source={{ ...JOSAA_SOURCE_SUMMARY, title: `${JOSAA_SOURCE_SUMMARY.title}: JoSAA ${Y}, round ${R} (final round)` }} />
        </Section>

        <Section
          title={firstIit ? `IIT cut-offs ${Y}: lowest OPEN closing ranks` : "IITs"}
          lead={
            firstIit
              ? `IITs admit on JEE Advanced ranks through JoSAA, All India quota only. Each IIT's lowest OPEN gender-neutral closing rank in JoSAA ${Y}'s final round (round ${R}); open an IIT for every programme and category.`
              : "IITs admit on JEE Advanced ranks through JoSAA. We have not yet added their JoSAA closing ranks, so each IIT page shows how to get in."
          }
        >
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {iits.map((i) => (
              <li key={i.slug} className="rounded-xl border border-slate-200 px-4 py-3">
                <Link to={engineeringCollegePath(i.slug)} className="font-[Poppins] text-[14.5px] font-semibold text-[#2F43F2] hover:underline">
                  {i.shortName}
                </Link>
                <span className="block text-[12.5px] text-slate-500">
                  {i.city}, {i.state}
                </span>
                <span className="mt-1 block text-[12.5px]">
                  {i.data?.bestOpen ? (
                    <>
                      Lowest OPEN closing rank <span className="font-semibold tabular-nums text-[#0E1629]">{rank(i.data.bestOpen.closing)}</span>
                      <span className="block text-slate-500">{splitProgramme(i.data.bestOpen.programme).name}</span>
                    </>
                  ) : (
                    <NotVerified>Closing ranks: {NOT_VERIFIED}</NotVerified>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {firstIit && <Cite source={{ ...IIT_SUMMARY_SOURCE, title: `${IIT_SUMMARY_SOURCE.title} (final round)` }} />}
        </Section>

        <Section title="Plan your JoSAA choices">
          <LinkCards
            items={[
              { to: "/jee-college-predictor", label: "JEE Main college predictor", detail: "NITs, IIITs and GFTIs for your rank" },
              { to: "/jee-rank-predictor", label: "JEE Main rank predictor", detail: "Your expected rank from your marks" },
              { to: "/jee-counselling", label: "JEE counselling", detail: "JoSAA rounds and choice filling, with a counsellor" },
              { to: "/engineering-counselling", label: "Engineering counselling", detail: "Free help choosing a college and branch" },
            ]}
          />
        </Section>

        <Section title="Quick answers">
          <FaqList faqs={faqs} />
        </Section>
      </div>
    </main>
  );
}
