import { useState } from "react";

import type { SetupPipelineRequest } from "@/api/builder";
import type { useSetupPipeline } from "@/hooks/useSetupPipeline";
import { EMPTY_PIPELINE_FORM, type PipelineFormValues } from "@/lib/pipelineForm";

/** The three views of the Pipelines page: the list, the form, and the check of a request. */
export type AdminView = "landing" | "form" | "progress";

type RequestFormOptions = {
  /** A request to open the form with; null opens the list. */
  draft: PipelineFormValues | null;
  setup: ReturnType<typeof useSetupPipeline>;
  /** Where leaving the form goes when it edits a pipeline: back to it. Null goes to the list. */
  onLeaveEdit: (() => void) | null;
};

/** Which view the Pipelines page shows, what the form holds, and what each of its buttons does. */
export function useRequestForm({ draft, setup, onLeaveEdit }: RequestFormOptions) {
  const [view, setView] = useState<AdminView>(draft === null ? "landing" : "form");
  const [formValues, setFormValues] = useState<PipelineFormValues>(draft ?? EMPTY_PIPELINE_FORM);

  function startForm(values: PipelineFormValues) {
    setup.reset();
    setFormValues(values);
    setView("form");
  }

  function changeForm(values: PipelineFormValues) {
    setFormValues(values);

    if (setup.isError) {
      setup.reset();
    }
  }

  function send(request: SetupPipelineRequest) {
    setView("progress");
    setup.mutate(request);
  }

  function sendAgain() {
    if (setup.variables !== undefined) {
      send(setup.variables);
    }
  }

  // An edited request came from its pipeline's page, so leaving goes back there.
  function leave() {
    setup.reset();

    if (onLeaveEdit !== null) {
      onLeaveEdit();
      return;
    }

    setView("landing");
  }

  function editAgain() {
    setView("form");
  }

  return { view, formValues, startForm, changeForm, send, sendAgain, leave, editAgain };
}
