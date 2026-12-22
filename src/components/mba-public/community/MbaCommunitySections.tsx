import { mbaCommunityEnabled, type CommunityExamId } from "@/api/mbaCollegeCommunity";
import CollegeReviews from "./CollegeReviews";
import QnaSection from "./QnaSection";

/**
 * Entry points for pages. Both render nothing unless the build sets
 * VITE_MBA_COMMUNITY_ENABLED=true, so they can ship before the API does.
 */

/** "Student reviews" + "Questions and answers" on a college profile. */
export function CollegeCommunity({ slug, shortName, programmes }: { slug: string; shortName: string; programmes?: string[] }) {
  if (!mbaCommunityEnabled()) return null;
  return (
    <>
      <CollegeReviews slug={slug} shortName={shortName} programmes={programmes} />
      <QnaSection target={{ collegeSlug: slug }} name={shortName} />
    </>
  );
}

/** Exam Q&A, e.g. on /mba-entrance-exams/cat. */
export function ExamQna({ examId, name }: { examId: CommunityExamId; name: string }) {
  if (!mbaCommunityEnabled()) return null;
  return <QnaSection target={{ examId }} name={name} id="exam-questions" />;
}
