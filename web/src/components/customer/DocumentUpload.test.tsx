import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DocumentUpload } from "@/components/customer/DocumentUpload";
import { NOT_UPLOADING } from "@/lib/uploads";
import { UPLOADED_IQAMA } from "@/test/caseHandlers";
import { EXPIRED_IQAMA } from "@/test/findings";
import { renderWithProviders } from "@/test/render";

const FILE = new File(["%PDF-1.7 specimen"], "iqama.pdf", { type: "application/pdf" });

describe("DocumentUpload", () => {
  it("hands over the file the customer picks, and the same file picked again", async () => {
    const onUpload = vi.fn();
    const { user } = renderWithProviders(
      <DocumentUpload
        name="Iqama"
        uploaded={null}
        problems={[]}
        state={NOT_UPLOADING}
        onUpload={onUpload}
      />,
    );
    const input = screen.getByLabelText("File for Iqama");

    await user.upload(input, FILE);
    await user.upload(input, FILE);

    expect(onUpload).toHaveBeenCalledTimes(2);
    expect(onUpload).toHaveBeenLastCalledWith(FILE);
  });

  it("opens the file picker from its button", async () => {
    const { user } = renderWithProviders(
      <DocumentUpload
        name="Iqama"
        uploaded={null}
        problems={[]}
        state={NOT_UPLOADING}
        onUpload={vi.fn()}
      />,
    );
    const onPickerOpened = vi.fn();
    screen.getByLabelText("File for Iqama").addEventListener("click", onPickerOpened);

    await user.click(screen.getByRole("button", { name: "Upload Iqama" }));

    expect(onPickerOpened).toHaveBeenCalledOnce();
  });

  it("shows the file that counts now, and offers to replace it", () => {
    renderWithProviders(
      <DocumentUpload
        name="Iqama"
        uploaded={UPLOADED_IQAMA}
        problems={[]}
        state={NOT_UPLOADING}
        onUpload={vi.fn()}
      />,
    );

    expect(screen.getByText("iqama.pdf")).toBeInTheDocument();
    expect(screen.getByText(/^PDF · 2 pages/)).toBeInTheDocument();
    expect(screen.getByLabelText("Confirmed")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Replace Iqama" })).toBeEnabled();
  });

  it("marks a file with a problem, and says how to fix it until another is sent", () => {
    const unreadable = { ...UPLOADED_IQAMA, status: "unreadable" as const };
    const { rerender } = renderWithProviders(
      <DocumentUpload
        name="Iqama"
        uploaded={unreadable}
        problems={[]}
        state={NOT_UPLOADING}
        onUpload={vi.fn()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Upload a clearer photo or scan");
    expect(screen.getByLabelText("Needs another file")).toBeInTheDocument();

    const state = { isUploading: true, failure: null };
    rerender(
      <DocumentUpload
        name="Iqama"
        uploaded={unreadable}
        problems={[]}
        state={state}
        onUpload={vi.fn()}
      />,
    );

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("marks a file the rules found a problem on, until another is sent", () => {
    const { rerender } = renderWithProviders(
      <DocumentUpload
        name="Iqama"
        uploaded={UPLOADED_IQAMA}
        problems={[EXPIRED_IQAMA.message]}
        state={NOT_UPLOADING}
        onUpload={vi.fn()}
      />,
    );

    expect(screen.getByText(/^The iqama expired on 30 Nov 2025/)).toBeInTheDocument();
    expect(screen.getByLabelText("Needs another file")).toBeInTheDocument();

    rerender(
      <DocumentUpload
        name="Iqama"
        uploaded={UPLOADED_IQAMA}
        problems={[EXPIRED_IQAMA.message]}
        state={{ isUploading: true, failure: null }}
        onUpload={vi.fn()}
      />,
    );

    expect(screen.queryByText(/^The iqama expired/)).not.toBeInTheDocument();
  });

  it("can't be sent twice while a file is on its way", () => {
    const state = { isUploading: true, failure: null };

    renderWithProviders(
      <DocumentUpload
        name="Iqama"
        uploaded={null}
        problems={[]}
        state={state}
        onUpload={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Uploading… Iqama" })).toBeDisabled();
  });

  it("keeps showing the earlier file when its replacement is refused, with only the refusal", () => {
    const state = { isUploading: false, failure: "This file is empty. Choose another one." };
    const unreadable = { ...UPLOADED_IQAMA, status: "unreadable" as const };

    renderWithProviders(
      <DocumentUpload
        name="Iqama"
        uploaded={unreadable}
        problems={[]}
        state={state}
        onUpload={vi.fn()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("This file is empty");
    expect(screen.getByText("iqama.pdf")).toBeInTheDocument();
  });
});
