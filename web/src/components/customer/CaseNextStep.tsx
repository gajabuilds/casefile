import type { FetchCaseResponse } from "@/api/checker";
import { Callout } from "@/components/Callout";
import { SubmitDocuments } from "@/components/customer/SubmitDocuments";
import type { CaseStage, Submission } from "@/lib/caseProgress";
import { UPLOAD_LIMITS } from "@/lib/uploads";

type CaseNextStepProps = {
  stage: CaseStage;
  /** Why the last reading didn't finish, or null. */
  errorCode: FetchCaseResponse["errorCode"];
  /** Whether a file is on its way: submitting would leave it behind. */
  isUploading: boolean;
  submission: Submission;
};

/** What the customer does next, above their documents: upload, submit, wait, or nothing more. */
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
    case "reading":
      return (
        <Callout tone="info" title="Reading your documents…">
          <p>This usually takes under a minute. You can close this page and come back.</p>
        </Callout>
      );
    case "done":
      return (
        <Callout tone="pass" title="We've read your documents">
          <p>There&apos;s nothing more to do for now. Open What we read to see what we found.</p>
        </Callout>
      );
  }
}
