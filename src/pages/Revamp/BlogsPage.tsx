import Blogs from "@/components/Revamp/admissions/Blogs";
import { Link } from "react-router-dom";
import PageSEO from "@/components/SEO/PageSEO";
import { absoluteUrl } from "@/lib/siteUrl.mjs";
import { BLOGS_SNAPSHOT } from "@/data/blogsSnapshot";

// The list changes when a post is published or edited, so its date is the
// newest post's edit (or publish) time from the build snapshot.
const newestPostMillis = Math.max(0, ...BLOGS_SNAPSHOT.map((b) => b.updatedAtMillis ?? b.publishedOnMillis ?? 0));
const listUpdated = newestPostMillis > 0 ? new Date(newestPostMillis).toISOString().slice(0, 10) : null;
const collectionJsonLd = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: "Career Counselling Blog",
  url: absoluteUrl("/admissions/blogs"),
  ...(listUpdated ? { dateModified: listUpdated } : {}),
};

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
    { "@type": "ListItem", position: 2, name: "Blogs", item: absoluteUrl("/admissions/blogs") },
  ],
};

export default function BlogsPage() {

  return (
    <>
      <PageSEO
        title="Career Counselling Blog | Expert Career Advice for Students"
        description="Guides on MBA, JEE, NEET and law admissions, college cut-offs, entrance exams and choosing a course or career, written by the ProCounsel team."
        canonical="/admissions/blogs"
        jsonLd={[collectionJsonLd, breadcrumbJsonLd]}
        keywords="career counselling blog, career coaching blog, study abroad guide, career guidance article, career counseling article, article on importance of career counselling, blog on career counselling"
      />
    <div
      className="min-h-screen"
      style={{
        background:
          "linear-gradient(0deg, rgba(198, 221, 240, 0.25), rgba(198, 221, 240, 0.25))",
      }}
    >
      <h1 className="sr-only">Career Counselling Blog — Expert Career Advice &amp; Guidance for Students</h1>
      <div className="w-full border-b border-[#E3E8F4] bg-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-10 xl:px-12 pt-3 pb-3 flex items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="text-[0.875rem] text-(--text-muted) font-medium">
            <Link to="/" className="hover:underline">
              Home
            </Link>
            <span className="mx-1" aria-hidden="true">{">"}</span>{" "}
            <span className="text-(--text-main)" aria-current="page">Blogs</span>
          </nav>
          <Link
            to="/admissions/blog-authors"
            className="text-[0.875rem] font-medium text-[#0E1629] underline"
          >
            View authors
          </Link>
        </div>
      </div>

      <h2 className="sr-only">Latest articles</h2>
      <Blogs variant="full" />
    </div>
    </>
  );
}
