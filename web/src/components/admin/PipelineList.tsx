import {
  BadgeCheck,
  ChevronRight,
  CircleCheck,
  CircleX,
  ListChecks,
  LoaderCircle,
  type LucideIcon,
} from "lucide-react";
import type { MouseEvent } from "react";

import type { PipelineItem } from "@/api/builder";
import { cn } from "@/lib/cn";
import { formatCreatedAt, formatDate, formatPipelineStatus } from "@/lib/formatPipeline";
import { pipelineHref } from "@/lib/pipelineAddress";

type Status = PipelineItem["status"];

type PipelineListProps = {
  pipelines: PipelineItem[];
  onOpenPipeline: (pipelineId: string) => void;
};

type PipelineStatusProps = {
  status: Status;
  /** When the admin approved it; null until they do. */
  approvedAt: string | null;
};

// Every status has words and an icon as well as a colour.
const STATUS_ICONS: Record<Status, LucideIcon> = {
  researching: LoaderCircle,
  sources_ready: CircleCheck,
  saving_pages: LoaderCircle,
  extracting: LoaderCircle,
  requirements_ready: ListChecks,
  drafting: LoaderCircle,
  draft: ListChecks,
  approved: BadgeCheck,
  failed: CircleX,
};

const STATUS_CLASSES: Record<Status, string> = {
  researching: "bg-review-soft text-review",
  sources_ready: "bg-pass-soft text-pass",
  saving_pages: "bg-review-soft text-review",
  extracting: "bg-review-soft text-review",
  requirements_ready: "bg-pass-soft text-pass",
  drafting: "bg-review-soft text-review",
  draft: "bg-pass-soft text-pass",
  approved: "bg-pass-soft text-pass",
  failed: "bg-fail-soft text-fail",
};

// The engine works on a pipeline in these, so its icon spins.
const WORKING_STATUSES: Status[] = ["researching", "saving_pages", "extracting", "drafting"];

/** Every pipeline, newest first: what it is for, where it stands, and when it was created. */
export function PipelineList({ pipelines, onOpenPipeline }: PipelineListProps) {
  // Each row is a link to the pipeline's own address, so it can open in a new tab too. A plain
  // click opens it here, without loading the app again.
  function handleClick(event: MouseEvent<HTMLAnchorElement>, pipelineId: string) {
    const hasModifier = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    const isPlainClick = event.button === 0 && !hasModifier;

    if (isPlainClick) {
      event.preventDefault();
      onOpenPipeline(pipelineId);
    }
  }

  return (
    <ul
      aria-label="Pipelines"
      className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface shadow-card"
    >
      {pipelines.map((pipeline) => (
        <li key={pipeline.pipelineId} className="group">
          <a
            href={pipelineHref(pipeline.pipelineId)}
            onClick={(event) => {
              handleClick(event, pipeline.pipelineId);
            }}
            className="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-4 transition group-first:rounded-t-lg group-last:rounded-b-lg hover:bg-accent"
          >
            <span className="min-w-0 flex-1 font-medium">
              {pipeline.product} · {pipeline.customer} · {pipeline.country}
            </span>
            <PipelineStatus status={pipeline.status} approvedAt={pipeline.approvedAt} />
            <time dateTime={pipeline.createdAt} className="text-small text-faint">
              {formatCreatedAt(pipeline.createdAt)}
            </time>
            <ChevronRight aria-hidden className="text-faint" />
          </a>
        </li>
      ))}
    </ul>
  );
}

function PipelineStatus({ status, approvedAt }: PipelineStatusProps) {
  const Icon = STATUS_ICONS[status];
  const isWorking = WORKING_STATUSES.includes(status);
  const approvedOn = approvedAt === null ? "" : ` on ${formatDate(approvedAt)}`;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-1 text-caption",
        STATUS_CLASSES[status],
      )}
    >
      <Icon aria-hidden className={cn(isWorking && "animate-spin")} />
      {formatPipelineStatus(status)}
      {approvedOn}
    </span>
  );
}
