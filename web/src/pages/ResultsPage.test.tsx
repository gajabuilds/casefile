import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ResultsPage } from "@/pages/ResultsPage";
import { CASE_ID, caseAnswers, pipelineOpenToCustomers, SPECIMEN_CASE } from "@/test/caseHandlers";
import { renderWithProviders } from "@/test/render";
import {
  caseInReview,
  decisionAnswers,
  FAILED_FINDING,
  findingsAnswer,
  PASSED_FINDING,
  SPECIMEN_DECISION,
} from "@/test/resultsHandlers";
import { server } from "@/test/server";

function openResults() {
  return renderWithProviders(<ResultsPage caseId={CASE_ID} onBack={vi.fn()} />);
}

describe("ResultsPage", () => {
  beforeEach(() => {
    server.use(pipelineOpenToCustomers());
  });

  it("puts what needs a look first, and folds what passed", async () => {
    server.use(...caseInReview());

    openResults();

    expect(await screen.findByRole("heading", { name: "1 passed, 1 needs a look" })).toBeVisible();
    const needsLook = screen.getByRole("list", { name: "Needs a look" });
    expect(within(needsLook).getByText(FAILED_FINDING.message)).toBeVisible();
    expect(screen.getByText(PASSED_FINDING.message)).not.toBeVisible();
  });

  it("opens the page and exact words from each document a check read", async () => {
    server.use(...caseInReview());
    const { user } = openResults();

    await user.click(await screen.findByText(FAILED_FINDING.message));

    expect(screen.getByText("Bank statement · page 1")).toBeVisible();
    expect(screen.getByText("“Omar K. Specimen”")).toBeVisible();
    expect(screen.getByText("Iqama · page 2")).toBeVisible();
    expect(screen.getByText("“Omar Khalid Specimen”")).toBeVisible();
  });

  it("approves with a reason, then shows the decision in place of the form", async () => {
    const bodies: unknown[] = [];
    server.use(
      ...caseInReview((body) => {
        bodies.push(body);
      }),
    );
    const { user } = openResults();
    await user.click(await screen.findByRole("button", { name: "Approve" }));

    await user.type(screen.getByLabelText("Why do you approve?"), " Same person. ");
    await user.click(screen.getByRole("button", { name: "Yes, approve" }));

    expect(await screen.findByText(/^Approved on/)).toBeInTheDocument();
    expect(screen.getByText(SPECIMEN_DECISION.reason)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Your decision" })).not.toBeInTheDocument();
    expect(bodies).toEqual([{ outcome: "approved", reason: "Same person." }]);
  });

  it("asks for a reason before it sends anything", async () => {
    const onRequest = vi.fn();
    server.use(...caseInReview(onRequest));
    const { user } = openResults();
    await user.click(await screen.findByRole("button", { name: "Reject" }));

    await user.click(screen.getByRole("button", { name: "Yes, reject" }));

    expect(screen.getByText("Write a short reason first.")).toBeInTheDocument();
    expect(onRequest).not.toHaveBeenCalled();
  });

  it("goes back to the two answers when the admin cancels", async () => {
    server.use(...caseInReview());
    const { user } = openResults();
    await user.click(await screen.findByRole("button", { name: "Reject" }));

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getByRole("button", { name: "Approve" })).toBeInTheDocument();
  });

  it("says why when the decision is refused", async () => {
    server.use(decisionAnswers(409, { detail: "already decided" }), ...caseInReview());
    const { user } = openResults();
    await user.click(await screen.findByRole("button", { name: "Approve" }));
    await user.type(screen.getByLabelText("Why do you approve?"), "Same person.");

    await user.click(screen.getByRole("button", { name: "Yes, approve" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This case can't be decided now");
  });

  it("has nothing to decide while the customer still uploads", async () => {
    server.use(caseAnswers(200, SPECIMEN_CASE), findingsAnswer(200, { items: [], decision: null }));

    openResults();

    expect(await screen.findByText("Waiting for the customer")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
  });

  it("says so when no case has the id, with no Retry", async () => {
    server.use(caseAnswers(404, { detail: "not found" }));

    openResults();

    expect(await screen.findByText("This case doesn't exist")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  });
});
