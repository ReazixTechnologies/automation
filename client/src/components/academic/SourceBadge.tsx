import { BadgeCheck } from 'lucide-react';

interface SourceBadgeProps {
  source: string | null;
  sourceUrl?: string | null;
}

/**
 * Marks a record as imported from an official RCPIT source, distinguishing
 * it from anything an admin entered by hand — see spec §21/§27 ("no fake
 * statistics" / "distinguish verified institutional data from user-entered
 * records"). Renders nothing for admin-entered rows (`source` is null).
 */
export function SourceBadge({ source, sourceUrl }: SourceBadgeProps) {
  if (!source) return null;

  const content = (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-200 bg-gold-50 px-2.5 py-1 text-xs font-semibold text-gold-600">
      <BadgeCheck aria-hidden="true" className="size-3.5" />
      {source}
    </span>
  );

  if (!sourceUrl) return content;

  return (
    <a href={sourceUrl} target="_blank" rel="noreferrer" className="inline-flex hover:opacity-80" title="Open official source">
      {content}
    </a>
  );
}
