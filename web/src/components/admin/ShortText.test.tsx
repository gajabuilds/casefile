import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ShortText } from "@/components/admin/ShortText";
import { renderWithProviders } from "@/test/render";

// Over two lines' worth of characters, so it is cut.
const LONG_REASON = "Singapore's rules require screening every customer. ".repeat(4);

describe("ShortText", () => {
  it("shows a short text whole, with nothing to open", () => {
    renderWithProviders(<ShortText text="Required for every customer." className="text-small" />);

    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("opens a long text with Show more", async () => {
    const { user } = renderWithProviders(<ShortText text={LONG_REASON} className="text-small" />);

    await user.click(screen.getByRole("button", { name: "Show more" }));

    expect(screen.getByRole("button", { name: "Show less" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });
});
