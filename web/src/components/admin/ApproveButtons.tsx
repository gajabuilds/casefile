import { BadgeCheck, Pencil } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { RuleReview } from "@/lib/ruleReview";

type ApproveButtonsProps = {
  review: RuleReview;
  /** Whether the admin clicked Approve, and is asked once more before the rules are locked. */
  isAsking: boolean;
  onAsk: () => void;
  onCancel: () => void;
};

/** The admin's two answers to the drafted rules: approve them, asked twice, or edit them first. */
export function ApproveButtons({ review, isAsking, onAsk, onCancel }: ApproveButtonsProps) {
  if (isAsking) {
    // Cancel comes first, where Approve pipeline was, so a double click can't approve.
    return (
      <>
        <Button variant="outline" onClick={onCancel} disabled={review.isApproving}>
          Cancel
        </Button>
        <Button onClick={review.approve} disabled={review.isApproving}>
          <BadgeCheck />
          {review.isApproving ? "Approving…" : "Yes, approve"}
        </Button>
      </>
    );
  }

  return (
    <>
      <Button onClick={onAsk}>
        <BadgeCheck />
        Approve pipeline
      </Button>
      <Button variant="outline" onClick={review.startEditing}>
        <Pencil />
        Edit rules
      </Button>
    </>
  );
}
