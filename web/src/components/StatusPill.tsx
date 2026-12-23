import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** The colours a status can have. Each is also said in words and with an icon. */
export type StatusTone = "neutral" | "pass" | "fix" | "fail" | "review";

type StatusPillProps = {
  tone: StatusTone;
  icon: LucideIcon;
  /** Whether the engine is working on it, so the icon spins. */
  isWorking?: boolean;
  children: ReactNode;
};

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: "bg-accent text-muted",
  pass: "bg-pass-soft text-pass",
  fix: "bg-fix-soft text-fix",
  fail: "bg-fail-soft text-fail",
  review: "bg-review-soft text-review",
};

/** Where something stands, in a few words: a pipeline, a case, or what one check found. */
export function StatusPill({ tone, icon: Icon, isWorking = false, children }: StatusPillProps) {
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center gap-1 rounded-full px-2 py-1 text-caption",
        TONE_CLASSES[tone],
      )}
    >
      <Icon aria-hidden className={cn(isWorking && "animate-spin")} />
      {children}
    </span>
  );
}
