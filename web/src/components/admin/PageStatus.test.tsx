import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PageStatus } from "@/components/admin/PageStatus";
import { renderWithProviders } from "@/test/render";

describe("PageStatus", () => {
  it("says a page's copy was saved", () => {
    renderWithProviders(<PageStatus page={{ status: "saved", problem: null }} />);

    expect(screen.getByText("Saved")).toBeInTheDocument();
  });

  it("says a page couldn't be saved, and why", () => {
    renderWithProviders(<PageStatus page={{ status: "blocked", problem: "too_short" }} />);

    expect(screen.getByText("Couldn't save")).toBeInTheDocument();
    expect(screen.getByText(/too little text to be a regulation/)).toBeInTheDocument();
  });

  it("shows nothing for a page not read yet", () => {
    renderWithProviders(<PageStatus page={{ status: "pending", problem: null }} />);

    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
    expect(screen.queryByText("Couldn't save")).not.toBeInTheDocument();
  });
});
