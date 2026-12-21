import { CircleCheck, CircleX, Info } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** The kinds of callout, each with its own colour and icon, so colour is never the only signal. */
export type CalloutTone = "info" | "pass" | "fail";

type CalloutProps = {
  tone: CalloutTone;
  title: string;
  children: ReactNode;
};

const TONE_CLASSES: Record<CalloutTone, string> = {
  info: "border-border bg-subtle",
  pass: "border-pass/20 bg-pass-soft",
  fail: "border-fail/20 bg-fail-soft",
};

const ICON_CLASSES: Record<CalloutTone, string> = {
  info: "text-faint",
  pass: "text-pass",
  fail: "text-fail",
};

const ICONS = { info: Info, pass: CircleCheck, fail: CircleX };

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
