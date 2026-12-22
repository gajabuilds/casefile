import { useState } from "react";

import { cn } from "@/lib/cn";
import { isLongText } from "@/lib/shortText";

type ShortTextProps = {
  text: string;
  /** The text style, such as "text-control text-muted". */
  className: string;
};

/**
 * A text the admin reads at a glance: a long one is cut to two lines, with Show more to read the
 * rest. Used for what the AI writes, such as why research picked an area.
 */
export function ShortText({ text, className }: ShortTextProps) {
  const [isOpen, setIsOpen] = useState(false);
  const isLong = isLongText(text);
  const isCut = isLong && !isOpen;
  const toggleLabel = isOpen ? "Show less" : "Show more";

  function handleToggle() {
    setIsOpen((current) => !current);
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <p className={cn(className, isCut && "line-clamp-2")}>{text}</p>
      {isLong && (
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={handleToggle}
          className="rounded-sm text-small text-primary hover:underline"
        >
          {toggleLabel}
        </button>
      )}
    </div>
  );
}
