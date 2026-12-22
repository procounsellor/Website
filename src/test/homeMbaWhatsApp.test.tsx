import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ConnectRow from "@/components/Revamp/home/ConnectRow";
import { WHATSAPP_CHAT_ENABLED, whatsappHref } from "@/data/homeExams";

/**
 * The home page's MBA / CAT WhatsApp button. The repository has one WhatsApp
 * chat number (the counselling desk, in data/homeExams); there is no
 * MBA-only number, so the MBA button uses the desk with an MBA / CAT message.
 */

describe("home page MBA / CAT WhatsApp", () => {
  it("the home page renders the connect row", () => {
    const home = readFileSync(resolve(__dirname, "../pages/Revamp/Admissions.tsx"), "utf8");
    expect(home).toMatch(/<ConnectRow \/>/);
  });

  it.runIf(WHATSAPP_CHAT_ENABLED)("has an MBA / CAT button that opens the desk chat with an MBA / CAT message", () => {
    // jsdom has no IntersectionObserver (framer-motion's reveal uses one).
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
        takeRecords() {
          return [];
        }
      },
    );
    render(
      <MemoryRouter>
        <ConnectRow />
      </MemoryRouter>,
    );
    const link = screen.getByRole("link", { name: "Ask about MBA / CAT on WhatsApp" });
    expect(link.getAttribute("href")).toBe(whatsappHref("mba"));
    expect(decodeURIComponent(link.getAttribute("href")!)).toMatch(/^https:\/\/wa\.me\/\d{10,}\?text=.*CAT \/ MBA/);
  });
});
