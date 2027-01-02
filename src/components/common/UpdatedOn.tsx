import { formatDay } from "@/lib/engMedColleges";

/**
 * A visible "Updated 9 Dec 2026" line for a page whose structured data already
 * carries the date (dateModified), so readers, search engines and answer
 * engines all see the same date. Formatted by hand, not with Intl, so the
 * prerendered text and the browser's first render always match.
 */
export function UpdatedOn({ iso, label = "Updated", className }: { iso: string; label?: string; className?: string }) {
  return (
    <p className={className}>
      {label} <time dateTime={iso.slice(0, 10)}>{formatDay(iso)}</time>
    </p>
  );
}
