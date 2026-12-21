import { useQuery } from "@tanstack/react-query";

import { getHealth, healthKeys } from "@/api/health";

// Check again every half minute, so the sidebar notices when the engine stops or comes back.
const HEALTH_REFRESH_MS = 30_000;

/** The engine's health, checked when the app opens and every half minute after. */
export function useHealth() {
  return useQuery({
    queryKey: healthKeys.all,
    queryFn: getHealth,
    refetchInterval: HEALTH_REFRESH_MS,
  });
}
