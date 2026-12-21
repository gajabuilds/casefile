import { screen } from "@testing-library/react";
import { ErrorBoundary } from "react-error-boundary";
import { describe, expect, it, vi } from "vitest";

import { PageCrashed } from "@/components/PageCrashed";
import { renderWithProviders } from "@/test/render";

function BrokenPage(): never {
  throw new Error("Specimen crash.");
}

describe("PageCrashed", () => {
  it("replaces a crashed page with plain words and a Reload button", () => {
    // React reports the caught crash to the console; that report is expected here.
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    renderWithProviders(
      <ErrorBoundary FallbackComponent={PageCrashed}>
        <BrokenPage />
      </ErrorBoundary>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("This page stopped working");
    expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();
  });
});
