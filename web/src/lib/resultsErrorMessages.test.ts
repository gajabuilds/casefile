import { describe, expect, it } from "vitest";

import { errorMessageFor } from "@/lib/errorMessages";
import { resultsErrorMessage } from "@/lib/resultsErrorMessages";

describe("resultsErrorMessage", () => {
  it("speaks of the case, not of a pipeline", () => {
    expect(resultsErrorMessage("not_found").title).toBe("This case doesn't exist");
    expect(resultsErrorMessage("conflict").title).toBe("This case can't be decided now");
  });

  it("reads as anywhere else for the other codes", () => {
    expect(resultsErrorMessage("network_error")).toEqual(errorMessageFor("network_error"));
  });
});
