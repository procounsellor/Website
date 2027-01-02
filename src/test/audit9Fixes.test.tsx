import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ArchiveSourceLinks } from "@/components/mba-public/CutoffArchive";
import { examPredictorCopy, CLAT, CMAT, CUET_PG, CUET_UG, GMAT, JEE_ADVANCED, MAH_MBA_CET, MAT, MH_CET_LAW, NMAT, XAT, type ExamPredictorData } from "@/content/examPredictors";
import { fitTitle } from "@/lib/seoTitle";
import { jeeToolJsonLd } from "@/lib/jeeTools";
import { MBA_ARCHIVE_SNAPSHOT } from "@/data/mbaArchiveSnapshot";
import jeeAdvanced from "@/data/examPredictors/jee-advanced.json";
import xat from "@/data/examPredictors/xat.json";

afterEach(cleanup);

const source = {
  kind: "official" as const,
  title: "IIM Test admission policy",
  url: "https://www.iimtest.ac.in/policy.pdf",
  archiveUrl: "https://web.archive.org/web/20220103000000/https://www.iimtest.ac.in/policy.pdf",
  year: 2021,
  retrievedAt: "2026-12-22",
};

describe("archived IIM documents that are gone from the IIM's site", () => {
  it("link the archived copy first and say the original is offline", () => {
    render(<ArchiveSourceLinks source={{ ...source, offlineSince: "2026-12-30" }} />);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", source.archiveUrl);
    expect(links[0]).toHaveTextContent("Official document (archived copy)");
    expect(screen.getByText(/no longer on the IIM.s site \(checked 30 Dec 2026\)/)).toBeInTheDocument();
  });

  it("still link the official document first while it is online", () => {
    render(<ArchiveSourceLinks source={source} />);
    const links = screen.getAllByRole("link");
    expect(links[0]).toHaveAttribute("href", source.url);
    expect(links[1]).toHaveAttribute("href", source.archiveUrl);
  });

  it("every offline source in the committed archive has its archived copy", () => {
    const offline = MBA_ARCHIVE_SNAPSHOT.cutoffArchive
      .flatMap((a) => a.batches)
      .flatMap((b) => (b.source?.offlineSince ? [b.source] : []));
    expect(offline.length).toBeGreaterThan(0);
    for (const s of offline) expect(s.archiveUrl).toMatch(/^https:\/\/web\.archive\.org\/web\/\d{14}\//);
  });
});

describe("exam predictor copy", () => {
  it("every predictor lead opens with a figure and stays within 50 words", () => {
    const data = import.meta.glob<{ default: ExamPredictorData }>("../data/examPredictors/*.json", { eager: true });
    const configs = [JEE_ADVANCED, CLAT, MH_CET_LAW, MAH_MBA_CET, XAT, CMAT, NMAT, MAT, GMAT, CUET_UG, CUET_PG];
    for (const config of configs) {
      const entry = Object.entries(data).find(([file]) => file.endsWith(`/${config.slug}.json`));
      expect(entry, config.slug).toBeTruthy();
      const lead = examPredictorCopy(config, entry![1].default).lead;
      expect(lead.startsWith("Enter your"), `${config.slug}: ${lead}`).toBe(false);
      expect(lead.split(/\s+/).length, `${config.slug}: ${lead}`).toBeLessThanOrEqual(50);
    }
  });

  it("title-cases the colleges word, keeps the data year and gives a real figure in the lead", () => {
    const copy = examPredictorCopy(XAT, xat as ExamPredictorData);
    expect(copy.title).toBe("XAT College Predictor: MBA Colleges by Percentile");
    const top = (xat as ExamPredictorData).top[0];
    expect(copy.lead).toContain(top.college);
    expect(copy.dateModified).toBe((xat as ExamPredictorData).retrievedAt);
  });

  it("names the JoSAA round for closing ranks and puts dateModified in the JSON-LD", () => {
    const data = jeeAdvanced as ExamPredictorData;
    const copy = examPredictorCopy(JEE_ADVANCED, data);
    expect(copy.title).toBe(`JEE Advanced College Predictor ${data.year}: IITs by Rank`);
    // Answer-first: the lead opens with the figure, then says what the tool does.
    expect(copy.lead).toMatch(new RegExp(`^[^.]*closed at rank ${data.top[0].cutoff} \\(OPEN\\) in ${data.year}, ${data.round!.replace(/[()]/g, "\\$&")}\\. Enter your`));
    expect(copy.lead.split(/\s+/).length).toBeLessThanOrEqual(50);
    const app = jeeToolJsonLd(copy).find((n) => n["@type"] === "WebApplication") as { dateModified?: string };
    expect(app.dateModified).toBe(data.retrievedAt);
  });
});

describe("fitTitle", () => {
  it("never ends a cut title on '&' or 'from'", () => {
    expect(fitTitle("NEET College Predictor 2027 — Medical Colleges by Rank & State")).not.toMatch(/(&|from)$/);
    expect(fitTitle("NEET Rank Predictor 2027 – Predict Your NEET UG Rank from Marks and More")).not.toMatch(/(&|from)$/);
  });
});
