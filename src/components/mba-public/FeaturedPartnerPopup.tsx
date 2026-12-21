import { Link } from "react-router-dom";
import { ArrowRight, MapPin } from "lucide-react";
import type { PopupConfig } from "@/api/mbaSiteConfig";
import { acceptsCatLabel, featuredColleges, type FeaturedCollege } from "@/lib/featuredColleges";
import { usePartner } from "@/lib/partnerLinks";
import PopupDialog from "@/components/mba-public/PopupDialog";

/** The label says "Partner" only for a college the partner list (src/lib/partnerLinks.ts) treats as one. */
function FeaturedCard({ college, onOpen }: { college: FeaturedCollege; onOpen: (slug: string) => void }) {
  const partner = usePartner(college.slug);
  return (
    <li data-testid="featured-college" data-slug={college.slug} className="rounded-xl border border-[#E3E7F0] bg-[#F8FAFF] p-4">
      <span className="inline-block rounded-full bg-[#FFF1E6] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#C2410C]">
        {partner ? "Featured partner" : "Featured"}
      </span>
      <p className="mt-1.5 font-[Poppins] text-[15px] font-semibold leading-snug text-[#0E1629]">{college.name}</p>
      {college.city && (
        <p className="mt-0.5 flex items-center gap-1 text-[12.5px] text-slate-600">
          <MapPin className="h-3.5 w-3.5" aria-hidden />
          {college.city}
        </p>
      )}
      <dl className="mt-2 space-y-1 text-[13px] leading-5 text-slate-700">
        {college.programme && (
          <div>
            <dt className="inline font-medium text-slate-900">Programme: </dt>
            <dd className="inline">{college.programme}</dd>
          </div>
        )}
        <div>
          <dt className="inline font-medium text-slate-900">Fee: </dt>
          <dd className="inline">
            {college.fee ?? "Not published"}
            {college.fee && college.feeAsOf ? ` (${college.feeAsOf})` : ""}
          </dd>
        </div>
        <div>
          <dt className="sr-only">CAT: </dt>
          <dd>{acceptsCatLabel(college.acceptsCat)}</dd>
        </div>
      </dl>
      {college.path && (
        <Link
          to={college.path}
          onClick={() => onOpen(college.slug)}
          className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#2F43F2] hover:underline"
        >
          View college
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      )}
    </li>
  );
}

/**
 * The featured colleges pop-up after the CAT predictor's results: title and
 * body from the admin config, one card per configured slug in config order.
 */
export default function FeaturedPartnerPopup({
  config,
  onDismiss,
  onCollegeClick,
}: {
  config: PopupConfig;
  onDismiss: () => void;
  onCollegeClick: (slug: string) => void;
}) {
  const colleges = featuredColleges(config.collegeSlugs);
  return (
    <PopupDialog title={config.title} onClose={onDismiss} testId="featured-partner-popup">
      {config.body && <p className="text-[14px] leading-6 text-slate-600">{config.body}</p>}
      <ul className="mt-4 space-y-3">
        {colleges.map((c) => (
          <FeaturedCard key={c.slug} college={c} onOpen={onCollegeClick} />
        ))}
      </ul>
      <p className="mt-4 text-[12px] leading-5 text-slate-500">
        Fees are as each college publishes them, in its own currency. Check the college page before you apply.
      </p>
    </PopupDialog>
  );
}
