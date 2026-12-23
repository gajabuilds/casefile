import { CircleAlert, CircleCheck, CircleX, Info } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** The kinds of callout, each with its own colour and icon, so colour is never the only signal. */
export type CalloutTone = "info" | "pass" | "fix" | "fail" | "review";

type CalloutProps = {
  tone: CalloutTone;
  title: string;
  children: ReactNode;
};

const TONE_CLASSES: Record<CalloutTone, string> = {
  info: "border-border bg-subtle",
  pass: "border-pass/20 bg-pass-soft",
  fix: "border-fix/20 bg-fix-soft",
  fail: "border-fail/20 bg-fail-soft",
  review: "border-review/20 bg-review-soft",
};

const ICON_CLASSES: Record<CalloutTone, string> = {
  info: "text-faint",
  pass: "text-pass",
  fix: "text-fix",
  fail: "text-fail",
  review: "text-review",
};

// Fix is for what the customer can put right, such as an expired card. Review is for what waits on
// a person, such as an area research couldn't find a page for.
const ICONS = {
  info: Info,
  pass: CircleCheck,
  fix: CircleAlert,
  fail: CircleX,
  review: CircleAlert,
};

/** A boxed note: what happened, and what to do about it. Failures are announced as alerts. */
export function Callout({ tone, title, children }: CalloutProps) {
  const Icon = ICONS[tone];
  const role = tone === "fail" ? "alert" : undefined;

  return (
    <div role={role} className={cn("flex gap-3 rounded-md border p-4", TONE_CLASSES[tone])}>
      <span className={cn("flex h-5 shrink-0 items-center", ICON_CLASSES[tone])}>
        <Icon aria-hidden />
      </span>
      <div className="flex min-w-0 flex-col gap-1 text-control text-muted">
        <p className="font-semibold text-foreground">{title}</p>
        {children}
      </div>
    </div>
  );
}
