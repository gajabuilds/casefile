import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SetupProgress } from "@/components/admin/SetupProgress";
import type { SetupFailure, SetupPhase } from "@/lib/setupSteps";
import { PIPELINE_ID, TRACE_ID } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";

type Setup = {
  phase: SetupPhase;
  failure?: SetupFailure | null;
  pipelineId?: string | null;
};

function failureWith(code: string, reason: string | null = null): SetupFailure {
  return { code, reason };
}

function renderProgress({ phase, failure = null, pipelineId = null }: Setup) {
  const actions = {
    onRetry: vi.fn(),
    onEditRequest: vi.fn(),
    onSetUpAnother: vi.fn(),
    onBackToPipelines: vi.fn(),
  };
  const rendered = renderWithProviders(
    <SetupProgress
      phase={phase}
      elapsedSeconds={23}
      pipelineId={pipelineId}
      failure={failure}
      traceId={TRACE_ID}
      {...actions}
    />,
  );

  return { ...rendered, actions };
}

/** The stepper's list item for one step, found by its title as a user would read it. */
function stateOfStep(title: string) {
  const steps = screen.getAllByRole("listitem");
  const step = steps.find((item) => within(item).queryByText(title) !== null);

  if (step === undefined) {
    throw new Error(`No step called ${title}.`);
  }

  return within(step);
}

describe("SetupProgress", () => {
  it("shows the check running, with the time so far, while the engine checks the request", () => {
    renderProgress({ phase: "checking" });

    expect(screen.getByRole("heading", { name: "Checking your request" })).toBeInTheDocument();
    expect(stateOfStep("Check request").getByText("Running")).toBeInTheDocument();
    expect(stateOfStep("Research").getByText("Waiting")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveAccessibleName("Elapsed: 0:23");
  });

  it("shows the check done and research running while research runs in the background", () => {
    renderProgress({ phase: "researching" });

    expect(
      screen.getByRole("heading", { name: "Researching official sources" }),
    ).toBeInTheDocument();
    expect(stateOfStep("Check request").getByText("Done")).toBeInTheDocument();
    expect(stateOfStep("Research").getByText("Running")).toBeInTheDocument();
    expect(
      screen.getByText("Usually a minute or two. It carries on if you leave this page."),
    ).toBeInTheDocument();
  });

  it("marks the steps after research as coming later", () => {
    renderProgress({ phase: "researching" });

    expect(stateOfStep("Review sources").getByText("Coming later")).toBeInTheDocument();
    expect(stateOfStep("Draft rules").getByText("Coming later")).toBeInTheDocument();
    expect(stateOfStep("Approve").getByText("Coming later")).toBeInTheDocument();
  });

  it("shows the new pipeline's id, the next step and the reference when it's done", () => {
    renderProgress({ phase: "done", pipelineId: PIPELINE_ID });

    expect(screen.getByRole("heading", { name: "Pipeline set up" })).toBeInTheDocument();
    expect(screen.getByText(PIPELINE_ID)).toBeInTheDocument();
    expect(screen.getByText("Next: review the sources")).toBeInTheDocument();
    expect(screen.getByText(TRACE_ID)).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveAccessibleName("Took: 0:23");
  });

  it("shows the engine's reason when the request isn't about KYC, with no retry", async () => {
    const reason = "This asks for a travel itinerary, not a KYC process.";
    const { user, actions } = renderProgress({
      phase: "rejected",
      failure: failureWith("request_rejected", reason),
    });

    expect(screen.getByRole("alert")).toHaveTextContent(reason);
    expect(stateOfStep("Check request").getByText("Failed")).toBeInTheDocument();
    expect(stateOfStep("Research").getByText("Skipped")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Retry|Try again/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit request" }));

    expect(actions.onEditRequest).toHaveBeenCalledOnce();
  });

  it("fails the research step and offers to try again when research fails", async () => {
    const { user, actions } = renderProgress({
      phase: "research_failed",
      failure: failureWith("search_unavailable"),
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Research didn't finish");
    expect(stateOfStep("Check request").getByText("Done")).toBeInTheDocument();
    expect(stateOfStep("Research").getByText("Failed")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(actions.onRetry).toHaveBeenCalledOnce();
  });

  it("fails the check and offers Retry when the AI doesn't answer the check", () => {
    renderProgress({ phase: "check_failed", failure: failureWith("upstream_failed") });

    expect(screen.getByRole("alert")).toHaveTextContent("The check didn't finish");
    expect(stateOfStep("Check request").getByText("Failed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("shows a plain error with Retry when the call itself failed", () => {
    renderProgress({ phase: "interrupted", failure: failureWith("network_error") });

    expect(screen.getByRole("alert")).toHaveTextContent("Can't reach the engine");
    expect(stateOfStep("Research").getByText("Stopped")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("offers only Edit request, and no clock, when there is no retry and no known time", () => {
    renderWithProviders(
      <SetupProgress
        phase="research_failed"
        elapsedSeconds={null}
        pipelineId={PIPELINE_ID}
        failure={failureWith("ai_unavailable")}
        traceId={null}
        onRetry={null}
        onEditRequest={vi.fn()}
        onSetUpAnother={vi.fn()}
        onBackToPipelines={vi.fn()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Research didn't finish");
    expect(screen.queryByRole("button", { name: /Retry|Try again/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit request" })).toBeInTheDocument();
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  });
});
