import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ApiError, type ApiErrorCode } from "@/api/client";
import { SetupProgress } from "@/components/admin/SetupProgress";
import type { SetupPhase } from "@/lib/setupSteps";
import { PIPELINE_ID, TRACE_ID } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";

type Setup = {
  phase: SetupPhase;
  error?: ApiError | null;
  pipelineId?: string | null;
};

function buildError(code: ApiErrorCode, reason: string | null = null) {
  return new ApiError({ code, message: "Specimen failure.", traceId: TRACE_ID, reason });
}

function renderProgress({ phase, error = null, pipelineId = null }: Setup) {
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
      error={error}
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
  it("shows both steps running, with the time so far, while the engine works", () => {
    renderProgress({ phase: "running" });

    expect(screen.getByRole("heading", { name: "Setting up your pipeline" })).toBeInTheDocument();
    expect(stateOfStep("Check request").getByText("Running")).toBeInTheDocument();
    expect(stateOfStep("Research").getByText("Running")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveAccessibleName("Elapsed: 0:23");
    expect(screen.getByText("Usually under a minute. Keep this page open.")).toBeInTheDocument();
  });

  it("marks the steps after research as coming later", () => {
    renderProgress({ phase: "running" });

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
      error: buildError("request_rejected", reason),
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
      error: buildError("upstream_failed"),
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Research didn't finish");
    expect(stateOfStep("Check request").getByText("Done")).toBeInTheDocument();
    expect(stateOfStep("Research").getByText("Failed")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(actions.onRetry).toHaveBeenCalledOnce();
  });

  it("shows a plain error with Retry when the call itself failed", () => {
    renderProgress({ phase: "interrupted", error: buildError("network_error") });

    expect(screen.getByRole("alert")).toHaveTextContent("Can't reach the engine");
    expect(stateOfStep("Research").getByText("Stopped")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
