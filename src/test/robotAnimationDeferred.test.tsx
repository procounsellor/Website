import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import RevampLayout from "@/layouts/RevampLayout";

/**
 * The chatbot robot's animation (chatbot.json + lottie-web) is decoration. It
 * used to start on a timer after page load, which cost a mid-range phone about
 * a second of main-thread work while the visitor was reading. It now waits for
 * the visitor's first scroll, tap or key press.
 */

let fetchMock: ReturnType<typeof vi.fn>;
const robotRequests = () => fetchMock.mock.calls.filter(([url]) => String(url).includes("chatbot.json")).length;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}), text: async () => "{}", headers: { get: () => "application/json" } }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const renderLayout = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/admissions"]}>
        <Routes>
          <Route element={<RevampLayout />}>
            <Route path="/admissions" element={<div>site content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("chatbot robot animation", () => {
  it("is not downloaded when the page loads, only after the visitor first scrolls", async () => {
    renderLayout();
    await act(async () => {
      window.dispatchEvent(new Event("load"));
      vi.advanceTimersByTime(15_000);
    });
    expect(robotRequests()).toBe(0);

    await act(async () => {
      fireEvent.scroll(window);
      vi.advanceTimersByTime(1_000);
    });
    expect(robotRequests()).toBe(1);

    // Later scrolls do not fetch it again.
    await act(async () => {
      fireEvent.scroll(window);
      fireEvent.pointerDown(window);
      vi.advanceTimersByTime(5_000);
    });
    expect(robotRequests()).toBe(1);
  });
});
