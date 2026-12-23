import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { RuleSet } from "@/api/builder";
import { StartCase } from "@/components/customer/StartCase";
import { GROUPED_RULE_SET } from "@/test/caseHandlers";
import { SPECIMEN_RULE_SET } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";

function renderStart(ruleSet: RuleSet) {
  const onStart = vi.fn();
  const rendered = renderWithProviders(
    <StartCase ruleSet={ruleSet} isStarting={false} failure={null} onStart={onStart} />,
  );
  return { ...rendered, onStart };
}

describe("StartCase", () => {
  it("starts with the groups the customer ticked, and not one they unticked", async () => {
    const { user, onStart } = renderStart(GROUPED_RULE_SET);

    await user.click(screen.getByRole("checkbox", { name: "Saudi citizens" }));
    await user.click(screen.getByRole("checkbox", { name: "Foreign residents" }));
    await user.click(screen.getByRole("checkbox", { name: "Saudi citizens" }));
    await user.click(screen.getByRole("button", { name: "Start" }));

    expect(onStart).toHaveBeenCalledExactlyOnceWith(["Foreign residents"]);
  });

  it("counts the documents the customer needs as they tick", async () => {
    const { user } = renderStart(GROUPED_RULE_SET);
    expect(screen.getByText("You'll need 1 document.")).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: "Foreign residents" }));

    expect(screen.getByText("You'll need 2 documents.")).toBeInTheDocument();
  });

  it("doesn't ask who the customer is when every document is for everyone", async () => {
    const { user, onStart } = renderStart(SPECIMEN_RULE_SET);

    expect(
      screen.queryByRole("group", { name: "Which of these are you?" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Start" }));

    expect(onStart).toHaveBeenCalledExactlyOnceWith([]);
  });

  it("waits for a tick when no document is for everyone", async () => {
    const documents = GROUPED_RULE_SET.documents.filter((document) => document.onlyFor !== null);
    const { user } = renderStart({ ...GROUPED_RULE_SET, documents });
    expect(screen.getByRole("button", { name: "Start" })).toBeDisabled();
    expect(screen.getByText("Tick at least one to start.")).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: "Saudi citizens" }));

    expect(screen.getByRole("button", { name: "Start" })).toBeEnabled();
  });
});
