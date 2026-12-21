import { ErrorBoundary } from "react-error-boundary";

import { AppShell } from "@/components/AppShell";
import { PageCrashed } from "@/components/PageCrashed";
import { useEngineStatus } from "@/hooks/useEngineStatus";
import { useTheme } from "@/hooks/useTheme";
import { logger } from "@/lib/logger";
import { AdminPage } from "@/pages/AdminPage";

const ADMIN_BREADCRUMB = ["Setup", "Pipelines"];

/**
 * The layout every page shares, and the page switcher. The admin's Pipelines page is the only
 * page so far; the switcher gets its state when a second page arrives.
 */
export function App() {
  const engineStatus = useEngineStatus();
  const { theme, toggleTheme } = useTheme();

  return (
    <AppShell
      breadcrumb={ADMIN_BREADCRUMB}
      engineStatus={engineStatus}
      isDark={theme === "dark"}
      onToggleTheme={toggleTheme}
    >
      <ErrorBoundary FallbackComponent={PageCrashed} onError={logCrash}>
        <AdminPage />
      </ErrorBoundary>
    </AppShell>
  );
}

/** A crash is logged by its kind only: its message could hold what the user typed. */
function logCrash(error: unknown) {
  const name = error instanceof Error ? error.name : "unknown";
  logger.error("page_crashed", { name });
}
