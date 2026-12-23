import { ErrorBoundary } from "react-error-boundary";

import { CustomerShell } from "@/components/customer/CustomerShell";
import { PageCrashed } from "@/components/PageCrashed";
import { useCustomerAddress } from "@/hooks/useCustomerAddress";
import { useScrollToTop } from "@/hooks/useScrollToTop";
import { useTheme } from "@/hooks/useTheme";
import { logCrash } from "@/lib/logger";
import { CasePage } from "@/pages/CasePage";
import { CustomerPage } from "@/pages/CustomerPage";

/**
 * The customer's app: its layout, with nothing of the admin's, and its page switcher. An address
 * that names a case shows that case, and any other shows the page that starts one.
 */
export function CustomerApp() {
  const { theme, toggleTheme } = useTheme();
  const { pipelineId, caseId, openCase } = useCustomerAddress();
  useScrollToTop(caseId ?? "start");

  return (
    <CustomerShell isDark={theme === "dark"} onToggleTheme={toggleTheme}>
      <ErrorBoundary FallbackComponent={PageCrashed} onError={logCrash} resetKeys={[caseId]}>
        {caseId === null ? (
          <CustomerPage pipelineId={pipelineId} onStarted={openCase} />
        ) : (
          // The key gives each case a fresh page, so one case's upload errors never show on another.
          <CasePage key={caseId} caseId={caseId} />
        )}
      </ErrorBoundary>
    </CustomerShell>
  );
}
