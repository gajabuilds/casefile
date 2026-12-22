import { useState } from "react";
import { ErrorBoundary } from "react-error-boundary";

import { AppShell } from "@/components/AppShell";
import { PageCrashed } from "@/components/PageCrashed";
import { useEngineStatus } from "@/hooks/useEngineStatus";
import { usePipelineAddress } from "@/hooks/usePipelineAddress";
import { useTheme } from "@/hooks/useTheme";
import { logger } from "@/lib/logger";
import { EMPTY_PIPELINE_FORM, type PipelineFormValues } from "@/lib/pipelineForm";
import { AdminPage } from "@/pages/AdminPage";
import { PipelinePage } from "@/pages/PipelinePage";

const ADMIN_BREADCRUMB = ["Setup", "Pipelines"];

/** A pipeline whose research this tab started, with the trace id of the call, and when. */
type CreatedPipeline = {
  pipelineId: string;
  traceId: string | null;
  startedAt: number;
};

/**
 * The layout every page shares, and the page switcher. The address picks the page: one that
 * names a pipeline shows that pipeline's page, and any other shows the Pipelines page.
 */
export function App() {
  const engineStatus = useEngineStatus();
  const { theme, toggleTheme } = useTheme();
  const { pipelineId, openPipeline, closePipeline } = usePipelineAddress();
  // The request the Pipelines page opens its form with, when a pipeline page sends one back.
  const [draft, setDraft] = useState<PipelineFormValues | null>(null);
  // The pipeline the draft came from, when the admin edits its request; null for a new one.
  const [editingPipelineId, setEditingPipelineId] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedPipeline | null>(null);

  // These are known only in the tab that started the research, and are lost on a refresh.
  const isCreatedHere = created !== null && created.pipelineId === pipelineId;
  const createdTraceId = isCreatedHere ? created.traceId : null;
  const researchStartedAt = isCreatedHere ? created.startedAt : null;

  function handleOpenPipeline(nextPipelineId: string) {
    setDraft(null);
    setEditingPipelineId(null);
    openPipeline(nextPipelineId);
  }

  function handlePipelineCreated(nextPipelineId: string, traceId: string | null) {
    setCreated({ pipelineId: nextPipelineId, traceId, startedAt: Date.now() });
    handleOpenPipeline(nextPipelineId);
  }

  function handleLeavePipeline(nextDraft: PipelineFormValues | null) {
    setDraft(nextDraft);
    setEditingPipelineId(null);
    closePipeline();
  }

  function handleEditRequest(editedPipelineId: string, values: PipelineFormValues) {
    handleLeavePipeline(values);
    setEditingPipelineId(editedPipelineId);
  }

  return (
    <AppShell
      breadcrumb={ADMIN_BREADCRUMB}
      engineStatus={engineStatus}
      isDark={theme === "dark"}
      onToggleTheme={toggleTheme}
    >
      <ErrorBoundary FallbackComponent={PageCrashed} onError={logCrash} resetKeys={[pipelineId]}>
        {pipelineId === null && (
          <AdminPage
            draft={draft}
            editingPipelineId={editingPipelineId}
            onPipelineCreated={handlePipelineCreated}
            onOpenPipeline={handleOpenPipeline}
          />
        )}
        {pipelineId !== null && (
          <PipelinePage
            pipelineId={pipelineId}
            traceId={createdTraceId}
            researchStartedAt={researchStartedAt}
            onBack={() => {
              handleLeavePipeline(null);
            }}
            onEditRequest={(values) => {
              handleEditRequest(pipelineId, values);
            }}
            onSetUpAnother={() => {
              handleLeavePipeline(EMPTY_PIPELINE_FORM);
            }}
          />
        )}
      </ErrorBoundary>
    </AppShell>
  );
}

/** A crash is logged by its kind only: its message could hold what the user typed. */
function logCrash(error: unknown) {
  const name = error instanceof Error ? error.name : "unknown";
  logger.error("page_crashed", { name });
}
