/** Calls to the engine's health route. */

export type Health = {
  status: "ok" | "degraded";
  database: "ok" | "unreachable";
};

export const healthKeys = {
  all: ["health"] as const,
};

/** Ask the engine whether it and its database are up. */
export async function getHealth(): Promise<Health> {
  const response = await fetch("/api/v1/health");

  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}.`);
  }

  return (await response.json()) as Health;
}
