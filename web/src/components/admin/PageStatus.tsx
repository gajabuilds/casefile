import { CircleCheck, CircleX } from "lucide-react";

import type { Source } from "@/api/builder";
import { Badge } from "@/components/ui/badge";
import { formatPageProblem } from "@/lib/formatResearch";

type PageStatusProps = {
  page: Pick<Source, "status" | "problem">;
};

/**
 * Whether step 4 saved a copy of a page: "Saved", or "Couldn't save" with why. A page it hasn't
 * read yet shows nothing.
 */
export function PageStatus({ page }: PageStatusProps) {
  if (page.status === "saved") {
    return (
      <Badge variant="outline" className="border-pass/20 bg-pass-soft text-pass">
        <CircleCheck aria-hidden />
        Saved
      </Badge>
    );
  }

  if (page.status === "blocked") {
    return (
      <div className="flex flex-col items-start gap-1">
        <Badge variant="outline" className="border-fail/20 bg-fail-soft text-fail">
          <CircleX aria-hidden />
          Couldn&apos;t save
        </Badge>
        <p className="text-small text-fail">{formatPageProblem(page.problem ?? null)}</p>
      </div>
    );
  }

  return null;
}
