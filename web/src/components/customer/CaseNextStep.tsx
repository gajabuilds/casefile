import type { FetchCaseResponse } from "@/api/checker";
import { Callout } from "@/components/Callout";
import { SubmitDocuments } from "@/components/customer/SubmitDocuments";
import type { CaseStage, Submission } from "@/lib/caseProgress";
import { UPLOAD_LIMITS } from "@/lib/uploads";

type CaseNextStepProps = {
  stage: CaseStage;
  /** Why the last check didn't finish, or null. */
  errorCode: FetchCaseResponse["errorCode"];
  /** Whether a file is on its way: submitting would leave it behind. */
  isUploading: boolean;
  submission: Submission;
};

/** What the customer does next, above their documents: upload, submit, wait, fix, or nothing. */
export function CaseNextStep(props: CaseNextStepProps) {
  const { stage, errorCode, isUploading, submission } = props;

  switch (stage) {
    case "uploading":
      return (
        <Callout tone="info" title="Upload each document below">
          <p>{UPLOAD_LIMITS} Save this page&apos;s link to come back later.</p>
        </Callout>
      );
    case "ready":
      return (
        <SubmitDocuments
          hasFailedBefore={errorCode !== null}
          isUploading={isUploading}
          submission={submission}
        />
      );
    case "checking":
      return (
        <Callout tone="info" title="Checking your documents…">
          <p>This usually takes under a minute. You can close this page and come back.</p>
        </Callout>
      );
    case "fixing":
      return (
        <Callout tone="fix" title="Something needs fixing">
          <p>Replace each document marked below, then submit again.</p>
        </Callout>
      );
    case "done":
      return (
        <Callout tone="pass" title="Your documents are being reviewed">
          <p>There&apos;s nothing more to do for now. Open What we read to see what we found.</p>
        </Callout>
      );
    case "approved":
      return (
        <Callout tone="pass" title="You're approved">
          <p>We accepted your documents. There&apos;s nothing more to do.</p>
        </Callout>
      );
    case "rejected":
      return (
        <Callout tone="info" title="You weren't approved">
          <p>For more, ask the company that sent you this link.</p>
        </Callout>
      );
  }
}
