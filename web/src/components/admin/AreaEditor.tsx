import { Trash2, X } from "lucide-react";

import type { ResearchArea } from "@/api/builder";
import { AddPageForm } from "@/components/admin/AddPageForm";
import { PageStatus } from "@/components/admin/PageStatus";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatAreaName, formatHost } from "@/lib/formatResearch";

type AreaEditorProps = {
  area: ResearchArea;
  checkLink: (link: string) => string | null;
  onAddPage: (link: string) => void;
  onRemovePage: (url: string) => void;
  onRemoveArea: () => void;
};

/**
 * One KYC area while the admin edits: pages to remove, a link to add, or the area to drop. A
 * page step 4 couldn't save says why, so the admin knows which to remove or replace.
 */
export function AreaEditor(props: AreaEditorProps) {
  const { area, checkLink, onAddPage, onRemovePage, onRemoveArea } = props;
  const name = formatAreaName(area.area);
  const hasPages = area.sources.length > 0;

  return (
    <li className="flex flex-col gap-3 border-t border-border pt-4 first:border-t-0 first:pt-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-control font-semibold">{name}</h3>
          <p className="text-small text-muted">{area.reason}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onRemoveArea}>
          <Trash2 />
          Remove area <span className="sr-only">{name}</span>
        </Button>
      </div>

      {hasPages ? (
        <ul aria-label={`Pages for ${name}`} className="flex flex-col gap-2">
          {area.sources.map((source) => (
            <li
              key={source.url}
              className="flex items-start justify-between gap-3 rounded-md border border-border bg-subtle p-3"
            >
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-control font-medium break-words">{source.title}</span>
                <span className="font-mono text-caption break-all text-faint">
                  {formatHost(source.url)}
                </span>
                {source.origin === "admin" && (
                  <Badge variant="outline" className="border-review/20 bg-review-soft text-review">
                    Added by you
                  </Badge>
                )}
                <PageStatus page={source} />
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => {
                  onRemovePage(source.url);
                }}
              >
                <X />
                <span className="sr-only">Remove {source.title}</span>
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-small text-muted">No page yet. Add one below, or remove this area.</p>
      )}

      <AddPageForm areaName={name} checkLink={checkLink} onAdd={onAddPage} />
    </li>
  );
}
