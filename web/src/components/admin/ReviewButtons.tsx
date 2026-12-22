import { Check, Pencil } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { SourceReview } from "@/lib/sourceReview";

type ReviewButtonsProps = {
  review: SourceReview;
  /** False while an area has no page, or while the sources are being confirmed. */
  canConfirm: boolean;
};

/** The admin's two answers to the sources: confirm them, or edit them first. */
export function ReviewButtons({ review, canConfirm }: ReviewButtonsProps) {
  return (
    <>
      <Button onClick={review.confirm} disabled={!canConfirm}>
        <Check />
        {review.isConfirming ? "Confirming…" : "Confirm sources"}
      </Button>
      <Button variant="outline" onClick={review.startEditing}>
        <Pencil />
        Edit sources
      </Button>
    </>
  );
}
