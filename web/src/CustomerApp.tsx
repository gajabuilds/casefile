import { ErrorBoundary } from "react-error-boundary";

import { CustomerShell } from "@/components/customer/CustomerShell";
import { PageCrashed } from "@/components/PageCrashed";
import { useTheme } from "@/hooks/useTheme";
import { logCrash } from "@/lib/logger";
import { CustomerPage } from "@/pages/CustomerPage";

/** The customer's app: its own layout around its one page, with nothing of the admin's. */
export function CustomerApp() {
  const { theme, toggleTheme } = useTheme();

  return (
    <CustomerShell isDark={theme === "dark"} onToggleTheme={toggleTheme}>
      <ErrorBoundary FallbackComponent={PageCrashed} onError={logCrash}>
        <CustomerPage />
      </ErrorBoundary>
    </CustomerShell>
  );
}
