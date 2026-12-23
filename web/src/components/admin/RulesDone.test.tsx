import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { RulesDone } from "@/components/admin/RulesDone";
import { formatDate } from "@/lib/formatPipeline";
import type { RuleReview } from "@/lib/ruleReview";
import { PIPELINE_ID } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";
import { makeRuleReview } from "@/test/ruleReview";

const APPROVED_AT = "2026-12-21T12:00:00Z";

function renderDone(changes: Partial<RuleReview> = {}) {
  const review = makeRuleReview({ ruleCount: 23, ...changes });
  const rendered = renderWithProviders(
    <RulesDone
      pipelineId={PIPELINE_ID}
      review={review}
      onSetUpAnother={vi.fn()}
      onBackToPipelines={vi.fn()}
    />,
  );
  return { ...rendered, review };
}

describe("RulesDone", () => {
  it("asks once more before approving, saying the rules will be locked", async () => {
    const { user, review } = renderDone();

    await user.click(screen.getByRole("button", { name: "Approve pipeline" }));

    expect(screen.getByText("Approve 23 rules?")).toBeInTheDocument();
    expect(screen.getByText(/Approving locks them/)).toBeInTheDocument();
    expect(review.approve).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Yes, approve" }));

    expect(review.approve).toHaveBeenCalledOnce();
  });

  it("doesn't approve on a double click", async () => {
    const { user, review } = renderDone();

    await user.dblClick(screen.getByRole("button", { name: "Approve pipeline" }));

    expect(review.approve).not.toHaveBeenCalled();
  });

  it("goes back to the rules when the admin cancels", async () => {
    const { user, review } = renderDone();

    await user.click(screen.getByRole("button", { name: "Approve pipeline" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Edit rules" }));

    expect(review.approve).not.toHaveBeenCalled();
    expect(review.startEditing).toHaveBeenCalledOnce();
  });

  it("offers nothing to approve while the admin edits, or when there is no rule", () => {
    const { unmount } = renderDone({ isEditing: true });
    expect(screen.getByText("Editing the rules")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Approve/ })).not.toBeInTheDocument();
    unmount();

    renderDone({ ruleCount: 0 });

    expect(screen.getByText("No rule to approve")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Approve|Edit/ })).not.toBeInTheDocument();
  });

  it("says when the rules were approved, with nothing left to change", () => {
    renderDone({ approvedAt: APPROVED_AT });

    expect(screen.getByText(`Approved on ${formatDate(APPROVED_AT)}`)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Approve|Edit/ })).not.toBeInTheDocument();
  });

  it("gives the customers' link once the pipeline is approved, and not before", () => {
    const { unmount } = renderDone();
    expect(screen.queryByRole("button", { name: "Copy customer link" })).not.toBeInTheDocument();
    unmount();

    renderDone({ approvedAt: APPROVED_AT });

    const link = screen.getByRole("link");
    expect(link).toHaveTextContent(`customer.localhost:3000/?pipeline=${PIPELINE_ID}`);
  });
});
