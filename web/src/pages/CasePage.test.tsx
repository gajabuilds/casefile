import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { CasePage } from "@/pages/CasePage";
import {
  CASE_ID,
  caseAnswers,
  caseWithUploads,
  CHECKING_IQAMA,
  pipelineOpenToCustomers,
  uploadAnswers,
  UPLOADED_IQAMA,
  uploadNeverAnswers,
  uploadRecords,
} from "@/test/caseHandlers";
import { pipelineNeverAnswers } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";
import { server } from "@/test/server";

const FILE = new File(["%PDF-1.7 specimen"], "iqama.pdf", { type: "application/pdf" });
const UPLOADED_STATEMENT = { ...UPLOADED_IQAMA, documentId: "doc_2", type: "bank_statement" };

function openCase() {
  return renderWithProviders(<CasePage caseId={CASE_ID} />);
}

/** The row of the document with this name, once the page has loaded. */
async function findRow(name: string): Promise<HTMLElement> {
  const documents = await screen.findByRole("list", { name: "Your documents" });
  const rows = within(documents).getAllByRole("listitem");
  const row = rows.find((candidate) => within(candidate).queryByText(name) !== null);

  if (row === undefined) {
    throw new Error(`no document called ${name}`);
  }

  return row;
}

describe("CasePage", () => {
  beforeEach(() => {
    server.use(pipelineOpenToCustomers());
  });

  it("lists only this customer's documents, none uploaded yet", async () => {
    openCase();

    expect(await findRow("Bank statement")).toBeInTheDocument();
    expect(await findRow("Iqama")).toBeInTheDocument();
    expect(screen.queryByText("National ID")).not.toBeInTheDocument();
    expect(screen.getByText("0 of 2 confirmed")).toBeInTheDocument();
    expect(screen.getByText(CASE_ID)).toBeInTheDocument();
  });

  it("uploads a file, then shows on its document's row that it is being checked", async () => {
    const forms: unknown[] = [];
    const { user } = openCase();
    const row = await findRow("Iqama");
    server.use(
      uploadRecords((form) => forms.push(form)),
      caseWithUploads(CHECKING_IQAMA),
    );

    await user.upload(within(row).getByLabelText("File for Iqama"), FILE);

    expect(await within(row).findByText("iqama.pdf")).toBeInTheDocument();
    expect(await within(row).findByRole("button", { name: "Replace Iqama" })).toBeEnabled();
    expect(within(row).getByText("Checking…")).toBeInTheDocument();
    expect(screen.getByText("0 of 2 confirmed")).toBeInTheDocument();
    expect(forms).toEqual([{ type: "iqama", file: "iqama.pdf" }]);
  });

  it("explains a refused file on its own row, and clears it at the next try", async () => {
    const reason = "This PDF has a password. Save a copy without one, then upload that.";
    server.use(uploadAnswers(422, { detail: reason }));
    const { user } = openCase();
    const row = await findRow("Iqama");

    await user.upload(within(row).getByLabelText("File for Iqama"), FILE);

    expect(await within(row).findByRole("alert")).toHaveTextContent(reason);
    expect(screen.getAllByRole("alert")).toHaveLength(1);

    server.use(uploadNeverAnswers());
    await user.upload(within(row).getByLabelText("File for Iqama"), FILE);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("lets another document be uploaded while one is on its way", async () => {
    server.use(uploadNeverAnswers());
    const { user } = openCase();
    const row = await findRow("Iqama");

    await user.upload(within(row).getByLabelText("File for Iqama"), FILE);

    expect(await screen.findByRole("button", { name: "Uploading… Iqama" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Upload Bank statement" })).toBeEnabled();
  });

  it("counts only a confirmed file, and says on its row what is wrong with another", async () => {
    const wrongFile = {
      ...UPLOADED_STATEMENT,
      status: "wrong_document" as const,
      looksLike: "iqama",
    };
    server.use(caseWithUploads(UPLOADED_IQAMA, wrongFile));

    openCase();

    const row = await findRow("Bank statement");
    expect(within(row).getByRole("alert")).toHaveTextContent("This looks like your iqama");
    expect(screen.getByText("1 of 2 confirmed")).toBeInTheDocument();
    expect(screen.queryByText("We have all your documents")).not.toBeInTheDocument();
  });

  it("says when every document is confirmed, and still lets one be replaced", async () => {
    server.use(caseWithUploads(UPLOADED_IQAMA, UPLOADED_STATEMENT));

    openCase();

    expect(await screen.findByText("We have all your documents")).toBeInTheDocument();
    expect(screen.getByText("2 of 2 confirmed")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Replace/ })).toHaveLength(2);
  });

  it("says the link doesn't work when the case is missing, with no Retry", async () => {
    server.use(caseAnswers(404, { detail: "case not found" }));

    openCase();

    expect(await screen.findByRole("alert")).toHaveTextContent("This link doesn't work");
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  });

  it("loads the case again when the customer retries", async () => {
    server.use(caseAnswers(500, { detail: "boom" }));
    const { user } = openCase();
    const retry = await screen.findByRole("button", { name: "Retry" });

    server.resetHandlers();
    server.use(pipelineOpenToCustomers());
    await user.click(retry);

    expect(await screen.findByRole("list", { name: "Your documents" })).toBeInTheDocument();
  });

  it("shows it is loading while the engine answers", () => {
    server.use(pipelineNeverAnswers());

    openCase();

    expect(screen.getByRole("status", { name: "Loading your documents" })).toBeInTheDocument();
  });
});
