/* eslint-disable react-refresh/only-export-components -- the FAQ list and its schema are built from the same data and belong together */
/**
 * A visible FAQ section (an H2, each question an H3, each answer a paragraph)
 * and the FAQPage schema built from the same list, so the structured data
 * always matches what is on the page. No data imports, so any page can use it
 * without pulling a large data module into its chunk.
 */
export interface FaqItem {
  q: string;
  a: string;
}

export function faqPageJsonLd(faqs: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function FaqSection({
  faqs,
  title = "Frequently asked questions",
  className = "",
}: {
  faqs: FaqItem[];
  title?: string;
  className?: string;
}) {
  return (
    <section id="faq" className={`scroll-mt-28 ${className}`}>
      <h2 className="font-[Poppins] text-[21px] font-semibold leading-snug text-[#0E1629] sm:text-[24px]">{title}</h2>
      <div className="mt-4 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
        {faqs.map((f) => (
          <div key={f.q} className="p-5 sm:p-6">
            <h3 className="font-[Poppins] text-[16px] font-semibold leading-snug text-[#0E1629]">{f.q}</h3>
            <p className="mt-2 text-[15px] leading-7 text-slate-700">{f.a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
