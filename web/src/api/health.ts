/** Calls to the engine's health route. */

import { requestJson } from "@/api/client";
import type { components } from "@/api/schema";

/** Whether the engine and its database are up. */
export type Health = components["schemas"]["HealthResponse"];

export const healthKeys = {
  all: ["health"] as const,
};

/** Ask the engine whether it and its database are up. */
export async function getHealth(): Promise<Health> {
  const response = await requestJson<Health>("/api/v1/health");
  return response.data;
}
