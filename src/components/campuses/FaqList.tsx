import type { CampusFaq } from "@/lib/campusAnswers";

/** Question-and-answer list for the campus pages; the same text is sent as FAQPage schema. */
export function FaqList({ faqs }: { faqs: CampusFaq[] }) {
  return (
    <div className="divide-y divide-[#E3E7F0]">
      {faqs.map((f) => (
        <div key={f.question} className="py-3 first:pt-0 last:pb-0">
          <h3 className="font-[Poppins] text-[15px] font-semibold text-[#0E1629]">{f.question}</h3>
          <p className="mt-1 font-[Poppins] text-[14px] leading-6 text-slate-600">{f.answer}</p>
        </div>
      ))}
    </div>
  );
}
