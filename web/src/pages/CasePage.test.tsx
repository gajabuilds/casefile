import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { CasePage } from "@/pages/CasePage";
import {
  CASE_ID,
  caseAnswers,
  caseWithUploads,
  CHECKING_IQAMA,
  pipelineOpenToCustomers,
  SPECIMEN_CASE,
  UPLOADED_IQAMA,
} from "@/test/caseHandlers";
import { EXPIRY_DATE } from "@/test/facts";
import { EXPIRED_IQAMA } from "@/test/findings";
import { pipelineNeverAnswers } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";
import { server } from "@/test/server";
import {
  checksAnswer,
  checksNeverAnswer,
  uploadAnswers,
  uploadNeverAnswers,
  uploadRecords,
} from "@/test/uploadHandlers";

const FILE = new File(["%PDF-1.7 specimen"], "iqama.pdf", { type: "application/pdf" });
const UPLOADED_STATEMENT = { ...UPLOADED_IQAMA, documentId: "doc_2", type: "bank_statement" };
const COMPLETE_CASE = { ...SPECIMEN_CASE, documents: [UPLOADED_IQAMA, UPLOADED_STATEMENT] };
const LOCKED_DOCUMENTS = COMPLETE_CASE.documents.map((file) => ({ ...file, canReplace: false }));
const SUBMITTED_CASE = {
  ...COMPLETE_CASE,
  status: "checking" as const,
  documents: LOCKED_DOCUMENTS,
};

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

  it("submits the documents, then checks them with no file left to replace", async () => {
    server.use(caseWithUploads(UPLOADED_IQAMA, UPLOADED_STATEMENT));
    const { user } = openCase();
    const submit = await screen.findByRole("button", { name: "Submit documents" });
    server.use(checksAnswer(202, SUBMITTED_CASE), caseAnswers(200, SUBMITTED_CASE));

    await user.click(submit);

    expect(await screen.findByText("Checking your documents…")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getAllByText("iqama.pdf")).toHaveLength(2);
  });

  it("can't be submitted while a file is on its way", async () => {
    server.use(caseAnswers(200, COMPLETE_CASE), uploadNeverAnswers());
    const { user } = openCase();
    const submit = await screen.findByRole("button", { name: "Submit documents" });
    const row = await findRow("Iqama");

    await user.upload(within(row).getByLabelText("File for Iqama"), FILE);

    expect(submit).toBeDisabled();
  });

  it("stays on Submitting until the engine answers", async () => {
    server.use(caseAnswers(200, COMPLETE_CASE), checksNeverAnswer());
    const { user } = openCase();

    await user.click(await screen.findByRole("button", { name: "Submit documents" }));

    expect(await screen.findByRole("button", { name: "Submitting…" })).toBeDisabled();
  });

  it("says when the documents couldn't be sent, and lets the customer try again", async () => {
    server.use(caseAnswers(200, COMPLETE_CASE), checksAnswer(500, { detail: "boom" }));
    const { user } = openCase();

    await user.click(await screen.findByRole("button", { name: "Submit documents" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("That didn't work");
    expect(screen.getByRole("button", { name: "Submit documents" })).toBeEnabled();
  });

  it("asks the customer to submit again when the check stopped", async () => {
    server.use(caseAnswers(200, { ...COMPLETE_CASE, errorCode: "ai_unavailable" }));

    openCase();

    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't read your documents");
    expect(screen.getByRole("button", { name: "Submit documents" })).toBeEnabled();
  });

  it("marks the document to fix, and lets only that one be replaced", async () => {
    const [iqama, statement] = [UPLOADED_IQAMA, { ...UPLOADED_STATEMENT, canReplace: false }];
    const needsFix = {
      ...SPECIMEN_CASE,
      status: "needs_fix",
      documents: [iqama, statement],
      findings: [EXPIRED_IQAMA],
    };
    server.use(caseAnswers(200, needsFix));

    openCase();

    const row = await findRow("Iqama");
    expect(screen.getByText("Something needs fixing")).toBeInTheDocument();
    expect(screen.getByText("1 of 2 confirmed")).toBeInTheDocument();
    expect(within(row).getByText(/^The iqama expired on 30 Nov 2025/)).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: "Replace Iqama" })).toBeEnabled();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("offers to submit again once the document to fix is replaced", async () => {
    const replaced = { ...COMPLETE_CASE, status: "needs_fix" };
    server.use(caseAnswers(200, replaced));

    openCase();

    expect(await screen.findByRole("button", { name: "Submit documents" })).toBeEnabled();
    expect(screen.queryByText("Something needs fixing")).not.toBeInTheDocument();
  });

  it("shows what was read on each document while a person reviews them", async () => {
    const read = { ...UPLOADED_IQAMA, facts: [EXPIRY_DATE], canReplace: false };
    const documents = [read, { ...UPLOADED_STATEMENT, facts: [], canReplace: false }];
    server.use(caseAnswers(200, { ...COMPLETE_CASE, status: "in_review", documents }));

    openCase();

    const row = await findRow("Iqama");
    expect(screen.getByText("Your documents are being reviewed")).toBeInTheDocument();
    expect(within(row).getByText("What we read")).toBeInTheDocument();
    expect(screen.getAllByText("What we read")).toHaveLength(1);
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

  it.each([
    ["approved", "You're approved"],
    ["rejected", "You weren't approved"],
  ] as const)(
    "tells the customer once they are %s, with nothing left to do",
    async (status, title) => {
      server.use(caseAnswers(200, { ...SUBMITTED_CASE, status }));

      openCase();

      expect(await screen.findByText(title)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Submit documents" })).not.toBeInTheDocument();
    },
  );
});
