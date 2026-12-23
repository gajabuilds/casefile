import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useRuleReview } from "@/hooks/useRuleReview";
import {
  approvalAnswers,
  APPROVED_PIPELINE,
  DRAFTED_PIPELINE,
  ruleEditsAnswer,
  ruleEditsRecord,
} from "@/test/handlers";
import { renderHookWithProviders } from "@/test/render";
import { server } from "@/test/server";

const EDITS = {
  rules: [{ ruleId: "bank_statement_recent", maxAgeDays: 60, tolerancePercent: null }],
  documents: [{ name: "bank_statement", onlyFor: null }],
};

describe("useRuleReview", () => {
  it("counts the rules, and says when they were approved", () => {
    const drafted = renderHookWithProviders(() => useRuleReview(DRAFTED_PIPELINE));
    const approved = renderHookWithProviders(() => useRuleReview(APPROVED_PIPELINE));

    expect(drafted.result.current.ruleCount).toBe(1);
    expect(drafted.result.current.approvedAt).toBeNull();
    expect(approved.result.current.approvedAt).toBe(APPROVED_PIPELINE.approvedAt);
  });

  it("sends the edits, and closes the editor once they are saved", async () => {
    const bodies: unknown[] = [];
    server.use(
      ruleEditsRecord((body) => {
        bodies.push(body);
      }),
    );
    const { result } = renderHookWithProviders(() => useRuleReview(DRAFTED_PIPELINE));

    act(() => {
      result.current.startEditing();
    });
    act(() => {
      result.current.save(EDITS);
    });

    await waitFor(() => {
      expect(result.current.isEditing).toBe(false);
    });
    expect(bodies).toEqual([EDITS]);
  });

  it("keeps the editor open, with why, when the engine turns the edits down", async () => {
    server.use(ruleEditsAnswer(422, { detail: "the draft has no rule called made_up" }));
    const { result } = renderHookWithProviders(() => useRuleReview(DRAFTED_PIPELINE));

    act(() => {
      result.current.startEditing();
    });
    act(() => {
      result.current.save(EDITS);
    });

    await waitFor(() => {
      expect(result.current.saveFailure?.reason).toBe("the draft has no rule called made_up");
    });
    expect(result.current.isEditing).toBe(true);
  });

  it("says why approving failed, and clears it when the admin starts editing", async () => {
    server.use(approvalAnswers(409, { detail: "not waiting for approval" }));
    const { result } = renderHookWithProviders(() => useRuleReview(DRAFTED_PIPELINE));

    act(() => {
      result.current.approve();
    });
    await waitFor(() => {
      expect(result.current.approveFailure?.code).toBe("conflict");
    });
    act(() => {
      result.current.startEditing();
    });

    await waitFor(() => {
      expect(result.current.approveFailure).toBeNull();
    });
  });

  it("never opens the editor on an approved pipeline", () => {
    const { result } = renderHookWithProviders(() => useRuleReview(APPROVED_PIPELINE));

    act(() => {
      result.current.startEditing();
    });

    expect(result.current.isEditing).toBe(false);
  });
});
