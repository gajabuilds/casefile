import { useState } from "react";

import type { UpdateSourcesRequest } from "@/api/builder";
import { useConfirmSources } from "@/hooks/useConfirmSources";
import { useUpdateSources } from "@/hooks/useUpdateSources";
import type { SourceReview } from "@/lib/sourceReview";

/**
 * The admin's review of one pipeline's sources: whether they are editing it, saving it, and
 * confirming it. A save that works closes the editor; one that fails keeps it open, as typed.
 */
export function useSourceReview(pipelineId: string): SourceReview {
  const [isEditing, setIsEditing] = useState(false);
  const update = useUpdateSources();
  const confirmation = useConfirmSources();

  function startEditing() {
    confirmation.reset();
    setIsEditing(true);
  }

  function cancelEditing() {
    update.reset();
    setIsEditing(false);
  }

  function save(request: UpdateSourcesRequest) {
    const onSuccess = () => {
      setIsEditing(false);
    };
    update.mutate({ pipelineId, request }, { onSuccess });
  }

  function confirm() {
    confirmation.mutate(pipelineId);
  }

  return {
    isEditing,
    isSaving: update.isPending,
    isConfirming: confirmation.isPending,
    saveFailure: update.error,
    confirmFailure: confirmation.error,
    startEditing,
    cancelEditing,
    save,
    confirm,
  };
}
