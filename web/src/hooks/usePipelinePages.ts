import { useState } from "react";

import { EMPTY_PIPELINE_FORM, type PipelineFormValues } from "@/lib/pipelineForm";

/** A pipeline whose research this tab started, with the trace id of the call, and when. */
type CreatedPipeline = {
  pipelineId: string;
  traceId: string | null;
  startedAt: number;
};

/** The pipeline the admin has open, and how to open and close one. */
type OpenedPipeline = {
  pipelineId: string | null;
  openPipeline: (pipelineId: string) => void;
  closePipeline: () => void;
};

/**
 * What the Pipelines page and a pipeline's own page pass each other: a request to edit or start
 * from, and what only the tab that started a pipeline's research knows about it.
 */
export function usePipelinePages({ pipelineId, openPipeline, closePipeline }: OpenedPipeline) {
  // The request the Pipelines page opens its form with, when a pipeline page sends one back.
  const [draft, setDraft] = useState<PipelineFormValues | null>(null);
  // The pipeline the draft came from, when the admin edits its request; null for a new one.
  const [editingPipelineId, setEditingPipelineId] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedPipeline | null>(null);

  // These are known only in the tab that started the research, and are lost on a refresh.
  const isCreatedHere = created !== null && created.pipelineId === pipelineId;

  function open(nextPipelineId: string) {
    setDraft(null);
    setEditingPipelineId(null);
    openPipeline(nextPipelineId);
  }

  function openCreated(nextPipelineId: string, traceId: string | null) {
    setCreated({ pipelineId: nextPipelineId, traceId, startedAt: Date.now() });
    open(nextPipelineId);
  }

  function leave(nextDraft: PipelineFormValues | null) {
    setDraft(nextDraft);
    setEditingPipelineId(null);
    closePipeline();
  }

  return {
    draft,
    editingPipelineId,
    createdTraceId: isCreatedHere ? created.traceId : null,
    researchStartedAt: isCreatedHere ? created.startedAt : null,
    open,
    openCreated,
    close: () => {
      leave(null);
    },
    editRequest: (editedPipelineId: string, values: PipelineFormValues) => {
      leave(values);
      setEditingPipelineId(editedPipelineId);
    },
    startAnother: () => {
      leave(EMPTY_PIPELINE_FORM);
    },
  };
}
