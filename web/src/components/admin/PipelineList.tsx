import {
  BadgeCheck,
  CircleCheck,
  CircleX,
  ListChecks,
  LoaderCircle,
  type LucideIcon,
} from "lucide-react";

import type { PipelineItem } from "@/api/builder";
import { RowLink } from "@/components/RowLink";
import { StatusPill, type StatusTone } from "@/components/StatusPill";
import { formatDate, formatPipelineStatus } from "@/lib/formatPipeline";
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

const STATUS_TONES: Record<Status, StatusTone> = {
  researching: "review",
  sources_ready: "pass",
  saving_pages: "review",
  extracting: "review",
  requirements_ready: "pass",
  drafting: "review",
  draft: "pass",
  approved: "pass",
  failed: "fail",
};

// The engine works on a pipeline in these, so its icon spins.
const WORKING_STATUSES: Status[] = ["researching", "saving_pages", "extracting", "drafting"];

/** Every pipeline, newest first: what it is for, where it stands, and when it was created. */
export function PipelineList({ pipelines, onOpenPipeline }: PipelineListProps) {
  return (
    <ul
      aria-label="Pipelines"
      className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface shadow-card"
    >
      {pipelines.map((pipeline) => (
        <RowLink
          key={pipeline.pipelineId}
          href={pipelineHref(pipeline.pipelineId)}
          onOpen={() => {
            onOpenPipeline(pipeline.pipelineId);
          }}
          title={`${pipeline.product} · ${pipeline.customer} · ${pipeline.country}`}
          status={<PipelineStatus status={pipeline.status} approvedAt={pipeline.approvedAt} />}
          createdAt={pipeline.createdAt}
        />
      ))}
    </ul>
  );
}

function PipelineStatus({ status, approvedAt }: PipelineStatusProps) {
  const approvedOn = approvedAt === null ? "" : ` on ${formatDate(approvedAt)}`;

  return (
    <StatusPill
      tone={STATUS_TONES[status]}
      icon={STATUS_ICONS[status]}
      isWorking={WORKING_STATUSES.includes(status)}
    >
      {formatPipelineStatus(status)}
      {approvedOn}
    </StatusPill>
  );
}
