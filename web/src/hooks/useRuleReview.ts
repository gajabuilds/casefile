import { useState } from "react";

import type { FetchPipelineResponse } from "@/api/builder";
import type { UpdateRulesRequest } from "@/api/rules";
import { useApprovePipeline } from "@/hooks/useApprovePipeline";
import { useUpdateRules } from "@/hooks/useUpdateRules";
import type { RuleReview } from "@/lib/ruleReview";

/**
 * The admin's review of one pipeline's drafted rules: whether they are editing them, saving them,
 * and approving them. A save that works closes the editor; one that fails keeps it open, as typed.
 */
export function useRuleReview(pipeline: FetchPipelineResponse): RuleReview {
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const update = useUpdateRules(pipeline.pipelineId);
  const approval = useApprovePipeline(pipeline.pipelineId);
  // Approved in another tab, the rules are locked, so the editor closes here too.
  const isDraft = pipeline.status === "draft";

  function startEditing() {
    approval.reset();
    setIsEditorOpen(true);
  }

  function cancelEditing() {
    update.reset();
    setIsEditorOpen(false);
  }

  function save(request: UpdateRulesRequest) {
    const onSuccess = () => {
      setIsEditorOpen(false);
    };
    update.mutate(request, { onSuccess });
  }

  function approve() {
    approval.mutate();
  }

  return {
    ruleCount: pipeline.ruleSet?.rules.length ?? 0,
    approvedAt: pipeline.approvedAt,
    isEditing: isEditorOpen && isDraft,
    isSaving: update.isPending,
    isApproving: approval.isPending,
    saveFailure: update.error,
    approveFailure: approval.error,
    startEditing,
    cancelEditing,
    save,
    approve,
  };
}
