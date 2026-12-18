import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { trackEvent } from "@/lib/analytics";

type PixelWindow = Window & { oaiq?: (...args: unknown[]) => void; dataLayer?: unknown[] };

describe("OpenAI ads pixel", () => {
  afterEach(() => {
    delete (window as PixelWindow).oaiq;
  });

  it("is set up in index.html and loaded with the other deferred tags", () => {
    const html = readFileSync("index.html", "utf8");
    expect(html).toContain("oaiq('init', { pixelId: '7Ld5yB7BD2PK2Tj6LKi7Xh'");
    expect(html).toContain("add('https://bzrcdn.openai.com/sdk/oaiq.min.js');");
  });

  it("reports an Apply click as applynow, once", () => {
    const oaiq = vi.fn();
    (window as PixelWindow).oaiq = oaiq;
    trackEvent("partner_apply_open", { college: "x", programme: "MBA", location: "test" });
    trackEvent("abroad_university_apply_open", { university: "u", country: "uk", location: "card" });
    expect(oaiq).toHaveBeenCalledTimes(2);
    expect(oaiq).toHaveBeenCalledWith("measure", "custom", { type: "custom" }, { custom_event_name: "applynow" });
  });

  it("ignores other events and never sends form details", () => {
    const oaiq = vi.fn();
    (window as PixelWindow).oaiq = oaiq;
    trackEvent("partner_apply_click", { college: "x", programme: "MBA" });
    trackEvent("generate_lead", { form_id: "f", page_path: "/" });
    expect(oaiq).not.toHaveBeenCalled();
  });

  it("does nothing when the pixel is missing", () => {
    expect(() => trackEvent("partner_apply_open", { college: "x", programme: "MBA", location: "t" })).not.toThrow();
  });
});
