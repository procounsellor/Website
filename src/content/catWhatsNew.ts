import type { Source } from "@/api/mba";
import { MBA_SNAPSHOT } from "@/data/mbaSnapshot";
import {
  CAT_2026_DATES,
  CAT_2026_OBJECTION_WINDOW,
  CAT_2026_WEBSITE,
  FINAL_KEY_SEEN_ON,
  RESULT_DECLARED_ON,
  catPhase,
  catResultSentence,
  finalKeyOut,
} from "@/lib/catSeason";
import { CAT_2026_KEY_DATES, CAT_PATTERN_PATH, LATEST_POLICY_BATCH, PREVIOUS_POLICY_BATCH, catYearForBatch, isPublished, joinNames } from "@/lib/mbaPublic";
import { MBA_PATHS } from "@/lib/mbaRoutes.mjs";
import { XAT_ANSWER_KEY_PATH } from "@/lib/xatRoutes.mjs";
import { BULLETIN_URL as XAT_BULLETIN_URL, EXAM as XAT_EXAM } from "@/content/xat2027AnswerKey";
import { CAT_2026_RESULT_UPDATED, CAT_WEBSITE } from "@/content/cat2026Result";
import { INSTITUTE_CHANGES, PUBLISHED_CHANGES, changesInState } from "@/lib/catPolicyChanges";

/**
 * "What's New" for CAT 2026 admissions: a short, dated list of official
 * updates for the CAT hub (/mba-admission-2027) and the CAT exam page.
 *
 * Only dated facts already in the repo go here, each with its official source:
 * the CAT 2026 dates (lib/catSeason, lib/mbaPublic), XAT 2027
 * (content/xat2027AnswerKey) and the IIM policy picture worked out from the
 * snapshot (lib/catPolicyChanges). Nothing is typed in twice: change the fact
 * where it lives and this list follows.
 *
 * The result entry follows THE RESULT SWITCH (RESULT_DECLARED_ON in
 * lib/catSeason): awaited, it quotes the bulletin and is pinned first; once the
 * date is set it becomes a dated "declared" entry.
 *
 * The final key entry follows THE FINAL KEY SWITCH (FINAL_KEY_SEEN_ON): it is
 * dated the day the key was seen on iimcat.ac.in ("Checked"), never a release
 * date, which the CAT Centre did not give.
 */

const CHANGES_PATH = MBA_PATHS.admissionChanges;

export interface CatWhatsNewEntry {
  id: string;
  /** YYYY-MM-DD. */
  date: string;
  /** "event": the day it happened or happens; "checked": the day we read the official document. */
  dateKind: "event" | "checked";
  text: string;
  /** Where to read more: a ProCounsel page (path) or the official page (https URL). */
  href: string;
  /** The official document behind the entry; null only for a summary of many IIMs' own policies, all linked from href. */
  source: Source | null;
  /** Shown first, whatever its date (the result while it is awaited). */
  pinned?: boolean;
}

const keyDate = (label: string) => CAT_2026_KEY_DATES.find((d) => d.label === label);

const XAT_BULLETIN: Source = { kind: "official", title: "XAT 2027 Bulletin, XLRI", url: XAT_BULLETIN_URL };

/** The CAT 2026 result, from the one switch every page uses. */
export function catResultEntry(today: string, declared: string | null = RESULT_DECLARED_ON): CatWhatsNewEntry {
  const bulletin = keyDate("Result")?.source ?? CAT_2026_WEBSITE;
  if (declared && today >= declared) {
    return { id: "cat-result", date: declared, dateKind: "event", text: catResultSentence(declared), href: MBA_PATHS.catResult, source: CAT_WEBSITE };
  }
  const text =
    catPhase(today, declared) === "selection"
      ? "The CAT 2026 bulletin said the result would come by the first week of January 2027; scorecards are in the candidate login on iimcat.ac.in."
      : catResultSentence(null);
  return { id: "cat-result", date: CAT_2026_RESULT_UPDATED, dateKind: "checked", text, href: MBA_PATHS.catResult, source: bulletin, pinned: true };
}

function policyEntries(): CatWhatsNewEntry[] {
  const out: CatWhatsNewEntry[] = [];
  const cat = catYearForBatch(LATEST_POLICY_BATCH);
  for (const c of changesInState("latest-no-minimum")) {
    if (!c.latestSource) continue;
    const generalBefore = c.minimums.kind === "removed" ? c.minimums.previous.find((r) => r.group === "General")?.previous : undefined;
    out.push({
      id: `no-minimum-${c.inst.slug}`,
      date: c.latestSource.retrievedAt,
      dateKind: "checked",
      text: `${c.inst.shortName}'s ${LATEST_POLICY_BATCH} admission policy sets no CAT ${cat} percentile minimum${
        generalBefore ? `. The cut-offs it applied to CAT ${catYearForBatch(PREVIOUS_POLICY_BATCH)} (batch ${PREVIOUS_POLICY_BATCH}) were ${generalBefore} for General candidates` : ""
      }.`,
      href: CHANGES_PATH,
      source: c.latestSource,
    });
  }
  const checked = MBA_SNAPSHOT.dataFreshness.retrievedAt ?? MBA_SNAPSHOT.retrievedAt;
  if (checked && PUBLISHED_CHANGES.length > 0) {
    out.push({
      id: "iim-policies",
      date: checked,
      dateKind: "checked",
      text: `${PUBLISHED_CHANGES.length} of ${INSTITUTE_CHANGES.length} IIMs have published their ${LATEST_POLICY_BATCH} admission policy: ${joinNames(
        PUBLISHED_CHANGES.map((c) => c.inst.shortName),
      )}. The rest are still on ${PREVIOUS_POLICY_BATCH}.`,
      href: CHANGES_PATH,
      source: null,
    });
  }
  return out;
}

/** The CAT 2026 final answer key, once FINAL_KEY_SEEN_ON is set and `today` has reached it. */
export function catFinalKeyEntry(today: string, seen: string | null = FINAL_KEY_SEEN_ON): CatWhatsNewEntry | null {
  if (!seen || !finalKeyOut(today, seen)) return null;
  return {
    id: "cat-final-key",
    date: seen,
    dateKind: "checked",
    text: "CAT 2026 final answer key available on iimcat.ac.in (candidate login).",
    href: MBA_PATHS.answerKey,
    source: { kind: "official", title: "CAT 2026 official website (iimcat.ac.in): candidate login, final answer key", url: "https://iimcat.ac.in", year: 2026, retrievedAt: seen },
  };
}

/** The fixed, dated CAT and XAT entries. */
function examEntries(today: string): CatWhatsNewEntry[] {
  const exam = keyDate("Exam date");
  const responseSheet = "/mba-resources/cat-response-sheet";
  const xatHeld = today > XAT_EXAM.iso;
  return [
    {
      id: "xat-2027",
      date: XAT_EXAM.iso,
      dateKind: "event",
      text: xatHeld
        ? `XAT 2027 was held on ${XAT_EXAM.label}; XLRI's bulletin says the result comes in the ${XAT_EXAM.resultWindow}.`
        : `XAT 2027 is on ${XAT_EXAM.label}, ${XAT_EXAM.time}.`,
      href: XAT_ANSWER_KEY_PATH,
      source: XAT_BULLETIN,
    },
    {
      id: "cat-objections",
      date: CAT_2026_DATES.objectionsOpen,
      dateKind: "event",
      text: `Objections to the CAT 2026 provisional answer key: ${CAT_2026_OBJECTION_WINDOW}.`,
      href: MBA_PATHS.catResult,
      source: CAT_2026_WEBSITE,
    },
    {
      id: "cat-response-sheet",
      date: CAT_2026_DATES.keyReleased,
      dateKind: "event",
      text: "CAT 2026 response sheets and the provisional answer key were released in the candidate login on iimcat.ac.in.",
      href: isPublished(responseSheet) ? responseSheet : MBA_PATHS.catResult,
      source: CAT_2026_WEBSITE,
    },
    ...(exam
      ? [
          {
            id: "cat-exam",
            date: CAT_2026_DATES.exam,
            dateKind: "event" as const,
            text: `CAT 2026 was held on ${exam.value}.`,
            href: CAT_PATTERN_PATH,
            source: exam.source,
          },
        ]
      : []),
  ];
}

/** Every entry, the pinned one first and then newest first. */
export function catWhatsNew(
  today: string,
  declared: string | null = RESULT_DECLARED_ON,
  finalKeySeen: string | null = FINAL_KEY_SEEN_ON,
): CatWhatsNewEntry[] {
  const finalKey = catFinalKeyEntry(today, finalKeySeen);
  const all = [catResultEntry(today, declared), ...(finalKey ? [finalKey] : []), ...policyEntries(), ...examEntries(today)];
  const pinned = all.filter((e) => e.pinned);
  const rest = all.filter((e) => !e.pinned).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  return [...pinned, ...rest];
}
