import { ChevronRight } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";

import { formatCreatedAt } from "@/lib/formatPipeline";

type RowLinkProps = {
  href: string;
  onOpen: () => void;
  /** What the row is about, in a few words. */
  title: string;
  /** Where it stands, such as a StatusPill. */
  status: ReactNode;
  createdAt: string;
};

/**
 * One row of a list, as a link to its own address, so it can open in a new tab too. A plain click
 * opens it here, without loading the app again.
 */
export function RowLink({ href, onOpen, title, status, createdAt }: RowLinkProps) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    const hasModifier = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    const isPlainClick = event.button === 0 && !hasModifier;

    if (isPlainClick) {
      event.preventDefault();
      onOpen();
    }
  }

  return (
    <li className="group">
      <a
        href={href}
        onClick={handleClick}
        className="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-4 transition group-first:rounded-t-lg group-last:rounded-b-lg hover:bg-accent"
      >
        <span className="min-w-0 flex-1 font-medium max-sm:basis-full">{title}</span>
        {status}
        <time dateTime={createdAt} className="text-small text-faint">
          {formatCreatedAt(createdAt)}
        </time>
        <ChevronRight aria-hidden className="text-faint max-sm:hidden" />
      </a>
    </li>
  );
}
