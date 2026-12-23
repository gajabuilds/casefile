import type { Research, RuleSet, SetupPipelineRequest } from "@/api/builder";
import { BackLink } from "@/components/admin/BackLink";
import { CustomerGuide } from "@/components/admin/CustomerGuide";
import { PageHeader } from "@/components/admin/PageHeader";
import { RequestSummary } from "@/components/admin/RequestSummary";
import { ResearchEditor } from "@/components/admin/ResearchEditor";
import { ResearchFindings } from "@/components/admin/ResearchFindings";
import { RuleEditor } from "@/components/admin/RuleEditor";
import { RuleList } from "@/components/admin/RuleList";
import { SetupProgress } from "@/components/admin/SetupProgress";
import type { RuleReview } from "@/lib/ruleReview";
import type { RuleDrafting, SetupFailure, SetupPhase } from "@/lib/setupSteps";
import { areasWithoutPage, type SourceReview } from "@/lib/sourceReview";

// The phases where each area's requirements are listed.
const REQUIREMENT_PHASES: SetupPhase[] = [
  "extracted",
  "drafting",
  "drafted",
  "draft_failed",
  "approved",
];

type SetupProgressViewProps = {
  title: string;
  /** The line under the title, such as the request's product, customer and country. */
  description: string;
  phase: SetupPhase;
  request: Omit<SetupPipelineRequest, "sources">;
  /** The pages the admin gave; null when they aren't known, as the engine doesn't keep them. */
  sources: string[] | null;
  elapsedSeconds: number | null;
  pipelineId: string | null;
  research: Research | null;
  /** The rules step 6 drafted; null until it has. */
  ruleSet: RuleSet | null;
  failure: SetupFailure | null;
  traceId: string | null;
  /** The admin's review of the sources; null where the sources can't be reviewed. */
  review: SourceReview | null;
  /** Drafting the rules; null where the page can't offer it. */
  drafting: RuleDrafting | null;
  /** The admin's review of the drafted rules; null where the page can't offer it. */
  ruleReview: RuleReview | null;
  onRetry: (() => void) | null;
  onEditRequest: () => void;
  onSetUpAnother: () => void;
  onBackToPipelines: () => void;
};

/**
 * A setup on its way through the engine, in reading order on one column: what it is, the request
 * folded to a line, where the setup stands, then once drafted, what the customer uploads and what
 * Casefile checks, and last what research found.
 */
export function SetupProgressView(props: SetupProgressViewProps) {
  const { title, description, request, sources, research, ruleSet, ...progress } = props;
  // Nothing is saved until the check passes, so leaving during it would lose the request. Once
  // saved, the pipeline is in the list, so the way back is there for every other phase.
  const canLeave = progress.phase !== "checking";
  const emptyAreas = research === null ? [] : areasWithoutPage(research.areas);
  // Requirements stay on show once listed: with the rules, they say what each rule comes from.
  const showsRequirements = REQUIREMENT_PHASES.includes(progress.phase);
  const researchCard = researchCardFor(research, progress.review, showsRequirements);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        {canLeave && <BackLink label="Pipelines" onSelect={progress.onBackToPipelines} />}
        <PageHeader title={title} description={description} />
      </div>

      <RequestSummary request={request} sources={sources} intent={research?.intent ?? null} />
      <SetupProgress {...progress} emptyAreas={emptyAreas} />
      {ruleCardsFor(ruleSet, progress.ruleReview)}
      {researchCard}
    </div>
  );
}

/** The drafted rules: open to edit while the admin edits them, else the guide and the checks. */
function ruleCardsFor(ruleSet: RuleSet | null, review: RuleReview | null) {
  if (ruleSet === null) {
    return null;
  }

  if (review?.isEditing === true) {
    return <RuleEditor ruleSet={ruleSet} review={review} />;
  }

  return (
    <>
      <CustomerGuide ruleSet={ruleSet} />
      <RuleList ruleSet={ruleSet} />
    </>
  );
}

/**
 * What research found: open to edit while the admin edits it, and to read otherwise, with each
 * area's requirements once step 5 has listed them.
 */
function researchCardFor(
  research: Research | null,
  review: SourceReview | null,
  showsRequirements: boolean,
) {
  if (research === null) {
    return null;
  }

  if (review?.isEditing === true) {
    return <ResearchEditor research={research} review={review} />;
  }

  return <ResearchFindings research={research} showsRequirements={showsRequirements} />;
}
