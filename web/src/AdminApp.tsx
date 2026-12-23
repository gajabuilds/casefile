import { ErrorBoundary } from "react-error-boundary";

import { AppShell } from "@/components/AppShell";
import { PageCrashed } from "@/components/PageCrashed";
import { useAdminAddress } from "@/hooks/useAdminAddress";
import { useEngineStatus } from "@/hooks/useEngineStatus";
import { usePipelinePages } from "@/hooks/usePipelinePages";
import { useTheme } from "@/hooks/useTheme";
import type { AdminSection } from "@/lib/adminAddress";
import { logCrash } from "@/lib/logger";
import { AdminPage } from "@/pages/AdminPage";
import { CasesPage } from "@/pages/CasesPage";
import { PipelinePage } from "@/pages/PipelinePage";
import { ResultsPage } from "@/pages/ResultsPage";

const BREADCRUMBS: Record<AdminSection, string[]> = {
  pipelines: ["Setup", "Pipelines"],
  cases: ["Review", "Cases"],
};

/**
 * The admin's app: the layout its pages share, and its page switcher. The address picks the page:
 * a pipeline's or a case's own page when it names one, or else the list of either.
 */
export function AdminApp() {
  const engineStatus = useEngineStatus();
  const { theme, toggleTheme } = useTheme();
  const address = useAdminAddress();
  const pipelines = usePipelinePages(address);
  const { section, pipelineId, caseId } = address;
  const isPipelinesList = section === "pipelines" && pipelineId === null;
  const isCasesList = section === "cases" && caseId === null;

  return (
    <AppShell
      section={section}
      breadcrumb={BREADCRUMBS[section]}
      engineStatus={engineStatus}
      isDark={theme === "dark"}
      onToggleTheme={toggleTheme}
    >
      <ErrorBoundary
        FallbackComponent={PageCrashed}
        onError={logCrash}
        resetKeys={[section, pipelineId, caseId]}
      >
        {isPipelinesList && (
          <AdminPage
            draft={pipelines.draft}
            editingPipelineId={pipelines.editingPipelineId}
            onPipelineCreated={pipelines.openCreated}
            onOpenPipeline={pipelines.open}
          />
        )}
        {pipelineId !== null && (
          <PipelinePage
            pipelineId={pipelineId}
            traceId={pipelines.createdTraceId}
            researchStartedAt={pipelines.researchStartedAt}
            onBack={pipelines.close}
            onEditRequest={(values) => {
              pipelines.editRequest(pipelineId, values);
            }}
            onSetUpAnother={pipelines.startAnother}
          />
        )}
        {isCasesList && <CasesPage onOpenCase={address.openCase} />}
        {caseId !== null && (
          // The key gives each case a fresh page, so a reason typed for one never shows on another.
          <ResultsPage key={caseId} caseId={caseId} onBack={address.closeCase} />
        )}
      </ErrorBoundary>
    </AppShell>
  );
}
