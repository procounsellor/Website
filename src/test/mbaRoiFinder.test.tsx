import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { useAuthStore } from "@/store/AuthStore";
import { procounselApi } from "@/api/procounselApi";
import MbaRoiFinder from "@/pages/mba-public/MbaRoiFinder";
import { ALL_COLLEGES } from "@/lib/mbaPublic";
import { formatRoi, rankMbaRoi } from "@/lib/mbaRoiRanking";
import { MBA_PATHS } from "@/lib/mbaRoutes.mjs";

/** /mba-colleges/best-roi renders from the bundled snapshot: top 3 open, the rest behind the free login. */

vi.mock("@/components/leads/QuickLeadForm", () => ({
  default: ({ heading }: { heading?: string }) => <div data-testid="quick-lead-form">{heading}</div>,
}));

const { ranked, excluded } = rankMbaRoi(ALL_COLLEGES);

function renderPage() {
  return render(
    <HelmetProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[MBA_PATHS.bestRoi]}>
          <Routes>
            <Route path={MBA_PATHS.bestRoi} element={<MbaRoiFinder />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );
}

const ldTypes = () =>
  Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((n) => JSON.parse(n.textContent || "null")?.["@type"]);

afterEach(() => {
  cleanup();
  useAuthStore.setState({ isAuthenticated: false });
});

describe(MBA_PATHS.bestRoi, () => {
  it("has a real top 3 to show", () => {
    expect(ranked.length).toBeGreaterThanOrEqual(3);
  });

  it("signed out: shows the method and the top 3 with labels and sources, and locks the full and excluded lists", async () => {
    const get = vi.spyOn(procounselApi, "get");
    useAuthStore.setState({ isAuthenticated: false });
    renderPage();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Best ROI MBA Colleges");
    expect(screen.getByRole("heading", { name: "How is the ratio worked out?" })).toBeInTheDocument();
    expect(screen.getAllByText(/not a prediction/i).length).toBeGreaterThan(0);

    const top = screen.getByRole("heading", { name: /highest median salary to fee ratio/ }).closest("section")!;
    const cards = within(top).getAllByRole("listitem");
    expect(cards).toHaveLength(3);
    ranked.slice(0, 3).forEach((r, i) => {
      expect(cards[i]).toHaveTextContent(formatRoi(r.roi));
      expect(cards[i]).toHaveTextContent(r.label);
      const links = Array.from(cards[i].querySelectorAll("a[href]")).map((a) => a.getAttribute("href"));
      expect(links).toContain(r.salarySource.url);
      expect(links).toContain(r.feeSource.url);
    });

    // Locked: the login button, and neither list's rows in the page.
    expect(screen.getByRole("button", { name: "Log in to see the full list" })).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: /ranked programmes/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("table", { name: /^Excluded/ })).not.toBeInTheDocument();
    const fourth = ranked[3];
    if (fourth) expect(document.body.textContent).not.toContain(fourth.label);
    expect(document.body.textContent).toContain(`Excluded (${excluded.length})`);

    await waitFor(() => expect(ldTypes()).toEqual(expect.arrayContaining(["ItemList", "FAQPage", "BreadcrumbList"])));
    expect(get).not.toHaveBeenCalled();
  });

  it("signed in: every ranked row and every excluded programme with its reason, Not Verified where a figure is missing", () => {
    useAuthStore.setState({ isAuthenticated: false });
    renderPage();
    act(() => useAuthStore.setState({ isAuthenticated: true }));

    expect(screen.queryByRole("button", { name: "Log in to see the full list" })).not.toBeInTheDocument();
    const full = screen.getByRole("table", { name: /ranked programmes/ });
    const rows = within(full).getAllByRole("row").filter((r) => r.querySelector("td"));
    expect(rows).toHaveLength(ranked.length);
    rows.forEach((row, i) => {
      expect(row).toHaveTextContent(formatRoi(ranked[i].roi));
      expect(row).toHaveTextContent(ranked[i].label);
      expect(row.querySelectorAll('a[href^="http"]').length).toBe(2);
    });

    const ex = screen.getByRole("table", { name: /^Excluded/ });
    const exRows = within(ex).getAllByRole("row").filter((r) => r.querySelector("td"));
    expect(exRows).toHaveLength(excluded.length);
    exRows.forEach((row, i) => expect(row).toHaveTextContent(excluded[i].reason));
    if (excluded.some((e) => e.feeTotal === null || e.medianSalary === null)) {
      expect(within(ex).getAllByText("Not Verified").length).toBeGreaterThan(0);
    }
    expect(screen.getByText("Want help weighing fees against outcomes?")).toBeInTheDocument();
  });

  it("uses no other website's name and makes no promises", () => {
    renderPage();
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/shiksha|careers360|collegedunia|getmyuni|collegedekho/i);
    expect(text).not.toMatch(/\bguarantee(d|s)? (you|a|your)\b|\bchance(s)? of\b|\bprobability\b/i);
  });
});
