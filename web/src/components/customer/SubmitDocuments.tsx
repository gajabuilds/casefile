import { Callout } from "@/components/Callout";
import { Button } from "@/components/ui/button";
import type { Submission } from "@/lib/caseProgress";

type SubmitDocumentsProps = {
  /** Whether an earlier check of these documents stopped before it finished. */
  hasFailedBefore: boolean;
  /** Whether a file is on its way: submitting would leave it behind. */
  isUploading: boolean;
  submission: Submission;
};

/** Every document is confirmed: the button that submits them, or submits them again. */
export function SubmitDocuments(props: SubmitDocumentsProps) {
  const { hasFailedBefore, isUploading, submission } = props;
  const { isSubmitting, failure, submit } = submission;
  const tone = hasFailedBefore ? "fail" : "pass";
  const title = hasFailedBefore ? "We couldn't read your documents" : "We have all your documents";
  const advice = hasFailedBefore
    ? "Your files are safe. Submit them again."
    : "Submit them when you're ready. After that, you can only replace one that needs fixing.";

  return (
    <Callout tone={tone} title={title}>
      <p>{advice}</p>
      <Button className="mt-2 w-fit" disabled={isUploading || isSubmitting} onClick={submit}>
        {isSubmitting ? "Submitting…" : "Submit documents"}
      </Button>
      {failure !== null && (
        <p role="alert" className="text-small text-fail">
          {failure}
        </p>
      )}
    </Callout>
  );
}
