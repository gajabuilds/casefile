import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RequestSummary } from "@/components/admin/RequestSummary";
import { SPECIMEN_PIPELINE, SPECIMEN_RESEARCH } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";

const INTENT = SPECIMEN_RESEARCH.intent;

describe("RequestSummary", () => {
  it("folds the request to one line, and opens it whole", async () => {
    const { user } = renderWithProviders(
      <RequestSummary request={SPECIMEN_PIPELINE} sources={null} intent={null} />,
    );
    const summary = screen.getByRole("region", { name: "Your request" });
    expect(within(summary).getByText("Saudi Arabia")).not.toBeVisible();

    await user.click(within(summary).getByRole("heading", { name: "Your request" }));

    expect(within(summary).getByText("Saudi Arabia")).toBeVisible();
  });

  it("shows how research read the request, once it has", () => {
    renderWithProviders(
      <RequestSummary request={SPECIMEN_PIPELINE} sources={null} intent={INTENT} />,
    );

    expect(screen.getByText("How Casefile read it")).toBeInTheDocument();
    expect(screen.getByText(INTENT.summary)).toBeInTheDocument();
  });

  it("lists the documents the admin named, only when there are some", () => {
    const { unmount } = renderWithProviders(
      <RequestSummary request={SPECIMEN_PIPELINE} sources={null} intent={INTENT} />,
    );
    expect(screen.queryByText("Documents you named")).not.toBeInTheDocument();
    unmount();

    const documents = ["passport", "utility bill"];
    renderWithProviders(
      <RequestSummary
        request={SPECIMEN_PIPELINE}
        sources={null}
        intent={{ ...INTENT, documents }}
      />,
    );

    expect(screen.getByText("passport, utility bill")).toBeInTheDocument();
  });
});
