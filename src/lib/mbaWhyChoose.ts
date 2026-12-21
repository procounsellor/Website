import type { OfficialSource, ProgramDetail } from "@/api/mba";
import type { MbaCollege, NirfRanking, NirfRow, SpecialisationListing } from "@/data/mbaSnapshotTypes";
import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";
import { NIRF, flagship, formatInr, isCombinedIntake, nirfFor } from "@/lib/mbaPublic";
import { listJoin, programmeLabel } from "@/lib/mbaCollegeText";
import { MBA_EXAMS, MBA_SPECIALISATIONS } from "@/lib/mbaRoutes.mjs";

/**
 * "Why should you choose <college>?" on an MBA college profile: a short list of
 * facts, each from one official document. A bullet exists only when both its
 * figure and that document are in the snapshot; nothing is inferred, ranked or
 * praised beyond what the source states.
 */

export interface WhyChooseBullet {
  id: "nirf" | "salary" | "fee" | "intake" | "exams" | "specialisations";
  text: string;
  source: OfficialSource;
}

/** The section renders only with at least this many bullets. */
export const MIN_WHY_CHOOSE_BULLETS = 2;

/** What the bullets read besides the college itself (swappable in tests). */
export interface WhyChooseContext {
  nirf: NirfRanking | null;
  nirfRow: (college: MbaCollege) => NirfRow | null;
  listings: readonly SpecialisationListing[];
}

const SNAPSHOT_CONTEXT: WhyChooseContext = {
  nirf: NIRF,
  nirfRow: nirfFor,
  listings: MBA_SNAPSHOT.specialisationListings ?? [],
};

/**
 * Whether the figure in `medianSalary` is a median. The field is the median by
 * contract, but a research note that calls the figure an average (or mean) and
 * never says median wins: an average is never presented as a median.
 */
export function salaryKind(p: Pick<ProgramDetail, "salaryNote">): "median" | "average" {
  const note = p.salaryNote ?? "";
  if (/\bmedian\b/i.test(note)) return "median";
  if (/\b(average|mean)\b/i.test(note)) return "average";
  return "median";
}

/** How the bullets name the flagship programme: the IIM's code, the degree, or its full name. */
function programmeName(inst: MbaCollege, p: ProgramDetail): string {
  const label = programmeLabel(inst, p);
  return label === "programme" ? p.name : label;
}

const examName = (id: string): string | null => MBA_EXAMS.find((e) => e.id === id)?.short ?? null;
const specName = (slug: string): string | null => MBA_SPECIALISATIONS.find((s) => s.slug === slug)?.name ?? null;

function specialisationBullet(inst: MbaCollege, listings: readonly SpecialisationListing[]): WhyChooseBullet | null {
  // One bullet, one document: group this college's listings by source and basis, keep the largest group.
  const groups = new Map<string, SpecialisationListing[]>();
  for (const l of listings) {
    if (l.profileSlug !== inst.slug || !l.source?.url || !specName(l.spec)) continue;
    const key = `${l.source.url}\u0000${l.basis ?? ""}`;
    groups.set(key, [...(groups.get(key) ?? []), l]);
  }
  const best = [...groups.values()].sort((a, b) => b.length - a.length)[0];
  if (!best) return null;
  const names = [...new Set(best.map((l) => specName(l.spec)!))];
  const programme = best[0].programme;
  const basis = (best[0].basis ?? "").toLowerCase();
  let text: string;
  if (basis.includes("dedicated")) {
    text = programme
      ? `Runs a separate programme in ${listJoin(names)}: ${programme}.`
      : `Runs a separate programme in ${listJoin(names)}.`;
  } else if (basis.includes("elective")) {
    text = `Offers ${listJoin(names)} as ${names.length > 1 ? "elective areas" : "an elective area"}${programme ? ` in its ${programme}` : ""}.`;
  } else {
    text = `Lists ${listJoin(names)} as ${names.length > 1 ? "specialisations" : "a specialisation"}${programme ? ` in its ${programme}` : ""}.`;
  }
  return { id: "specialisations", text, source: best[0].source };
}

/** The sourced facts for the "Why should you choose" section, in display order. */
export function whyChooseBullets(inst: MbaCollege, ctx: WhyChooseContext = SNAPSHOT_CONTEXT): WhyChooseBullet[] {
  const bullets: WhyChooseBullet[] = [];
  const main = flagship(inst);

  const nirf = ctx.nirfRow(inst);
  if (nirf && ctx.nirf?.year && ctx.nirf.source?.url) {
    bullets.push({
      id: "nirf",
      text: `Ranked ${nirf.rank} in the NIRF ${ctx.nirf.year} Management ranking.`,
      source: ctx.nirf.source,
    });
  }

  if (main?.medianSalary && main.medianSalaryYear && main.salarySource) {
    bullets.push({
      id: "salary",
      text: `Reported ${salaryKind(main)} salary for the ${main.medianSalaryYear} graduating class: ${formatInr(main.medianSalary)} a year.`,
      source: main.salarySource,
    });
  }

  if (main?.feeTotal && main.feeSource) {
    const year = main.feeSource.year ? ` (per a ${main.feeSource.year} official document)` : "";
    bullets.push({
      id: "fee",
      text: `Total fee for the ${programmeName(inst, main)}: ${formatInr(main.feeTotal)} for the whole programme${year}.`,
      source: main.feeSource,
    });
  }

  if (main?.intake && main.intakeSource) {
    bullets.push({
      id: "intake",
      text: isCombinedIntake(main)
        ? `Intake of ${main.intake} seats across all its two-year PG programmes combined.`
        : `Intake of ${main.intake} seats in the ${programmeName(inst, main)}.`,
      source: main.intakeSource,
    });
  }

  const exams = [...new Set(inst.acceptedExams.map(examName).filter((n): n is string => n !== null))];
  if (exams.length && inst.acceptedExamsSource) {
    bullets.push({
      id: "exams",
      text: `Accepts ${listJoin(exams, "or")} scores for admission.`,
      source: inst.acceptedExamsSource,
    });
  }

  const spec = specialisationBullet(inst, ctx.listings);
  if (spec) bullets.push(spec);

  return bullets;
}

/** The bullets to show, or none when there are too few to make a section. */
export function whyChooseSection(inst: MbaCollege, ctx?: WhyChooseContext): WhyChooseBullet[] {
  const bullets = whyChooseBullets(inst, ctx);
  return bullets.length >= MIN_WHY_CHOOSE_BULLETS ? bullets : [];
}
