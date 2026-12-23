import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

type CustomerLinkProps = {
  link: string;
};

type CopyState = "waiting" | "copied" | "failed";

const BUTTON_LABELS: Record<CopyState, string> = {
  waiting: "Copy customer link",
  copied: "Copied",
  failed: "Copy customer link",
};

/** The link the admin sends to customers of an approved pipeline, to open or to copy. */
export function CustomerLink({ link }: CustomerLinkProps) {
  const [copyState, setCopyState] = useState<CopyState>("waiting");
  const Icon = copyState === "copied" ? Check : Copy;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopyState("copied");
    } catch {
      // The browser can refuse, or have no clipboard at all. The link is there to select.
      setCopyState("failed");
    }
  }

  return (
    <div className="flex flex-col items-start gap-3 rounded-md border border-border p-4">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-control font-semibold">Send this link to your customers</p>
        <a
          href={link}
          target="_blank"
          rel="noreferrer"
          className="rounded-sm font-mono text-small break-all text-primary hover:underline"
        >
          {link}
        </a>
      </div>

      <Button variant="outline" size="sm" onClick={() => void handleCopy()}>
        <Icon />
        <span aria-live="polite">{BUTTON_LABELS[copyState]}</span>
      </Button>

      {copyState === "failed" && (
        <p role="alert" className="text-small text-fail">
          Your browser didn&apos;t allow copying. Select the link above instead.
        </p>
      )}
    </div>
  );
}
