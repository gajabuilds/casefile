/** Whether the engine can do its job, as the sidebar shows it. */

/** The engine's state, from its health check. */
export type EngineStatus = "checking" | "online" | "degraded" | "offline";

const LABELS: Record<EngineStatus, string> = {
  checking: "Checking engine",
  online: "Engine online",
  degraded: "Database unreachable",
  offline: "Engine offline",
};

/** The words for each state, so the status never relies on the dot's colour alone. */
export function engineStatusLabel(status: EngineStatus): string {
  return LABELS[status];
}
