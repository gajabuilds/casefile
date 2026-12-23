import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CustomerLink } from "@/components/admin/CustomerLink";
import { renderWithProviders } from "@/test/render";

const LINK = "http://customer.casefile.localhost/?pipeline=pip_01JFSPECIMEN";

describe("CustomerLink", () => {
  it("shows the link, to open in a new tab", () => {
    renderWithProviders(<CustomerLink link={LINK} />);

    const link = screen.getByRole("link", { name: LINK });
    expect(link).toHaveAttribute("href", LINK);
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("copies the link, and says so", async () => {
    const { user } = renderWithProviders(<CustomerLink link={LINK} />);

    await user.click(screen.getByRole("button", { name: "Copy customer link" }));

    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(LINK);
  });

  it("says to select the link when the browser doesn't allow copying", async () => {
    const { user } = renderWithProviders(<CustomerLink link={LINK} />);
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("not allowed"));

    await user.click(screen.getByRole("button", { name: "Copy customer link" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Select the link above instead.");
  });
});
