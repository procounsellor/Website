import type { CatCutoffRecord, ExamCutoff, MbaCollege } from "@/data/mbaSnapshotTypes";
import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";
import { ADMISSION_YEAR } from "@/lib/admissionYear";
import { BUILD_DATE } from "@/lib/clientReady";
import { isPast } from "@/lib/mbaDeadlines";
import {
  INSTITUTES_ON_LATEST_BATCH,
  INSTITUTES_WITH_LATEST_POLICY,
  LATEST_POLICY_SETS_NO_MINIMUM,
  NIRF,
  describeMinimum,
  flagship,
  formatDay,
  formatDuration,
  formatInr,
  formatLakh,
  isPublished,
  nirfFor,
  previousHeldBatch,
  programsWithCutoffs,
  seatSummary,
  setsNoMinimum,
  thresholdRows,
  type Faq,
} from "@/lib/mbaPublic";
import { MBA_EXAMS, PHASE1_PERCENTILES, percentilePath } from "@/lib/mbaRoutes.mjs";

/**
 * Wording helpers and the FAQ builder shared by an MBA college's profile page
 * and its tab pages (fees, cut-off, placements, admission). Moved unchanged
 * from CollegeProfile.tsx.
 */

export const examShort = (id: string) => MBA_EXAMS.find((e) => e.id === id)?.short ?? id.toUpperCase();
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "CAP Round I": a closing figure is one round's, and later rounds can close lower. */
export const capRound = (r: Pick<ExamCutoff, "notes" | "category">): string | null =>
  `${r.notes ?? ""} ${r.category}`.match(/CAP Round[ -](?:I{1,3}|IV|\d)\b/i)?.[0] ?? null;

/** The percentile page whose band holds this General overall minimum. */
export function bandFor(overall: number | null): number | null {
  if (overall === null) return null;
  const bands = [...PHASE1_PERCENTILES].sort((a, b) => a - b).filter((p) => isPublished(percentilePath(p)));
  return bands.find((p) => p >= overall) ?? null;
}

/** The admission batch CAT 2026 scores are used for. */
const CAT_2026_BATCH = 2027;

/** The CAT a policy batch used: "2026-28" admits on CAT 2025. Null for another kind of batch label. */
export const catYearOf = (batch: string | null | undefined): number | null => {
  const m = /^(20\d{2})-/.exec(batch ?? "");
  return m ? Number(m[1]) - 1 : null;
};

/**
 * One sentence for a minimum that is not for CAT 2026 yet, so a page titled
 * "for CAT 2026" never passes last cycle's figure off as this one's. Null when
 * the figure is already this cycle's.
 */
export function lastCycleNote(inst: Pick<MbaCollege, "slug" | "shortName" | "group">, batch: string | null | undefined): string | null {
  const cat = catYearOf(batch);
  if (cat === null || cat >= CAT_2026_BATCH - 1) return null;
  if (LATEST_POLICY_SETS_NO_MINIMUM.some((i) => i.slug === inst.slug))
    return `These are the cut-offs it applied to CAT ${cat}: its 2027-29 policy is out but sets no CAT 2026 minimums.`;
  if (inst.group === "IIM" && INSTITUTES_WITH_LATEST_POLICY.some((i) => i.slug === inst.slug) && !INSTITUTES_ON_LATEST_BATCH.some((i) => i.slug === inst.slug))
    return `That is last cycle's figure (CAT ${cat}); its 2027-29 policy is out, but its CAT 2026 minimums are not published yet.`;
  if (inst.group === "IIM" && !INSTITUTES_WITH_LATEST_POLICY.some((i) => i.slug === inst.slug)) {
    // The day the IIM's admissions page was last checked for a newer policy (its shortlisting record).
    const checked = formatDay((MBA_SNAPSHOT.composite ?? []).find((c) => c.slug === inst.slug)?.source.retrievedAt);
    return `That is last cycle's figure (CAT ${cat}); its 2027-29 policy for CAT 2026 was not out when we last checked${checked ? ` on ${checked}` : ""}.`;
  }
  return `That is last cycle's figure (CAT ${cat}); the one for CAT 2026 can change.`;
}

/**
 * For an institute whose latest policy sets no CAT percentile minimum (IIM Bangalore 2027-29): that policy's
 * own note on what applies instead, then (withLastYear) last batch's General, non-PwD figure as last year's. Null for every
 * other institute. The note is written for students (POST /eligibility returns it too); "(not checked here)"
 * is about the eligibility check, so a page drops it.
 */
export function noMinimumSentence(inst: MbaCollege, withLastYear = true): string | null {
  const code = programsWithCutoffs(inst)[0];
  const general = code ? thresholdRows(inst, "General", false)[0] : undefined;
  if (!general || !setsNoMinimum(general.records)) return null;
  const note = general.records.find((r) => r.notes)?.notes?.replace(/\s*\(not checked here\)/g, "") ?? null;
  const lead = note ? sentence(note) : `${inst.shortName}'s ${general.policyBatch} admission policy sets no minimum CAT percentile.`;
  if (!withLastYear) return lead;
  const prevBatch = previousHeldBatch(inst, code);
  const prev = prevBatch ? thresholdRows(inst, "General", false, prevBatch)[0] : undefined;
  const prevText = prev && prev.records.length ? describeMinimum(prev.records) : null;
  const cat = catYearOf(prevBatch);
  return prevText
    ? `${lead} For reference, the cut-offs it applied to CAT ${cat} (batch ${prevBatch}) were ${prevText} for General, non-PwD candidates.`
    : lead;
}

/** "₹2.04 L", "₹23.5 L": a fee short enough for a search-result title. */
export function shortLakh(value: number): string {
  if (value < 100000) return `₹${value.toLocaleString("en-IN")}`;
  const lakh = value / 100000;
  return `₹${Number(lakh.toFixed(lakh < 10 ? 2 : 1)).toString()} L`;
}

export interface TitleFacts {
  /** Flagship programme's total fee in rupees. */
  fee?: number | null;
  /** General, non-PwD minimum overall CAT percentile. */
  catMin?: number | null;
  /** IIMs publish a minimum, not the percentile their calls close at, so they get "Min CAT". */
  isIim?: boolean;
}

/**
 * The longest title that fits a SERP (≤ 47 characters + " | ProCounsel").
 * Students search "<college> fees" and "<college> cut off": when the official
 * figures exist, the title answers with the numbers themselves.
 */
export function profileTitle(short: string, acceptsCat: boolean, facts: TitleFacts = {}): string {
  const fee = facts.fee ? shortLakh(facts.fee) : null;
  // Only a real overall percentile minimum (some records hold other scales).
  const min = acceptsCat && typeof facts.catMin === "number" && facts.catMin >= 30 && facts.catMin <= 100 ? facts.catMin : null;
  const cut = min === null ? null : facts.isIim ? `Min CAT ${min}%ile` : `CAT Cut-off ${min}`;
  const withNumbers = [
    ...(fee && cut ? [`${short}: Fees ${fee}, ${cut} (2027)`, `${short}: Fees ${fee}, ${cut}`, `${short} Fees ${fee}, ${cut}`] : []),
    ...(fee ? [`${short}: Fees ${fee}, Admission 2027`, `${short} Fees ${fee} & Placements`, `${short} Fees ${fee}`] : []),
    ...(cut ? [`${short}: ${cut}, Fees 2027`, `${short} ${cut}`] : []),
  ];
  const fitting = withNumbers.find((t) => t.length <= 47);
  if (fitting) return fitting;
  // The year and the words students search ("admission 2027", "cut-off", "fees") first.
  const options = acceptsCat
    ? [
        `${short}: Admission 2027, Cut-off, Fees, Placements`,
        `${short} 2027: Cut-off, Fees & Placements`,
        `${short} Cut-off, Fees & Placements`,
        `${short} Cut-off & Fees`,
        `${short} Fees & Placements`,
        short,
      ]
    : [
        `${short}: Admission 2027, Fees, Placements`,
        `${short} Admission 2027, Fees & Placements`,
        `${short} Admission, Fees & Placements`,
        `${short} Fees & Placements`,
        `${short} Admission & Fees`,
        short,
      ];
  return options.find((t) => t.length <= 47) ?? short;
}

/** Approval and accreditation facts (approvalFacts in the research data), in data order. */
export const APPROVAL_LABEL = /^(AICTE approval|University status|University accreditation|Approvals|Accreditation|NBA accreditation|NAAC|Registration)/i;

/** "MBA", "PGDM", "PGPM" or "PG Diploma": what the programmes are called, for the meta description. */
export function degreeKind(name: string): string | null {
  if (/\bPGDM\b|Post Graduate Diploma in Management/i.test(name)) return "PGDM";
  if (/\bPGPM\b|Post Graduate Program(me)? in Management/i.test(name)) return "PGPM";
  if (/\bMBA\b|Master of Business Administration/i.test(name)) return "MBA";
  if (/\bMMS\b/i.test(name)) return "MMS";
  if (/\bPG (Diploma|Certificate|Programme)\b|\bPGD\b|\bPGC\b/i.test(name)) return "PG Diploma";
  return null;
}

export function degreeKinds(inst: MbaCollege): string {
  const kinds = new Set(inst.programs.map((p) => degreeKind(p.name)).filter((k): k is string => k !== null));
  return kinds.size ? [...kinds].join("/") : "MBA";
}

/**
 * How copy names a programme: the IIMs' own codes (PGP, MBA-PGP) are what
 * students search for; elsewhere our generated codes ("P1", "PGDM-GEN") are
 * internal, so the degree is named instead.
 */
export function programmeLabel(inst: MbaCollege, p: { code: string; name: string } | undefined): string {
  if (!p) return "MBA";
  if (inst.group === "IIM") return p.code;
  return degreeKind(p.name) ?? "programme";
}

/** "22 Dec 2026", or "Dec 2026" when the institute publishes only the month. */
export function dayOrMonth(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDay(value);
  const [y, m] = value.split("-").map(Number);
  return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${y}`;
}

/** Has an application deadline (a day, or a month when that is all the institute gives) passed? */
export const deadlinePassed = (value: string, today: string = BUILD_DATE): boolean =>
  isPast({ date: value, precision: value.length === 10 ? "day" : "month" }, today);

/**
 * A deadline from before the 2027 intake's applications opened (they start in
 * July 2026): the institute has not published this cycle's dates, so it must
 * never be called the 2027 deadline.
 */
export const isLastCycleDeadline = (value: string): boolean => value < `${ADMISSION_YEAR - 1}-07`;

/** "IIEST ... has not published its 2027 application dates yet. Last cycle's deadline was 30 Mar 2026." */
export const lastCycleDeadlineText = (shortName: string, value: string): string =>
  `${shortName} has not published its ${ADMISSION_YEAR} application dates yet; last cycle's deadline was ${dayOrMonth(value)}.`;

export function sentence(text: string): string {
  const t = text.trim();
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

/** "CAT, XAT and MAT" (or "CAT, XAT or MAT"). */
export function listJoin(items: string[], conjunction: "and" | "or" = "and"): string {
  return items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} ${conjunction} ${items[items.length - 1]}`;
}

export function buildFaqs(inst: MbaCollege, isPartner = false): Faq[] {
  const main = flagship(inst);
  const general = programsWithCutoffs(inst).length ? thresholdRows(inst, "General", false)[0] : undefined;
  const generalText = general && general.records.length ? describeMinimum(general.records) : null;
  const cycle = generalText ? lastCycleNote(inst, general!.policyBatch) : null;
  const nirf = nirfFor(inst);
  const faqs: Faq[] = [];
  const noMinimum = noMinimumSentence(inst);
  if (noMinimum) {
    faqs.push({
      q: `What is the minimum CAT percentile for ${inst.shortName}?`,
      a: `${noMinimum} The percentile actually needed for an interview call is usually much higher.`,
    });
  } else if (generalText) {
    faqs.push({
      q: `What is the minimum CAT percentile for ${inst.shortName}?`,
      a: `For a General, non-PwD candidate, ${inst.shortName}'s ${general!.policyBatch} admission policy sets a minimum of ${generalText}.${cycle ? ` ${cycle}` : ""} This is the threshold to be considered at the first shortlisting stage, not the percentile at which interview calls close, which is usually higher.`,
    });
  } else if (inst.cutoffNotes) {
    faqs.push({ q: `What is the minimum CAT percentile for ${inst.shortName}?`, a: inst.cutoffNotes });
  }
  if (inst.acceptedExams.length) {
    faqs.push({
      q: `Which entrance exams does ${inst.shortName} accept?`,
      a: `${inst.shortName}'s official admission documents list ${listJoin(inst.acceptedExams.map(examShort))} for its ${programmeLabel(inst, main)} admissions. Check the current year's admission policy before applying, as accepted exams can change.`,
    });
  }
  if (main?.feeTotal) {
    faqs.push({
      q: `What is the fee for the ${programmeLabel(inst, main)} at ${inst.shortName}?`,
      a: `${inst.shortName} states a total programme fee of ${formatInr(main.feeTotal)} (${formatLakh(main.feeTotal)})${
        inst.programs.length > 1 ? ` for its ${main.name}` : ""
      }.${main.feeNote ? ` ${main.feeNote}` : ""}`,
    });
  }
  if (inst.programs.length > 1) {
    const list = inst.programs.map((p) => {
      const dur = formatDuration(p.durationYears);
      return dur ? `${p.name} (${dur})` : p.name;
    });
    faqs.push({
      q: `Which programmes does ${inst.shortName} offer?`,
      a: `${inst.shortName}'s official documents list ${inst.programs.length} programmes: ${list.join("; ")}. Fees, seats and outcomes for each are in the table on this page.`,
    });
  }
  const seats = seatSummary(inst);
  if (seats) {
    const seated = seats.programmes;
    faqs.push({
      q: `How many seats does ${inst.shortName} have?`,
      a: !seats.perProgramme
        ? `${inst.shortName} does not publish a seat count for each programme. In the data it submitted to NIRF, its sanctioned intake was ${seats.seats} seats for all its 2-year postgraduate programmes combined, not only the ${seated[0].name}.`
        : seated.length === 1
          ? `${inst.shortName} publishes an intake of ${seats.seats} seats for its ${seated[0].name}.`
          : `${inst.shortName} publishes ${seats.seats} seats across ${seated.length} programmes: ${seated.map((p) => `${p.name}, ${p.intake}`).join("; ")}.`,
    });
  }
  if (inst.selectionProcess.length) {
    const stages = inst.selectionProcess.map((s) => `${s.name}${s.weightage ? ` (${s.weightage})` : ""}`);
    faqs.push({
      q: `What is the admission process at ${inst.shortName}?`,
      a: `As ${inst.shortName} publishes it, selection runs in ${stages.length} ${stages.length === 1 ? "step" : "steps"}: ${stages
        .map((s, i) => `${i + 1}. ${s}`)
        .join("; ")}.`,
    });
  }
  const kd = inst.keyDates;
  if (kd && (kd.applicationDeadline || kd.applicationOpens)) {
    const inOrOn = (v: string) => (v.length === 10 ? "on" : "in");
    const closed = !!kd.applicationDeadline && deadlinePassed(kd.applicationDeadline);
    const opened = !!kd.applicationOpens && (closed || kd.applicationOpens <= BUILD_DATE.slice(0, kd.applicationOpens.length));
    const parts = [
      kd.applicationOpens ? `applications ${opened ? "opened" : "open"} ${inOrOn(kd.applicationOpens)} ${dayOrMonth(kd.applicationOpens)}` : null,
      kd.applicationDeadline ? `the last date to apply ${closed ? "was" : "is"} ${dayOrMonth(kd.applicationDeadline)}` : null,
    ].filter(Boolean);
    faqs.push({
      q: `What is the last date to apply to ${inst.shortName}?`,
      a: kd.applicationDeadline && isLastCycleDeadline(kd.applicationDeadline)
        ? `${lastCycleDeadlineText(inst.shortName, kd.applicationDeadline)} Check the official site for the new dates.`
        : `According to ${inst.shortName}'s admission page, ${parts.join(" and ")}${kd.tentative ? " (tentative)" : ""}. ${
        closed ? "That date has passed. " : ""
      }Institutes can extend or add rounds, so confirm on the official site.`,
    });
  }
  const approvals = inst.facts.filter((f) => APPROVAL_LABEL.test(f.label));
  if (approvals.length) {
    const aicte = approvals.find((f) => /^AICTE approval/i.test(f.label));
    const rest = approvals.filter((f) => f !== aicte);
    faqs.push({
      q: aicte ? `Is ${inst.shortName} approved by AICTE?` : `What approvals and accreditation does ${inst.shortName} have?`,
      a: [
        aicte ? sentence(aicte.value) : null,
        aicte?.note ? sentence(aicte.note) : null,
        ...rest.map((f) => `${f.label}: ${sentence(f.value)}${f.note ? ` ${sentence(f.note)}` : ""}`),
      ]
        .filter(Boolean)
        .join(" "),
    });
  }
  if (main?.medianSalary) {
    faqs.push({
      q: `What is the median salary at ${inst.shortName}?`,
      a: `${formatInr(main.medianSalary)} per year${main.medianSalaryYear ? ` for the ${main.medianSalaryYear} graduating class` : ""}, from the institute's official report. Past placements do not guarantee future outcomes.`,
    });
  }
  if (nirf && NIRF) {
    faqs.push({
      q: `What is ${inst.shortName}'s NIRF ranking?`,
      a: `${inst.shortName} is ranked ${nirf.rank} in the NIRF ${NIRF.year} Management ranking (${NIRF.edition ?? "India Rankings"}, Ministry of Education)${nirf.score !== null ? ` with a score of ${nirf.score} out of 100` : ""}.`,
    });
  }
  if (isPartner) {
    faqs.push({
      q: `Can ProCounsel help me apply to ${inst.shortName}?`,
      a: `Yes. ${inst.shortName} is a ProCounsel partner institute. A ProCounsel counsellor can check your eligibility, help you choose a programme and guide you through the application and selection rounds. Leave your number on this page and a counsellor will call you.`,
    });
  }
  return faqs;
}


/**
 * The institute's (or exam body's) own brochure among the page's sources: a
 * prospectus, brochure, information bulletin or booklet first, then an
 * admission policy. Null when the data has none, so no Brochure button shows.
 * We only ever link to the official document; we never host it.
 */
export function officialBrochure<T extends { title: string; url: string }>(sources: readonly T[]): T | null {
  const withUrl = sources.filter((s) => /^https?:\/\//.test(s.url));
  return (
    withUrl.find((s) => /prospectus|brochure|bulletin|information booklet/i.test(s.title)) ??
    withUrl.find((s) => /admission policy/i.test(s.title)) ??
    null
  );
}

/** The latest batch of a college's published CAT cut-offs (cat-cutoffs/), as the source states them. */
export function publishedCatCutoffs(slug: string): CatCutoffRecord[] {
  const records = MBA_SNAPSHOT.catCutoffs.filter((s) => s.profileSlug === slug).flatMap((s) => s.records);
  if (!records.length) return [];
  const latest = records.map((r) => r.label).sort().pop()!;
  return records.filter((r) => r.label === latest);
}

/**
 * Tab row: one line that scrolls sideways on phones (the right edge fades, so
 * it reads as scrollable); wraps onto a second line on wider screens.
 */
export const TAB_ROW =
  "-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_85%,transparent)] md:flex-wrap md:overflow-visible md:[mask-image:none]";
