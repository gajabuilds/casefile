import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RuleEditor } from "@/components/admin/RuleEditor";
import type { RuleReview } from "@/lib/ruleReview";
import { SPECIMEN_RULE, SPECIMEN_RULE_SET } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";
import { makeRuleReview } from "@/test/ruleReview";

// A second rule on the same document, for a check that takes no number.
const NAME_RULE = {
  ...SPECIMEN_RULE,
  ruleId: "bank_statement_name",
  description: "The customer's name is on the bank statement.",
  operator: "present" as const,
  fact: "full_name",
  maxAgeDays: null,
};

const RULE_SET = { ...SPECIMEN_RULE_SET, rules: [SPECIMEN_RULE, NAME_RULE] };

function renderEditor(review: RuleReview = makeRuleReview({ isEditing: true })) {
  const rendered = renderWithProviders(<RuleEditor ruleSet={RULE_SET} review={review} />);
  return { ...rendered, review };
}

describe("RuleEditor", () => {
  it("opens with each document's rules, and a number only where the check takes one", () => {
    renderEditor();

    const rules = screen.getByRole("list", { name: "Rules on Bank statement" });
    expect(within(rules).getAllByRole("listitem")).toHaveLength(2);
    expect(within(rules).getByRole("textbox")).toHaveValue("90");
    expect(screen.getByLabelText(/Who uploads it/)).toHaveValue("");
  });

  it("saves the number, who uploads the document, and only the rules kept", async () => {
    const { user, review } = renderEditor();
    const days = screen.getByLabelText(/Days old, at most/);

    await user.clear(days);
    await user.type(days, "60");
    await user.type(screen.getByLabelText(/Who uploads it/), "Foreign residents");
    await user.click(screen.getByRole("button", { name: `Remove rule: ${NAME_RULE.description}` }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(review.save).toHaveBeenCalledWith({
      rules: [{ ruleId: SPECIMEN_RULE.ruleId, maxAgeDays: 60, tolerancePercent: null }],
      documents: [{ name: "bank_statement", onlyFor: "Foreign residents" }],
    });
  });

  it("says what is wrong with a number, and won't save it", async () => {
    const { user } = renderEditor();
    const days = screen.getByLabelText(/Days old, at most/);

    await user.clear(days);

    expect(days).toHaveAccessibleDescription("Enter a whole number of days, 1 or more.");
    expect(days).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });

  it("won't save with every rule removed", async () => {
    const { user } = renderEditor();

    for (const { description } of RULE_SET.rules) {
      await user.click(screen.getByRole("button", { name: `Remove rule: ${description}` }));
    }

    expect(screen.getByText("Keep at least one rule")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });

  it("shows the engine's reason when it turns the edits down", () => {
    const saveFailure = { code: "request_rejected", reason: "max_age_days is at least 1" };
    renderEditor(makeRuleReview({ isEditing: true, saveFailure }));

    expect(screen.getByRole("alert")).toHaveTextContent("The rules weren't accepted");
    expect(screen.getByRole("alert")).toHaveTextContent("max_age_days is at least 1");
  });

  it("cancels without saving anything", async () => {
    const { user, review } = renderEditor();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(review.cancelEditing).toHaveBeenCalledOnce();
    expect(review.save).not.toHaveBeenCalled();
  });
});
