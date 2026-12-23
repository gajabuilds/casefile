import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DocumentProblems } from "@/components/customer/DocumentProblems";

const EXPIRED = "The iqama expired on 30 Nov 2025.";
const NAMELESS = "We couldn't find the full name on the iqama.";

describe("DocumentProblems", () => {
  it("says what is wrong and what to do, with nothing to open when that is all", () => {
    render(<DocumentProblems problems={[EXPIRED]} />);

    expect(screen.getByText(`${EXPIRED} Upload a new one.`)).toBeInTheDocument();
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  });

  it("folds the other problems away, and says how many there are", () => {
    render(<DocumentProblems problems={[EXPIRED, NAMELESS]} />);

    expect(screen.getByText("1 more problem")).toBeInTheDocument();
    expect(screen.getByText(NAMELESS)).not.toBeVisible();
  });
});
