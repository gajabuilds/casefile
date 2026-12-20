import type { UseQueryResult } from "@tanstack/react-query";

import type { Health } from "@/api/health";
import { useHealth } from "@/hooks/useHealth";

/** The app shell. For now it shows whether the engine and database are reachable. */
export function App() {
  const health = useHealth();
  const engineStatus = describeEngine(health);
  const databaseStatus = health.data?.database ?? "unknown";

  return (
    <main>
      <h1>Casefile</h1>
      <p>Engine: {engineStatus}</p>
      <p>Database: {databaseStatus}</p>
    </main>
  );
}

function describeEngine(health: UseQueryResult<Health>) {
  if (health.isPending) {
    return "checking…";
  }

  if (health.isError) {
    return "unreachable";
  }

  return health.data.status;
}
