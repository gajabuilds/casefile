import { useHealth } from "@/hooks/useHealth";
import type { EngineStatus } from "@/lib/engineStatus";

/** The engine's state for the sidebar: checking, online, degraded or offline. */
export function useEngineStatus(): EngineStatus {
  const health = useHealth();

  if (health.isPending) {
    return "checking";
  }

  if (health.isError) {
    return "offline";
  }

  const isDatabaseUp = health.data.status === "ok";
  return isDatabaseUp ? "online" : "degraded";
}
