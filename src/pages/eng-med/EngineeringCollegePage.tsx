import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import PageSEO from "@/components/SEO/PageSEO";
import QuickLeadForm from "@/components/leads/QuickLeadForm";
import { FaqList } from "@/components/campuses/FaqList";
import { campusFaqJsonLd } from "@/lib/campusAnswers";
import { webPageJsonLd } from "@/lib/webPageSchema";
import { absoluteUrl } from "@/lib/siteUrl.mjs";
import {
  ENGINEERING_HUB_PATH,
  IIT_INSTITUTES,
  IIT_SLUGS_WITH_CUTOFFS,
  NIT_INSTITUTES,
  engineeringCollegePath,
} from "@/lib/engMedCollegeRoutes.mjs";
import {
  JOSAA_FINAL,
  JOSAA_INSTITUTES,
  JOSAA_PREVIOUS_FINAL,
  JOSAA_ROUND1,
  JOSAA_SOURCE,
  type JosaaInstitute,
} from "@/data/josaaInstituteCutoffs";
import {
  JOSAA_CATEGORIES,
  NOT_VERIFIED,
  NO_GUARANTEE,
  engineeringFaqs,
  isPaper2Programme,
  josaaRoundLabel,
  josaaTable,
  lowestOpen,
  openClosing,
  quotaLabel,
  rank,
  sortQuotas,
  splitProgramme,
} from "@/lib/engMedColleges";
import {
  Byline,
  Cite,
  Crumbs,
  KeyFacts,
  LinkCards,
  NotVerified,
  Section,
  Steps,
  TableWrap,
  Td,
  Th,
  VerifiedNote,
  type LinkItem,
} from "@/components/eng-med/EngMedUi";

/**
 * /engineering-colleges/<slug>: an NIT's or IIT's JoSAA closing ranks, by
 * programme, quota and category, from src/data/josaaInstituteCutoffs.ts
 * (generated from JoSAA's own tables). Fees, seats, placements and rankings
 * are not in that data, so they read "Not verified yet". IITs have no ranks in
 * our data yet: their pages show the admission route only and are noindex.
 */

interface Identity {
  slug: string;
  type: "NIT" | "IIT";
  name: string;
  short: string;
  state: string;
  city: string | null;
  inst: JosaaInstitute | null;
  indexable: boolean;
}

function identify(slug: string): Identity | null {
  const nit = NIT_INSTITUTES.find((c) => c.slug === slug);
  if (nit) {
    const inst = JOSAA_INSTITUTES.find((i) => i.slug === slug) ?? null;
    if (!inst) return null;
    return { slug, type: "NIT", name: inst.institute, short: inst.short, state: inst.state, city: null, inst, indexable: true };
  }
  const iit = IIT_INSTITUTES.find((c) => c.slug === slug);
  if (iit) {
    const inst = JOSAA_INSTITUTES.find((i) => i.slug === slug) ?? null;
    return {
      slug,
      type: "IIT",
      name: iit.josaa,
      short: iit.shortName,
      state: iit.state,
      city: iit.city,
      inst,
      indexable: !!inst && IIT_SLUGS_WITH_CUTOFFS.includes(slug),
    };
  }
  return null;
}

function toolLinks(type: "NIT" | "IIT"): LinkItem[] {
  return [
    { to: "/jee-college-predictor", label: "JEE Main college predictor", detail: "NITs, IIITs and GFTIs for your rank, from JoSAA closing ranks" },
    { to: "/jee-rank-predictor", label: "JEE Main rank predictor", detail: "Your expected rank from your marks" },
    type === "IIT"
      ? { to: "/exams/jee-advanced", label: "JEE Advanced exam guide", detail: "The IIT entrance test: eligibility and pattern" }
      : { to: "/exams/jee-main", label: "JEE Main exam guide", detail: "Pattern, eligibility and colleges" },
    { to: "/jee-counselling", label: "JEE counselling", detail: "JoSAA rounds and choice filling, with a counsellor" },
    { to: "/engineering-counselling", label: "Engineering counselling", detail: "Free help choosing a college and branch" },
    { to: ENGINEERING_HUB_PATH, label: "All NIT cut-offs", detail: `JoSAA ${JOSAA_FINAL.year} closing ranks for every NIT` },
  ];
}

/**
 * Up to six other institutes of the same type, so each college page links to
 * its peers and not only to the hub: same-state institutes first, then the
 * ones whose lowest OPEN closing rank is nearest (similar competition).
 */
function similarColleges(c: Identity): LinkItem[] {
  const mine = c.inst ? lowestOpen(c.inst)?.closing ?? null : null;
  const peers = (c.type === "IIT" ? IIT_INSTITUTES : NIT_INSTITUTES)
    .filter((p) => p.slug !== c.slug)
    .map((p) => identify(p.slug))
    .filter((p): p is Identity => !!p && p.indexable)
    .map((p) => ({ p, best: p.inst ? lowestOpen(p.inst) : null }));
  const gap = (closing: number | null) => (mine === null || closing === null ? Number.MAX_SAFE_INTEGER : Math.abs(closing - mine));
  peers.sort(
    (a, b) =>
      Number(b.p.state === c.state) - Number(a.p.state === c.state) ||
      gap(a.best?.closing ?? null) - gap(b.best?.closing ?? null) ||
      a.p.short.localeCompare(b.p.short),
  );
  return peers.slice(0, 6).map(({ p, best }) => ({
    to: engineeringCollegePath(p.slug),
    label: p.short,
    detail: best ? `${p.state}. Lowest OPEN closing rank ${rank(best.closing)} (JoSAA ${JOSAA_FINAL.year})` : p.state,
  }));
}

function CutoffTable({ inst, quota, gender }: { inst: JosaaInstitute; quota: string; gender: "GN" | "F" }) {
  const rows = josaaTable(inst, inst.final, quota, gender);
  if (!rows.length) return null;
  const caption = `${inst.short} JoSAA ${JOSAA_FINAL.year} round ${JOSAA_FINAL.round} closing ranks, ${quotaLabel(quota)}, ${gender === "F" ? "female-only" : "gender-neutral"}`;
  return (
    <div className="mt-5 first:mt-0">
      <h3 className="font-[Poppins] text-[15.5px] font-semibold text-[#0E1629]">
        {quotaLabel(quota)} quota{gender === "F" ? ", female-only seats" : ""}
      </h3>
      <TableWrap caption={caption} minWidth={640}>
        <thead>
          <tr>
            <Th>Programme</Th>
            {JOSAA_CATEGORIES.map((c) => (
              <Th key={c} className="text-right">
                {c}
              </Th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ programme, cells }) => {
            const { name, detail } = splitProgramme(programme);
            return (
              <tr key={programme}>
                <Td>
                  <span className="font-medium text-[#0E1629]">{name}</span>
                  {detail && <span className="block text-[12px] text-slate-500">{detail}</span>}
                  {inst.type === "NIT" && isPaper2Programme(programme) && (
                    <span className="block text-[12px] font-medium text-amber-700">Ranks: JEE Main Paper 2</span>
                  )}
                </Td>
                {JOSAA_CATEGORIES.map((c) => (
                  <Td key={c} className="text-right tabular-nums">
                    {cells[c] !== undefined ? rank(cells[c] as number) : "–"}
                  </Td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </TableWrap>
    </div>
  );
}

export default function EngineeringCollegePage() {
  const { slug = "" } = useParams();
  const c = identify(slug);
  if (!c) return <Navigate to={ENGINEERING_HUB_PATH} replace />;

  const { inst } = c;
  const path = engineeringCollegePath(c.slug);
  const exam = c.type === "IIT" ? "JEE Advanced" : "JEE Main";
  const best = inst ? lowestOpen(inst) : null;
  const programmeCount = inst ? new Set(inst.final.map((r) => r[0])).size : 0;
  const quotas = inst ? sortQuotas(inst.final.map((r) => r[1])) : [];
  const finalLabel = josaaRoundLabel(JOSAA_FINAL.year, JOSAA_FINAL.round, true);
  const source = inst?.source ?? JOSAA_SOURCE;
  const updated = source.retrievedAt;
  const place = c.city ? `${c.city}, ${c.state}` : c.state;
  // IIEST Shibpur is in JoSAA's NIT group but is not itself an NIT.
  const isNit = c.type === "NIT" && /National Institute of Technology/i.test(c.name);
  const typeLabel = c.type === "IIT" ? "IIT" : isNit ? "NIT" : "NIT group (JoSAA)";
  const similar = similarColleges(c);

  const title = inst
    ? `${c.short} Cut-off ${JOSAA_FINAL.year}: JoSAA Closing Ranks, Admission`
    : `${c.short}: Admission through JEE Advanced and JoSAA`;
  const description = inst
    ? `${c.short} JoSAA ${JOSAA_FINAL.year} closing ranks for ${programmeCount} programmes by quota and category (final round ${JOSAA_FINAL.round}), and how to get in through ${exam} and JoSAA.`
    : `How to get into ${c.short} (${place}) through JEE Advanced and JoSAA. Closing ranks are not verified yet.`;

  const lead = inst
    ? `${c.name} admits students to ${programmeCount} JoSAA programmes on ${exam} ranks. In ${finalLabel}, the lowest OPEN gender-neutral closing rank was ${best ? `${rank(best.closing)}, for ${splitProgramme(best.programme).name} (${quotaLabel(best.quota)} quota)` : NOT_VERIFIED}.`
    : `${c.name}, in ${place}, admits undergraduate students through JoSAA on JEE Advanced ranks. We have not yet checked its JoSAA closing ranks against the official tables, so this page shows the admission route and marks the ranks "${NOT_VERIFIED}".`;

  const facts = [
    {
      label: "Institute type",
      value: c.type === "IIT" ? "Indian Institute of Technology (IIT)" : isNit ? "National Institute of Technology (NIT)" : "Listed by JoSAA with the NITs",
    },
    { label: "State", value: c.state },
    { label: "Admission", value: `${exam} rank, through JoSAA counselling` },
    { label: `Programmes in JoSAA ${JOSAA_FINAL.year}`, value: inst ? String(programmeCount) : null },
    {
      label: `Lowest OPEN closing rank, ${finalLabel}`,
      value: best ? `${rank(best.closing)} (${splitProgramme(best.programme).name}, ${quotaLabel(best.quota)})` : null,
    },
    ...(c.type === "NIT" && inst?.homeStates.length ? [{ label: "Home State quota for", value: inst.homeStates.join(", ") }] : []),
    { label: "Seats per programme", value: null },
    { label: "Fees", value: null },
    { label: "Placements", value: null },
    { label: "NIRF ranking", value: null },
  ];

  const steps =
    c.type === "IIT"
      ? [
          "Take JEE Main Paper 1 and qualify for JEE Advanced.",
          "Take JEE Advanced. IIT seats are allotted on your JEE Advanced rank (common rank list for OPEN seats, category rank for reserved seats).",
          `Register for JoSAA counselling and fill your choices: add ${c.short}'s programmes in the order you prefer them.`,
          "JoSAA allots seats round by round on your rank, category and choices. Accept the seat, pay the seat acceptance fee and upload documents, then choose freeze, float or slide for later rounds.",
          "Report to the institute with your documents when JoSAA asks.",
        ]
      : [
          "Take JEE Main Paper 1. NIT seats are allotted on your JEE Main rank (common rank list for OPEN seats, category rank for reserved seats).",
          `Register for JoSAA counselling and fill your choices: add ${c.short}'s programmes in the order you prefer them, for your quota (Home State if you passed Class 12 in ${inst?.homeStates.join(" or ") || "its home state"}, Other State otherwise).`,
          "JoSAA allots seats round by round on your rank, category, quota and choices. Accept the seat, pay the seat acceptance fee and upload documents, then choose freeze, float or slide for later rounds.",
          "Seats still vacant after the last JoSAA round are offered in the CSAB special rounds.",
          "Report to the institute with your documents when asked.",
        ];

  const faqs = engineeringFaqs({ short: c.short, type: c.type, homeStates: inst?.homeStates ?? [], inst, finalYear: JOSAA_FINAL.year, finalRound: JOSAA_FINAL.round });

  const crumbs = [{ name: "Home", to: "/" }, { name: "Engineering colleges", to: ENGINEERING_HUB_PATH }, { name: c.short }];
  const jsonLd = [
    campusFaqJsonLd(faqs),
    ...webPageJsonLd({
      name: title,
      description,
      path,
      crumbs: [{ name: "Engineering colleges", path: ENGINEERING_HUB_PATH }, { name: c.short }],
      dateModified: updated,
    }),
    {
      "@context": "https://schema.org",
      "@type": "CollegeOrUniversity",
      name: c.name,
      alternateName: c.short,
      address: { "@type": "PostalAddress", ...(c.city ? { addressLocality: c.city } : {}), addressRegion: c.state, addressCountry: "IN" },
      mainEntityOfPage: absoluteUrl(path),
    },
  ];

  const trend = inst
    ? sortQuotas(inst.final.map((r) => r[1])).flatMap((q) =>
        [...new Set(inst.final.filter((r) => r[1] === q && r[2] === "OPEN" && r[3] === "GN").map((r) => r[0]))].map((p) => ({
          programme: p,
          quota: q,
          previous: JOSAA_PREVIOUS_FINAL ? openClosing(inst.previousFinal, p, q) : null,
          first: JOSAA_ROUND1 ? openClosing(inst.round1, p, q) : null,
          final: openClosing(inst.final, p, q) as number,
        })),
      )
    : [];

  return (
    <main className="min-h-screen bg-[#F4F6FC] pb-16 text-[#0E1629]">
      <PageSEO title={title} description={description} canonical={path} jsonLd={jsonLd} noIndex={!c.indexable} />

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-5 pb-9 pt-7 sm:px-6 md:pb-12 md:pt-9 lg:px-10">
          <Crumbs items={crumbs} />
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-10">
            <div className="min-w-0">
              <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.14em] text-[#2F43F2]">
                {typeLabel} · {place}
              </p>
              <h1 className="mt-2 max-w-3xl font-[Poppins] text-[28px] font-semibold leading-tight sm:text-[36px]">
                {inst ? `${c.short}: JoSAA ${JOSAA_FINAL.year} cut-off and admission` : `${c.short}: admission through JEE Advanced and JoSAA`}
              </h1>
              <p className="mt-4 max-w-3xl text-[15px] leading-7 text-slate-700">{lead}</p>
              <Byline updated={updated} />
              <VerifiedNote />
            </div>
            <aside id="counselling" aria-label={`Get admission help for ${c.short}`} className="mt-6 scroll-mt-24">
              <QuickLeadForm
                intent={`Engineering college: ${c.short}`}
                formId="engineering_college_profile"
                college={c.name}
                course="Engineering"
                exam={exam}
                heading={`Get JoSAA help for ${c.short}`}
                subheading="A ProCounsel counsellor will call you back to plan your choices. Free, no login needed."
              />
            </aside>
          </div>
        </div>
      </section>

      <div className="mx-auto mt-8 max-w-6xl space-y-6 px-5 sm:px-6 lg:px-10">
        <Section title="Key facts">
          <KeyFacts facts={facts} />
          {inst && <Cite source={{ ...source, title: `${source.title}: ${finalLabel}` }} />}
          <p className="mt-2 text-[12.5px] text-slate-500">
            "{NOT_VERIFIED}" means we have not yet checked that figure against an official document, so we do not show one.
          </p>
        </Section>

        <Section
          id="cutoff"
          title={`${c.short} closing ranks: ${finalLabel}`}
          lead={
            inst ? (
              <>
                The last rank that got a seat, by programme and category. OPEN ranks are {exam} common rank list (CRL) ranks; EWS, OBC-NCL, SC and ST
                ranks are category ranks.{c.type === "NIT" && " B.Arch and B.Planning seats are allotted on JEE Main Paper 2 ranks, so compare those with your Paper 2 rank."} "–"
                means JoSAA lists no closing rank for that seat. {NO_GUARANTEE}
              </>
            ) : undefined
          }
        >
          {inst ? (
            <>
              {quotas.map((q) => (
                <CutoffTable key={q} inst={inst} quota={q} gender="GN" />
              ))}
              {inst.final.some((r) => r[3] === "F") && (
                <details className="mt-6 rounded-xl border border-slate-200 p-4">
                  <summary className="cursor-pointer font-[Poppins] text-[14.5px] font-semibold text-[#2F43F2]">Female-only (supernumerary) seats</summary>
                  {quotas.map((q) => (
                    <CutoffTable key={q} inst={inst} quota={q} gender="F" />
                  ))}
                </details>
              )}
              <Cite source={{ ...source, title: `${source.title}: ${finalLabel}` }} />
            </>
          ) : (
            <p className="text-[14.5px] leading-7 text-slate-700">
              <NotVerified>
                {NOT_VERIFIED}: we have not added {c.short}'s JoSAA closing ranks. They will appear here once checked against JoSAA's published tables.
              </NotVerified>
            </p>
          )}
        </Section>

        {inst && trend.some((t) => t.previous !== null || t.first !== null) && (JOSAA_ROUND1 || JOSAA_PREVIOUS_FINAL) && (
          <Section
            title="How the OPEN closing rank moved"
            lead={`OPEN gender-neutral closing ranks${JOSAA_PREVIOUS_FINAL ? ` in JoSAA ${JOSAA_PREVIOUS_FINAL.year}'s final round` : ""}${JOSAA_ROUND1 ? `, in ${JOSAA_FINAL.year} round ${JOSAA_ROUND1.round}` : ""} and in ${JOSAA_FINAL.year}'s final round. Ranks usually rise from round to round as seats are vacated and re-allotted.`}
          >
            <TableWrap caption={`${c.short} OPEN closing ranks by round`} minWidth={600}>
              <thead>
                <tr>
                  <Th>Programme</Th>
                  <Th>Quota</Th>
                  {JOSAA_PREVIOUS_FINAL && <Th className="text-right">{`${JOSAA_PREVIOUS_FINAL.year}, round ${JOSAA_PREVIOUS_FINAL.round} (final)`}</Th>}
                  {JOSAA_ROUND1 && <Th className="text-right">{`${JOSAA_FINAL.year}, round ${JOSAA_ROUND1.round}`}</Th>}
                  <Th className="text-right">{`${JOSAA_FINAL.year}, round ${JOSAA_FINAL.round} (final)`}</Th>
                </tr>
              </thead>
              <tbody>
                {trend.map((t) => (
                  <tr key={`${t.programme}-${t.quota}`}>
                    <Td>
                      {splitProgramme(inst.programmes[t.programme]).name}
                      {inst.type === "NIT" && isPaper2Programme(inst.programmes[t.programme]) && (
                        <span className="block text-[12px] font-medium text-amber-700">Ranks: JEE Main Paper 2</span>
                      )}
                    </Td>
                    <Td>{t.quota}</Td>
                    {JOSAA_PREVIOUS_FINAL && <Td className="text-right tabular-nums">{t.previous !== null ? rank(t.previous) : "–"}</Td>}
                    {JOSAA_ROUND1 && <Td className="text-right tabular-nums">{t.first !== null ? rank(t.first) : "–"}</Td>}
                    <Td className="text-right tabular-nums">{rank(t.final)}</Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <Cite source={JOSAA_SOURCE} />
          </Section>
        )}

        <Section title={`How to get into ${c.short}`}>
          <Steps steps={steps} />
        </Section>

        <Section title="Plan your JoSAA choices">
          <LinkCards items={toolLinks(c.type)} />
        </Section>

        {similar.length > 0 && (
          <Section title={`Compare similar ${c.type === "IIT" ? "IITs" : "NITs"}`}>
            <LinkCards items={similar} />
          </Section>
        )}

        <Section title={`${c.short}: quick answers`}>
          <FaqList faqs={faqs} />
        </Section>

        <Section title="Sources">
          <p className="text-[13.5px] text-slate-600">
            {inst?.source
              ? `Closing ranks are JoSAA's own table for the IITs and IISc (${finalLabel}): JEE Advanced ranks, All India quota. Seats on the separate preparatory-course rank list are left out. Programme names and durations are as JoSAA lists them. Confirm on the official site before you fill choices.`
              : inst
              ? `Closing ranks are JoSAA's own opening and closing rank tables (${finalLabel}${JOSAA_ROUND1 ? `; round ${JOSAA_ROUND1.round}` : ""}${JOSAA_PREVIOUS_FINAL ? `; ${JOSAA_PREVIOUS_FINAL.year} round ${JOSAA_PREVIOUS_FINAL.round}` : ""}). Programme names and durations are as JoSAA lists them. Confirm on the official site before you fill choices.`
              : "Admission steps follow JoSAA's published process. Confirm dates and rules on the official site."}
          </p>
          <Cite source={source} />
          <p className="mt-4 text-[13.5px]">
            <Link to={ENGINEERING_HUB_PATH} className="inline-flex items-center gap-1 font-semibold text-[#2F43F2] hover:underline">
              Compare every NIT's closing ranks <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </p>
        </Section>
      </div>
    </main>
  );
}
