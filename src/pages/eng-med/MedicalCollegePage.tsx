import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowRight, ExternalLink } from "lucide-react";
import PageSEO from "@/components/SEO/PageSEO";
import QuickLeadForm from "@/components/leads/QuickLeadForm";
import { FaqList } from "@/components/campuses/FaqList";
import { campusFaqJsonLd } from "@/lib/campusAnswers";
import { webPageJsonLd } from "@/lib/webPageSchema";
import { absoluteUrl } from "@/lib/siteUrl.mjs";
import { AIIMS_INSTITUTES, MEDICAL_HUB_PATH, medicalCollegePath } from "@/lib/engMedCollegeRoutes.mjs";
import { AIIMS_MCC_CUTOFFS, AIIMS_MCC_RETRIEVED, AIIMS_MCC_ROUNDS, AIIMS_MCC_YEAR } from "@/data/aiimsMccCutoffs";
import { MAIN_AIIMS_QUOTA, MEDICAL_TOOL_LINKS, NOT_VERIFIED, NO_GUARANTEE, aiimsFaqs, mccCategoryLabel, mccClosing, mccTables, rank } from "@/lib/engMedColleges";
import {
  Byline,
  Cite,
  Crumbs,
  KeyFacts,
  LinkCards,
  type LinkItem,
  Section,
  Steps,
  TableWrap,
  Td,
  Th,
  VerifiedNote,
} from "@/components/eng-med/EngMedUi";

/**
 * /medical-colleges/<slug>: an AIIMS's NEET UG MBBS closing ranks, round by
 * round, from MCC's round result PDFs (src/data/aiimsMccCutoffs.ts; each round
 * column links its PDF). Seats, fees, placements and rankings are not in that
 * data, so they read "Not verified yet".
 */

const roundLabel = (n: number) => AIIMS_MCC_ROUNDS.find((r) => r.round === n)?.label ?? `Round ${n}`;
const roundUrl = (n: number) => AIIMS_MCC_ROUNDS.find((r) => r.round === n)?.url ?? null;


/**
 * Up to six other AIIMS, so each AIIMS page links to its peers and not only to
 * the hub: the ones whose Round 1 General (OPEN) closing rank is nearest.
 */
function similarAiims(slug: string, mine: number | null): LinkItem[] {
  const peers = AIIMS_INSTITUTES.filter((a) => a.slug !== slug).flatMap((a) => {
    const rows = AIIMS_MCC_CUTOFFS.find((d) => d.slug === a.slug)?.rows;
    return rows ? [{ a, closing: mccClosing(rows, MAIN_AIIMS_QUOTA, "OPEN", 1) }] : [];
  });
  const gap = (closing: number | null) => (mine === null || closing === null ? Number.MAX_SAFE_INTEGER : Math.abs(closing - mine));
  peers.sort((x, y) => gap(x.closing) - gap(y.closing) || x.a.shortName.localeCompare(y.a.shortName));
  return peers.slice(0, 6).map(({ a, closing }) => ({
    to: medicalCollegePath(a.slug),
    label: a.shortName,
    detail:
      closing !== null
        ? `${a.state}. General (OPEN) closing rank ${rank(closing)} (MCC ${AIIMS_MCC_YEAR} Round 1)`
        : a.state,
  }));
}

export default function MedicalCollegePage() {
  const { slug = "" } = useParams();
  const c = AIIMS_INSTITUTES.find((a) => a.slug === slug);
  const data = AIIMS_MCC_CUTOFFS.find((a) => a.slug === slug);
  if (!c || !data) return <Navigate to={MEDICAL_HUB_PATH} replace />;

  const path = medicalCollegePath(c.slug);
  const name = `All India Institute of Medical Sciences, ${c.city}`;
  const place = `${c.city}, ${c.state}`;
  const tables = mccTables(data.rows);
  const open1 = mccClosing(data.rows, MAIN_AIIMS_QUOTA, "OPEN", 1);
  const updated = AIIMS_MCC_RETRIEVED;
  const similar = similarAiims(c.slug, open1);
  const r1Source = { title: `MCC NEET UG ${AIIMS_MCC_YEAR}, ${roundLabel(1)} result (PDF)`, url: roundUrl(1) as string, retrievedAt: updated };

  const title = `${c.shortName} NEET Cut-off ${AIIMS_MCC_YEAR}: MBBS Closing Ranks, Admission`;
  const description = `${c.shortName} MBBS closing ranks in MCC's NEET UG ${AIIMS_MCC_YEAR} counselling, round by round and category-wise, and how to get in through NEET and MCC.`;
  const lead = `${c.shortName} (${place}) admits MBBS students through the Medical Counselling Committee's NEET UG counselling. ${
    open1 !== null
      ? `In MCC's ${AIIMS_MCC_YEAR} Round 1, the General (OPEN) closing rank was NEET All India Rank ${rank(open1)}.`
      : `MCC's ${AIIMS_MCC_YEAR} Round 1 lists no General (OPEN) allotment here.`
  } Every category and round is below, each linked to MCC's own result.`;

  const facts = [
    { label: "Institute type", value: "All India Institute of Medical Sciences (AIIMS)" },
    { label: "Location", value: place },
    { label: "Course in MCC counselling", value: "MBBS" },
    { label: "Admission", value: `NEET UG rank, through MCC counselling (${MAIN_AIIMS_QUOTA})` },
    { label: `General (OPEN) closing rank, ${AIIMS_MCC_YEAR} Round 1`, value: open1 !== null ? `NEET AIR ${rank(open1)}` : null },
    { label: "MBBS seats", value: null },
    { label: "Fees", value: null },
    { label: "NIRF ranking", value: null },
  ];

  const steps = [
    "Qualify NEET UG. MBBS seats at AIIMS are allotted on your NEET All India Rank.",
    "Register for MCC's UG medical counselling on mcc.nic.in and pay the registration fee and security deposit.",
    `Fill your choices: ${c.shortName} is listed under the ${MAIN_AIIMS_QUOTA}. Put the colleges you want most first.`,
    `MCC allots seats round by round (its ${AIIMS_MCC_YEAR} MBBS results: ${AIIMS_MCC_ROUNDS.map((r) => r.label).join(", ")}). After each round, report to the allotted college or opt for upgradation as MCC's rules allow.`,
    `Report to ${c.shortName} with your documents within MCC's reporting window.`,
  ];

  const faqs = aiimsFaqs(c.shortName, data.rows, AIIMS_MCC_YEAR, roundLabel);
  const crumbs = [{ name: "Home", to: "/" }, { name: "Medical colleges", to: MEDICAL_HUB_PATH }, { name: c.shortName }];
  const jsonLd = [
    campusFaqJsonLd(faqs),
    ...webPageJsonLd({
      name: title,
      description,
      path,
      crumbs: [{ name: "Medical colleges", path: MEDICAL_HUB_PATH }, { name: c.shortName }],
      dateModified: updated,
    }),
    {
      "@context": "https://schema.org",
      "@type": "CollegeOrUniversity",
      name,
      alternateName: c.shortName,
      address: { "@type": "PostalAddress", addressLocality: c.city, addressRegion: c.state, addressCountry: "IN" },
      mainEntityOfPage: absoluteUrl(path),
    },
  ];

  return (
    <main className="min-h-screen bg-[#F4F6FC] pb-16 text-[#0E1629]">
      <PageSEO title={title} description={description} canonical={path} jsonLd={jsonLd} />

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-5 pb-9 pt-7 sm:px-6 md:pb-12 md:pt-9 lg:px-10">
          <Crumbs items={crumbs} />
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-10">
            <div className="min-w-0">
              <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.14em] text-[#0D9488]">AIIMS · {place}</p>
              <h1 className="mt-2 max-w-3xl font-[Poppins] text-[28px] font-semibold leading-tight sm:text-[36px]">
                {c.shortName}: NEET {AIIMS_MCC_YEAR} MBBS cut-off and admission
              </h1>
              <p className="mt-4 max-w-3xl text-[15px] leading-7 text-slate-700">{lead}</p>
              <Byline updated={updated} />
              <VerifiedNote />
            </div>
            <aside id="counselling" aria-label={`Get admission help for ${c.shortName}`} className="mt-6 scroll-mt-24">
              <QuickLeadForm
                intent={`Medical college: ${c.shortName}`}
                formId="medical_college_profile"
                college={name}
                course="Medical"
                exam="NEET UG"
                heading={`Get MCC counselling help for ${c.shortName}`}
                subheading="A ProCounsel counsellor will call you back to plan your choices. Free, no login needed."
              />
            </aside>
          </div>
        </div>
      </section>

      <div className="mx-auto mt-8 max-w-6xl space-y-6 px-5 sm:px-6 lg:px-10">
        <Section title="Key facts">
          <KeyFacts facts={facts} />
          {open1 !== null && <Cite source={r1Source} />}
          <p className="mt-2 text-[12.5px] text-slate-500">
            "{NOT_VERIFIED}" means we have not yet checked that figure against an official document, so we do not show one.
          </p>
        </Section>

        <Section
          id="cutoff"
          title={`${c.shortName} MBBS closing ranks, NEET UG ${AIIMS_MCC_YEAR}`}
          lead={
            <>
              The highest NEET All India Rank allotted an MBBS seat at {c.shortName} in each MCC round, by category. "–" means MCC's result for that round
              lists no allotment in that category here. Each round heading links to MCC's result PDF. {NO_GUARANTEE}
            </>
          }
        >
          {tables.map((t) => (
            <div key={t.quota} className="mt-5 first:mt-0">
              <h3 className="font-[Poppins] text-[15.5px] font-semibold text-[#0E1629]">{t.quota}</h3>
              <TableWrap caption={`${c.shortName} NEET UG ${AIIMS_MCC_YEAR} MBBS closing ranks, ${t.quota}`} minWidth={Math.max(420, 160 + t.rounds.length * 110)}>
                <thead>
                  <tr>
                    <Th>Category</Th>
                    {t.rounds.map((r) => (
                      <Th key={r} className="text-right">
                        <a href={roundUrl(r) ?? undefined} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 hover:text-[#2F43F2]" data-testid="round-source">
                          {roundLabel(r)}
                          <ExternalLink className="h-3 w-3" aria-hidden />
                        </a>
                      </Th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {t.categories.map((row) => (
                    <tr key={row.category}>
                      <Td className="font-medium text-[#0E1629]">{mccCategoryLabel(row.category)}</Td>
                      {t.rounds.map((r) => (
                        <Td key={r} className="text-right tabular-nums">
                          {row.closing[r] !== undefined ? rank(row.closing[r] as number) : "–"}
                        </Td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            </div>
          ))}
          <p className="mt-3 text-[12px] leading-5 text-slate-500">
            Source: Medical Counselling Committee (MCC), NEET UG {AIIMS_MCC_YEAR} round results, MBBS · last verified{" "}
            {new Date(`${updated}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}. MCC prints the college as{" "}
            {data.mccNames.map((n) => `"${n}"`).join(", ")}.
          </p>
        </Section>

        <Section title={`How to get MBBS admission at ${c.shortName}`}>
          <Steps steps={steps} />
        </Section>

        <Section title="Plan your MCC choices">
          <LinkCards items={MEDICAL_TOOL_LINKS} />
        </Section>

        {similar.length > 0 && (
          <Section title="Compare other AIIMS">
            <LinkCards items={similar} />
          </Section>
        )}

        <Section title={`${c.shortName}: quick answers`}>
          <FaqList faqs={faqs} />
        </Section>

        <Section title="Sources">
          <p className="text-[13.5px] text-slate-600">
            Closing ranks are from the Medical Counselling Committee's NEET UG {AIIMS_MCC_YEAR} round result PDFs. Confirm on mcc.nic.in before you fill choices.
          </p>
          <ul className="mt-3 space-y-1.5 text-[13.5px]">
            {[...new Set(data.rows.map((r) => r[0]))]
              .sort((a, b) => a - b)
              .map((r) => (
                <li key={r}>
                  <a href={roundUrl(r) ?? undefined} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#2F43F2] hover:underline">
                    MCC NEET UG {AIIMS_MCC_YEAR}, {roundLabel(r)} result (PDF) <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                </li>
              ))}
          </ul>
          <p className="mt-4 text-[13.5px]">
            <Link to={MEDICAL_HUB_PATH} className="inline-flex items-center gap-1 font-semibold text-[#2F43F2] hover:underline">
              Compare every AIIMS's closing ranks <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </p>
        </Section>
      </div>
    </main>
  );
}
