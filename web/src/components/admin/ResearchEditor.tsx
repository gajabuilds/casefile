import { Check } from "lucide-react";
import { useState } from "react";

import type { Research } from "@/api/builder";
import { AreaEditor } from "@/components/admin/AreaEditor";
import { Callout } from "@/components/admin/Callout";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reviewErrorMessage } from "@/lib/errorMessages";
import {
  addedPage,
  checkAddedLink,
  type SourceReview,
  toReviewRequest,
  withoutArea,
  withoutPage,
  withPage,
} from "@/lib/sourceReview";

type ResearchEditorProps = {
  research: Research;
  review: SourceReview;
};

/**
 * What research found, open for the admin to change: the description, the areas and their
 * pages. Nothing is sent until they save, and Cancel leaves research as it was.
 */
export function ResearchEditor({ research, review }: ResearchEditorProps) {
  const [summary, setSummary] = useState(research.intent.summary);
  const [areas, setAreas] = useState(research.areas);
  const hasSummary = summary.trim() !== "";
  const hasAreas = areas.length > 0;
  const canSave = hasSummary && hasAreas && !review.isSaving;
  const failure = review.saveFailure;
  const failureMessage = failure === null ? null : reviewErrorMessage(failure.code);

  function handleSave() {
    review.save(toReviewRequest(summary, areas));
  }

  return (
    <section
      aria-labelledby="edit-sources"
      className="flex flex-col gap-6 rounded-lg border border-border bg-surface p-6 shadow-card sm:px-8"
    >
      <div className="flex flex-col gap-1">
        <h2 id="edit-sources" className="text-heading">
          Edit sources
        </h2>
        <p className="text-caption text-faint">
          Remove what doesn&apos;t fit and add pages by their link. Nothing changes until you save.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="review-summary">What you asked for</Label>
        <Textarea
          id="review-summary"
          value={summary}
          aria-invalid={!hasSummary}
          onChange={(event) => {
            setSummary(event.target.value);
          }}
        />
        {!hasSummary && <p className="text-small text-fail">Say in a sentence what it is for.</p>}
      </div>

      <ol aria-label="KYC areas" className="flex flex-col gap-4">
        {areas.map((area) => (
          <AreaEditor
            key={area.area}
            area={area}
            checkLink={(link) => checkAddedLink(area, link)}
            onAddPage={(link) => {
              setAreas((current) => withPage(current, area.area, addedPage(link)));
            }}
            onRemovePage={(url) => {
              setAreas((current) => withoutPage(current, area.area, url));
            }}
            onRemoveArea={() => {
              setAreas((current) => withoutArea(current, area.area));
            }}
          />
        ))}
      </ol>

      {!hasAreas && (
        <Callout tone="review" title="Keep at least one area">
          <p>Every area is removed. Cancel to start again from what research found.</p>
        </Callout>
      )}

      {failureMessage !== null && (
        <Callout tone="fail" title={failureMessage.title}>
          <p>{failure?.reason ?? failureMessage.action}</p>
        </Callout>
      )}

      <div className="flex flex-wrap gap-3">
        <Button onClick={handleSave} disabled={!canSave}>
          <Check />
          {review.isSaving ? "Saving…" : "Save changes"}
        </Button>
        <Button variant="outline" onClick={review.cancelEditing}>
          Cancel
        </Button>
      </div>
    </section>
  );
}
