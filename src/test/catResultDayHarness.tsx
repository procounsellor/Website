import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { render } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PARTNER_LINKS_QUERY_KEY } from "@/lib/partnerLinks";
import type * as CatSeason from "@/lib/catSeason";

/**
 * Result-day rehearsal: the catSeason module as it would be with
 * RESULT_DECLARED_ON set to `declared`, so a test can render every page as it
 * would look on the day before and the day after the switch.
 *
 * Inside catSeason the functions read the constant directly, so mocking the
 * export alone is not enough: every function that reads it (directly or
 * through another one) is re-wrapped here. `catSeasonSwitchReaders` below
 * fails the tests if a new one is added to catSeason without being wrapped.
 */
export function withDeclared(orig: typeof CatSeason, declared: string | null): typeof CatSeason {
  const catPhase = (today: string, d: string | null = declared) => orig.catPhase(today, d);
  const catPhaseSince = (today: string): string | null =>
    catPhase(today) === "selection" ? (declared ?? orig.nextDay(orig.CAT_2026_DATES.resultAwaitedUntil)) : orig.catPhaseSince(today);
  const catPageUpdated = (today: string, dataIso: string | undefined): string | undefined => {
    const verified = orig.CAT_2026_WEBSITE.retrievedAt;
    if (verified && (!dataIso || verified > dataIso)) dataIso = verified;
    const since = catPhaseSince(today);
    if (!since) return dataIso;
    if (!dataIso) return since;
    return since > dataIso ? since : dataIso;
  };
  return {
    ...orig,
    RESULT_DECLARED_ON: declared,
    catPhase,
    catPhaseSince,
    catPageUpdated,
    catResultSentence: (d: string | null = declared) => orig.catResultSentence(d),
    catResultClause: (d: string | null = declared) => orig.catResultClause(d),
  };
}

/** The functions withDeclared re-wraps. */
export const WRAPPED = ["catPhase", "catPhaseSince", "catPageUpdated", "catResultSentence", "catResultClause"];

/** Exported functions in catSeason.ts that read RESULT_DECLARED_ON, directly or through another such function. */
export function catSeasonSwitchReaders(): string[] {
  const src = readFileSync(resolve(__dirname, "../lib/catSeason.ts"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
  const chunks = src.split(/\nexport (?:const|function) /).slice(1);
  const named = chunks.map((c) => ({ name: c.match(/^(\w+)/)?.[1] ?? "", body: c }));
  const readers = new Set<string>();
  let grew = true;
  while (grew) {
    grew = false;
    for (const { name, body } of named) {
      if (readers.has(name) || name === "RESULT_DECLARED_ON") continue;
      const uses = /RESULT_DECLARED_ON/.test(body) || [...readers].some((r) => new RegExp(`\\b${r}\\(`).test(body));
      if (uses) {
        readers.add(name);
        grew = true;
      }
    }
  }
  return [...readers].sort();
}

export function renderRoute(path: string, element: ReactNode, pattern = path) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(PARTNER_LINKS_QUERY_KEY, []);
  return render(
    <HelmetProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={pattern} element={element} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );
}

/** Title, visible text and JSON-LD: everything a reader or a search engine sees. */
export const seenText = () =>
  `${document.title}\n${document.body.textContent ?? ""}\n${[...document.head.querySelectorAll('script[type="application/ld+json"]')]
    .map((s) => s.textContent)
    .join("\n")}`;

/** Wording that must be gone once the result is declared. */
export const STALE_AFTER_RESULT: RegExp[] = [
  /Expected Date/i,
  /result (date )?(is|was) (not announced|awaited)/i,
  /result (has|had) not (yet )?been declared/i,
  /result (is )?not (yet )?declared/i,
  /result awaited/i,
  /results? (are|is) awaited/i,
  /no result date/i,
  /result date (is )?not (yet )?announced/i,
  /results? (will|would) (be )?(come|released|declared|published|out)/i,
  /will be released/i,
  /likely (to be declared )?by the first week of January/i,
  /tentatively in the first week of January/i,
  /when will the CAT 2026 result/i,
  /still waiting on the result/i,
];

/** A declared date or "result is out" claim: never before the switch is set. */
export const CLAIMS_BEFORE_RESULT: RegExp[] = [
  // "once / when the CAT 2026 result is out" is a condition, not a claim.
  /(?<!(when|once|until|after|before) (the )?)CAT 2026 result (was|has been|is) (declared|out)/i,
  /declared on \d{1,2} \w+ 2027/i,
  /result declared/i,
  /Get IIM shortlist alerts on WhatsApp/i,
];

export function matching(text: string, patterns: RegExp[]): string[] {
  const hits: string[] = [];
  for (const re of patterns) {
    const m = text.match(new RegExp(`.{0,60}${re.source}.{0,60}`, re.flags.replace("g", "")));
    if (m) hits.push(`${re}: …${m[0]}…`);
  }
  return hits;
}
