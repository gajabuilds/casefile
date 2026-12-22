import { screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { PipelineForm } from "@/components/admin/PipelineForm";
import {
  EMPTY_PIPELINE_FORM,
  type PipelineFormErrors,
  type PipelineFormValues,
} from "@/lib/pipelineForm";
import { TRACE_ID } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";

type FormHostProps = {
  initialValues?: PipelineFormValues;
  serverErrors?: PipelineFormErrors;
  onSubmit?: (values: PipelineFormValues) => void;
  onCancel?: () => void;
};

// The page owns the form's values; this host plays the page so typing works as it does in the app.
function FormHost({
  initialValues = EMPTY_PIPELINE_FORM,
  serverErrors = {},
  onSubmit = vi.fn(),
  onCancel = vi.fn(),
}: FormHostProps) {
  const [values, setValues] = useState(initialValues);

  return (
    <PipelineForm
      values={values}
      serverErrors={serverErrors}
      serverTraceId={TRACE_ID}
      submitLabel="Set up pipeline"
      onChange={setValues}
      onSubmit={onSubmit}
      onCancel={onCancel}
    />
  );
}

describe("PipelineForm", () => {
  it("shows an error under each empty required field and doesn't submit", async () => {
    const onSubmit = vi.fn();
    const { user } = renderWithProviders(<FormHost onSubmit={onSubmit} />);

    await user.click(screen.getByRole("button", { name: "Set up pipeline" }));

    expect(screen.getByLabelText("Country")).toHaveAccessibleDescription(
      "Enter the country you onboard customers in.",
    );
    expect(screen.getByLabelText("What do you need checked?")).toBeInvalid();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("moves focus to the first field that needs fixing", async () => {
    const { user } = renderWithProviders(<FormHost />);

    await user.click(screen.getByRole("button", { name: "Set up pipeline" }));

    expect(screen.getByLabelText("Country")).toHaveFocus();
  });

  it("clears a field's error as soon as it's filled in", async () => {
    const { user } = renderWithProviders(<FormHost />);
    await user.click(screen.getByRole("button", { name: "Set up pipeline" }));

    await user.type(screen.getByLabelText("Country"), "Saudi Arabia");

    expect(screen.getByLabelText("Country")).toBeValid();
    expect(screen.getByLabelText("Country")).toHaveAccessibleDescription("Where you onboard.");
  });

  it("turns down a source that isn't an https link", async () => {
    const { user } = renderWithProviders(<FormHost />);

    await user.type(screen.getByLabelText(/Sources/), "http://www.sama.gov.sa");
    await user.click(screen.getByRole("button", { name: "Set up pipeline" }));

    expect(screen.getByLabelText(/Sources/)).toHaveAccessibleDescription(/https:\/\//);
  });

  it("submits what was typed once every field passes", async () => {
    const onSubmit = vi.fn();
    const { user } = renderWithProviders(<FormHost onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText("Country"), "Saudi Arabia");
    await user.type(screen.getByLabelText("Customer"), "Individual");
    await user.type(screen.getByLabelText("Product"), "Investment account");
    await user.type(screen.getByLabelText("What do you need checked?"), "Identity and address.");
    await user.click(screen.getByRole("button", { name: "Set up pipeline" }));

    expect(onSubmit).toHaveBeenCalledWith({
      country: "Saudi Arabia",
      customer: "Individual",
      product: "Investment account",
      instruction: "Identity and address.",
      sources: "",
    });
  });

  it("shows the fields the engine turned down, with a reference", () => {
    renderWithProviders(
      <FormHost serverErrors={{ country: "Enter the country you onboard customers in." }} />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Some fields weren't accepted");
    expect(screen.getByRole("alert")).toHaveTextContent(`Reference: ${TRACE_ID}`);
    expect(screen.getByLabelText("Country")).toBeInvalid();
  });

  it("raises cancel without submitting", async () => {
    const onCancel = vi.fn();
    const { user } = renderWithProviders(<FormHost onCancel={onCancel} />);

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalledOnce();
  });
});
