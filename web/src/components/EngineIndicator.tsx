import { cn } from "@/lib/cn";
import { type EngineStatus, engineStatusLabel } from "@/lib/engineStatus";

type EngineIndicatorProps = {
  status: EngineStatus;
};

const DOT_CLASSES: Record<EngineStatus, string> = {
  checking: "bg-sidebar-muted ring-transparent",
  online: "bg-sidebar-online ring-sidebar-online/20",
  degraded: "bg-sidebar-warning ring-sidebar-warning/20",
  offline: "bg-sidebar-offline ring-sidebar-offline/20",
};

/** The engine's status in the sidebar: a dot and its words, so colour is never the only signal. */
export function EngineIndicator({ status }: EngineIndicatorProps) {
  const label = engineStatusLabel(status);

  return (
    <div role="status" className="flex items-center gap-3 px-3 py-2 text-small text-sidebar-muted">
      <span
        aria-hidden
        className={cn("size-2 shrink-0 rounded-full ring-3", DOT_CLASSES[status])}
      />
      <span className="max-sm:sr-only">{label}</span>
      <span className="ml-auto hidden font-mono text-caption font-normal lg:inline">v1</span>
    </div>
  );
}
