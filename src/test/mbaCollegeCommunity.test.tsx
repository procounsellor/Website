import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";

/**
 * College reviews and Q&A (pre-moderated UGC, behind VITE_MBA_COMMUNITY_ENABLED).
 * Every request is mocked: nothing reaches a real API, and every review,
 * question and answer below is made-up test text, never shown on the site.
 */

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock("@/api/procounselApi", () => ({ procounselApi: api }));
// Lets one test play the prerender (react-snap): the client never becomes "ready".
const client = vi.hoisted(() => ({ ready: true }));
vi.mock("@/lib/clientReady", async (original) => {
  const mod = await original<typeof import("@/lib/clientReady")>();
  return { ...mod, useClientReady: () => client.ready && mod.useClientReady() };
});
vi.mock("@/components/leads/QuickLeadForm", () => ({ default: () => <div data-testid="quick-lead-form" /> }));

import { useAuthStore } from "@/store/AuthStore";
import { resetHydratedForTests } from "@/lib/loginGate";
import { CollegeCommunity, ExamQna } from "@/components/mba-public/community/MbaCommunitySections";
import MyCommunityPosts from "@/components/mba/MyCommunityPosts";
import MbaCollegeSlug from "@/pages/mba-public/MbaCollegeSlug";
import { ALL_COLLEGES } from "@/lib/mbaPublic";
import { REVIEW_CONSENT_TEXT } from "@/api/mbaCollegeCommunity";

const EMPTY_AGG = { count: 0, averages: null, hostelCount: 0, distribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 } };
const reviewsEmpty = { collegeSlug: "test-college", collegeName: "Test College", aggregate: EMPTY_AGG, reviews: [], total: 0 };
const reviewsTwo = {
  collegeSlug: "test-college",
  collegeName: "Test College",
  aggregate: {
    count: 2,
    averages: { overall: 4.5, placements: 4, faculty: 5, infrastructure: 3.5, hostel: null, roi: 4 },
    hostelCount: 0,
    distribution: { "1": 0, "2": 0, "3": 0, "4": 1, "5": 1 },
  },
  reviews: [
    {
      id: "r1",
      authorName: "Verified student",
      relationship: "alumnus",
      programme: "TEST PROGRAMME",
      batch: "2022-24",
      graduationYear: 2024,
      ratings: { overall: 5, placements: 4, faculty: 5, infrastructure: 4, hostel: null, roi: 4 },
      title: "TEST REVIEW TITLE ONE",
      text: "TEST REVIEW BODY ONE",
      pros: "TEST PROS",
      cons: null,
      publishedAt: "2026-12-01T10:00:00Z",
    },
    {
      id: "r2",
      authorName: "A. K.",
      relationship: "current_student",
      programme: "TEST PROGRAMME",
      batch: null,
      graduationYear: 2027,
      ratings: { overall: 4, placements: 4, faculty: 5, infrastructure: 3, hostel: null, roi: 4 },
      title: "TEST REVIEW TITLE TWO",
      text: "TEST REVIEW BODY TWO",
      pros: null,
      cons: null,
      publishedAt: "2026-12-02T10:00:00Z",
    },
  ],
  total: 2,
};
const qnaEmpty = { target: { topic: "college", id: "test-college", name: "Test College" }, questions: [], total: 0 };
const qnaWithAnswers = {
  target: { topic: "college", id: "test-college", name: "Test College" },
  questions: [
    {
      id: "q1",
      topic: "college",
      collegeSlug: "test-college",
      examId: null,
      text: "TEST QUESTION ABOUT HOSTEL FEES?",
      authorName: "Verified student",
      publishedAt: "2026-12-03T10:00:00Z",
      answers: [
        { id: "a1", by: "staff", authorName: "ProCounsel team", text: "TEST STAFF ANSWER", publishedAt: "2026-12-04T10:00:00Z" },
        { id: "a2", by: "student", authorName: "Verified student", text: "TEST STUDENT ANSWER", publishedAt: "2026-12-05T10:00:00Z" },
      ],
    },
  ],
  total: 1,
};

let reviewsResponse: unknown = reviewsEmpty;
let qnaResponse: unknown = qnaEmpty;

function routeGet(url: string) {
  if (url.includes("/reviews") && url.includes("/public/")) return Promise.resolve({ data: reviewsResponse });
  if (url.includes("/questions") && url.includes("/public/")) return Promise.resolve({ data: qnaResponse });
  if (url.endsWith("/me/reviews")) return Promise.resolve({ data: { reviews: [], consentText: REVIEW_CONSENT_TEXT } });
  if (url.endsWith("/me/qna")) return Promise.resolve({ data: { questions: [], answers: [] } });
  return Promise.reject(new Error(`unexpected GET ${url}`));
}

function renderUi(node: React.ReactNode) {
  return render(
    <HelmetProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>{node}</MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );
}

const college = <CollegeCommunity slug="test-college" shortName="Test College" programmes={["TEST PROGRAMME"]} />;

beforeEach(() => {
  vi.stubEnv("VITE_MBA_COMMUNITY_ENABLED", "true");
  client.ready = true;
  reviewsResponse = reviewsEmpty;
  qnaResponse = qnaEmpty;
  api.get.mockImplementation(routeGet);
  api.post.mockReset();
  api.delete.mockReset();
  resetHydratedForTests();
  useAuthStore.setState({ isAuthenticated: false, isLoginToggle: false, role: null, userId: null, returnToPath: null });
});

afterEach(() => {
  vi.stubEnv("VITE_MBA_COMMUNITY_ENABLED", "");
  api.get.mockReset();
});

describe("feature flag", () => {
  it("off: renders nothing and calls no API", async () => {
    vi.stubEnv("VITE_MBA_COMMUNITY_ENABLED", "");
    const { container } = renderUi(
      <>
        {college}
        <ExamQna examId="cat" name="CAT" />
        <MyCommunityPosts />
      </>,
    );
    await act(async () => {});
    expect(container.textContent).toBe("");
    expect(api.get).not.toHaveBeenCalled();
  });

  it("only the exact string \"true\" turns it on", async () => {
    vi.stubEnv("VITE_MBA_COMMUNITY_ENABLED", "1");
    const { container } = renderUi(college);
    await act(async () => {});
    expect(container.textContent).toBe("");
  });
});

describe("prerender", () => {
  it("never fetches or renders student content before the page is live in a browser", async () => {
    client.ready = false;
    reviewsResponse = reviewsTwo;
    qnaResponse = qnaWithAnswers;
    renderUi(college);
    await act(async () => {});
    expect(screen.getByRole("heading", { name: "Student reviews of Test College" })).toBeInTheDocument();
    expect(screen.getByText("Loading student reviews…")).toBeInTheDocument();
    expect(screen.queryByText("TEST REVIEW TITLE ONE")).toBeNull();
    expect(screen.queryByText("TEST STAFF ANSWER")).toBeNull();
    expect(api.get).not.toHaveBeenCalled();
    // No schema.org rating markup for student content.
    expect(document.querySelector('script[type="application/ld+json"]')?.textContent ?? "").not.toMatch(/AggregateRating|"Review"/);
  });
});

describe("reviews", () => {
  it("count 0: honest empty state, no aggregate and no stars", async () => {
    renderUi(college);
    expect(await screen.findByTestId("reviews-empty")).toHaveTextContent("No reviews yet — be the first verified student to review Test College.");
    expect(screen.queryByTestId("review-aggregate")).toBeNull();
    expect(screen.queryByRole("img", { name: /out of 5/ })).toBeNull();
    expect(api.get).toHaveBeenCalledWith("/mba/public/colleges/test-college/reviews", { params: { limit: 10, offset: 0 } });
  });

  it("count > 0: aggregate with sub-ratings (hostel left out when nobody rated it) and the reviews", async () => {
    reviewsResponse = reviewsTwo;
    renderUi(college);
    const agg = await screen.findByTestId("review-aggregate");
    expect(agg).toHaveTextContent("4.5");
    expect(agg).toHaveTextContent("From 2 verified student reviews");
    for (const label of ["Placements", "Faculty", "Infrastructure", "Return on investment"]) expect(within(agg).getByText(label)).toBeInTheDocument();
    expect(within(agg).queryByText("Hostel")).toBeNull();
    expect(screen.getByText("TEST REVIEW TITLE ONE")).toBeInTheDocument();
    expect(screen.getByText(/A\. K\. · Current student, graduating 2027/)).toBeInTheDocument();
    expect(screen.queryByTestId("reviews-empty")).toBeNull();
  });

  it("signed out: Write a review opens the login dialog instead of the form", async () => {
    renderUi(college);
    await screen.findByTestId("reviews-empty");
    fireEvent.click(screen.getByRole("button", { name: "Write a review" }));
    expect(useAuthStore.getState().isLoginToggle).toBe(true);
    expect(screen.queryByRole("form", { name: "Review Test College" })).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("signed in: needs consent (never pre-ticked), sends the contract payload, then shows pending moderation", async () => {
    useAuthStore.setState({ isAuthenticated: true, role: "mbaStudent", userId: "u1" });
    api.post.mockResolvedValue({ data: { id: "x", status: "pending" } });
    renderUi(college);
    await screen.findByTestId("reviews-empty");
    fireEvent.click(screen.getByRole("button", { name: "Write a review" }));
    const form = screen.getByRole("form", { name: "Review Test College" });
    const f = within(form);

    const consent = f.getByRole("checkbox", { name: REVIEW_CONSENT_TEXT });
    expect(consent).not.toBeChecked();
    expect(f.getByText(/Phone numbers, e-mail addresses and links are removed/)).toBeInTheDocument();

    expect(f.getByLabelText("Programme")).toHaveValue("TEST PROGRAMME");
    fireEvent.change(f.getByLabelText(/^Batch/), { target: { value: "2022-24" } });
    fireEvent.click(f.getByRole("radio", { name: "An alumnus" }));
    fireEvent.change(f.getByLabelText("Graduation year"), { target: { value: "2024" } });
    const rate = (label: string, n: number) => fireEvent.click(f.getByRole("radio", { name: `${label}: ${n} out of 5` }));
    rate("Overall", 4);
    rate("Placements", 5);
    rate("Faculty", 4);
    rate("Infrastructure", 3);
    rate("Return on investment", 4);
    fireEvent.change(f.getByLabelText("Title"), { target: { value: "A made-up test review title" } });
    fireEvent.change(f.getByLabelText("Your review"), { target: { value: "Made-up test text. ".repeat(10) } });
    fireEvent.change(f.getByLabelText(/^Pros/), { target: { value: "Test pros" } });
    fireEvent.click(f.getByRole("radio", { name: "My initials (e.g. A. K.)" }));

    const submit = f.getByRole("button", { name: "Submit review" });
    expect(submit).toBeDisabled(); // consent still unticked
    expect(f.getByText(/Still needed: your consent to publish/)).toBeInTheDocument();
    fireEvent.click(consent);
    expect(submit).toBeEnabled();
    fireEvent.click(submit);

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/mba/reviews", {
      collegeSlug: "test-college",
      programme: "TEST PROGRAMME",
      batch: "2022-24",
      graduationYear: 2024,
      relationship: "alumnus",
      ratings: { overall: 4, placements: 5, faculty: 4, infrastructure: 3, hostel: null, roi: 4 },
      title: "A made-up test review title",
      text: "Made-up test text. ".repeat(10).trim(),
      pros: "Test pros",
      consentToPublish: true,
      showInitials: true,
    });
    expect(await screen.findByText("Submitted — pending moderation")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "your MBA profile" })).toHaveAttribute("href", "/mba/profile#my-posts");
  });

  it("signed in with a pending review: shows its status instead of the form", async () => {
    useAuthStore.setState({ isAuthenticated: true, role: "user", userId: "u1" });
    api.get.mockImplementation((url: string) =>
      url.endsWith("/me/reviews")
        ? Promise.resolve({ data: { reviews: [{ id: "x", collegeSlug: "test-college", status: "pending", rejectionReason: null }], consentText: "" } })
        : routeGet(url),
    );
    renderUi(college);
    expect(await screen.findByText("Pending moderation")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Write a review" })).toBeNull();
  });
});

describe("questions and answers", () => {
  it("lists approved questions with a ProCounsel team badge on staff answers", async () => {
    qnaResponse = qnaWithAnswers;
    renderUi(college);
    expect(await screen.findByText("TEST QUESTION ABOUT HOSTEL FEES?")).toBeInTheDocument();
    const badges = screen.getAllByTestId("staff-badge");
    expect(badges).toHaveLength(1);
    expect(badges[0]).toHaveTextContent("ProCounsel team");
    expect(badges[0].closest("li")).toHaveTextContent("TEST STAFF ANSWER");
    expect(screen.getByText("TEST STUDENT ANSWER").closest("li")).not.toContainElement(badges[0]);
  });

  it("empty: honest empty state; signed out Answer / Ask open login", async () => {
    renderUi(college);
    expect(await screen.findByTestId("qna-empty")).toHaveTextContent("No questions yet — ask the first one about Test College.");
    fireEvent.click(screen.getByRole("button", { name: "Ask a question" }));
    expect(useAuthStore.getState().isLoginToggle).toBe(true);
    expect(api.post).not.toHaveBeenCalled();
  });

  it("CAT exam page: reads and asks with examId cat, then shows pending moderation", async () => {
    useAuthStore.setState({ isAuthenticated: true, role: "mbaStudent", userId: "u1" });
    api.post.mockResolvedValue({ data: { id: "q9", status: "pending" } });
    renderUi(<ExamQna examId="cat" name="CAT" />);
    await screen.findByTestId("qna-empty");
    expect(api.get).toHaveBeenCalledWith("/mba/public/exams/cat/questions", { params: { limit: 10, offset: 0 } });
    fireEvent.click(screen.getByRole("button", { name: "Ask a question" }));
    const submit = screen.getByRole("button", { name: "Submit question" });
    fireEvent.change(screen.getByLabelText("Your question"), { target: { value: "short" } });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Your question"), { target: { value: "  Is a made-up test question long enough?  " } });
    fireEvent.click(submit);
    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/mba/qna/questions", { examId: "cat", text: "Is a made-up test question long enough?", showInitials: false }));
    expect(await screen.findByText("Submitted — pending moderation")).toBeInTheDocument();
  });

  it("answering posts to the question's answers endpoint", async () => {
    useAuthStore.setState({ isAuthenticated: true, role: "user", userId: "u1" });
    qnaResponse = qnaWithAnswers;
    api.post.mockResolvedValue({ data: { id: "a9", status: "pending" } });
    renderUi(college);
    await screen.findByText("TEST QUESTION ABOUT HOSTEL FEES?");
    fireEvent.click(screen.getByRole("button", { name: "Answer" }));
    fireEvent.change(screen.getByLabelText("Your answer"), { target: { value: "A made-up test answer." } });
    fireEvent.click(screen.getByRole("button", { name: "Submit answer" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/mba/qna/questions/q1/answers", { text: "A made-up test answer.", showInitials: false }));
    expect(await screen.findByText("Submitted — pending moderation")).toBeInTheDocument();
  });
});

describe("my posts (MBA profile)", () => {
  it("shows each post's moderation status and the rejection reason", async () => {
    useAuthStore.setState({ isAuthenticated: true, role: "mbaStudent", userId: "u1" });
    api.get.mockImplementation((url: string) => {
      if (url.endsWith("/me/reviews"))
        return Promise.resolve({
          data: {
            consentText: "",
            reviews: [
              { id: "r1", collegeSlug: "c1", collegeName: "College One", status: "rejected", rejectionReason: "TEST REASON", title: "TEST MY REVIEW", publicName: "Verified student", createdAt: "2026-12-10T00:00:00Z" },
            ],
          },
        });
      if (url.endsWith("/me/qna"))
        return Promise.resolve({
          data: {
            questions: [{ id: "q1", targetName: "CAT", text: "TEST MY QUESTION", status: "pending", rejectionReason: null, createdAt: "2026-12-11T00:00:00Z" }],
            answers: [{ id: "a1", questionText: "TEST Q", text: "TEST MY ANSWER", status: "approved", rejectionReason: null, createdAt: "2026-12-12T00:00:00Z" }],
          },
        });
      return routeGet(url);
    });
    api.delete.mockResolvedValue({});
    renderUi(<MyCommunityPosts />);
    const review = (await screen.findByText("TEST MY REVIEW")).closest("li")!;
    expect(review).toHaveTextContent("Not published");
    expect(review).toHaveTextContent("Reason: TEST REASON");
    expect(screen.getByText("TEST MY QUESTION").closest("li")).toHaveTextContent("Pending moderation");
    expect(screen.getByText("TEST MY ANSWER").closest("li")).toHaveTextContent("Published");
    const withdraw = within(review).getByRole("button", { name: "Withdraw" });
    fireEvent.click(withdraw);
    expect(api.delete).not.toHaveBeenCalled();
    fireEvent.click(within(review).getByRole("button", { name: "Yes, withdraw" }));
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith("/mba/me/reviews/c1"));
  });
});

describe("college profile page", () => {
  const inst = ALL_COLLEGES.find((c) => c.slug === "iim-ahmedabad") ?? ALL_COLLEGES[0];

  function renderProfile() {
    return render(
      <HelmetProvider>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <MemoryRouter initialEntries={[`/mba-colleges/${inst.slug}`]}>
            <Routes>
              <Route path="/mba-colleges/:slug" element={<MbaCollegeSlug />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </HelmetProvider>,
    );
  }

  it("flag on: mounts both sections and loads this college's reviews", async () => {
    renderProfile();
    expect(screen.getByRole("heading", { name: `Student reviews of ${inst.shortName}` })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: `Questions and answers about ${inst.shortName}` })).toBeInTheDocument();
    await screen.findByTestId("reviews-empty");
    expect(api.get).toHaveBeenCalledWith(`/mba/public/colleges/${inst.slug}/reviews`, { params: { limit: 10, offset: 0 } });
  });

  it("flag off: no section and no request", async () => {
    vi.stubEnv("VITE_MBA_COMMUNITY_ENABLED", "");
    renderProfile();
    await act(async () => {});
    expect(screen.queryByRole("heading", { name: /Student reviews of/ })).toBeNull();
    expect(api.get).not.toHaveBeenCalled();
  });
});
