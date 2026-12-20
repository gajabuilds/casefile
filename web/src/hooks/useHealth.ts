import { useQuery } from "@tanstack/react-query";

import { getHealth, healthKeys } from "@/api/health";

/** The engine's health, checked when the app opens. */
export function useHealth() {
  return useQuery({ queryKey: healthKeys.all, queryFn: getHealth });
}
