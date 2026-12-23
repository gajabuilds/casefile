import {
  BadgeCheck,
  CircleAlert,
  CircleX,
  LoaderCircle,
  type LucideIcon,
  Upload,
  UserCheck,
} from "lucide-react";

import type { CaseItem } from "@/api/checker";
import { StatusPill, type StatusTone } from "@/components/StatusPill";
import { formatCaseStatus } from "@/lib/formatCase";

type Status = CaseItem["status"];

type CaseStatusProps = {
  status: Status;
};

// Every status has words and an icon as well as a colour. Blue is for what waits on the admin.
const STATUS_ICONS: Record<Status, LucideIcon> = {
  collecting: Upload,
  checking: LoaderCircle,
  needs_fix: CircleAlert,
  in_review: UserCheck,
  approved: BadgeCheck,
  rejected: CircleX,
};

const STATUS_TONES: Record<Status, StatusTone> = {
  collecting: "neutral",
  checking: "neutral",
  needs_fix: "fix",
  in_review: "review",
  approved: "pass",
  rejected: "fail",
};

/** Where one case stands, for the admin. */
export function CaseStatus({ status }: CaseStatusProps) {
  return (
    <StatusPill
      tone={STATUS_TONES[status]}
      icon={STATUS_ICONS[status]}
      isWorking={status === "checking"}
    >
      {formatCaseStatus(status)}
    </StatusPill>
  );
}
