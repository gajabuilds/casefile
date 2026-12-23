import { ArrowUpRight, BookOpen, FolderCheck, Layers, type LucideIcon } from "lucide-react";

import { EngineIndicator } from "@/components/EngineIndicator";
import { LogoMark } from "@/components/LogoMark";
import type { AdminSection } from "@/lib/adminAddress";
import { CASES_HREF } from "@/lib/caseAddress";
import { cn } from "@/lib/cn";
import type { EngineStatus } from "@/lib/engineStatus";
import { PIPELINES_HREF } from "@/lib/pipelineAddress";

type SidebarProps = {
  /** The part of the app that is open. */
  section: AdminSection;
  engineStatus: EngineStatus;
};

type SectionLinkProps = {
  /** The stage of the work it belongs to, above the link where there is room. */
  heading: string;
  label: string;
  href: string;
  icon: LucideIcon;
  isCurrent: boolean;
};

// The engine's interactive API docs, at the address the local proxy gives them (see Caddyfile).
const API_REFERENCE_URL = "http://api.casefile.localhost/docs";

const LINK_CLASSES =
  "flex items-center gap-3 rounded-md px-3 py-2 text-control focus-visible:outline-sidebar-brand";

/** The navy sidebar: brand, workspace, navigation, API docs and engine status. A top bar on phones. */
export function Sidebar({ section, engineStatus }: SidebarProps) {
  return (
    <aside className="flex items-center gap-4 bg-sidebar px-4 py-3 text-sidebar-foreground lg:sticky lg:top-0 lg:h-screen lg:w-62 lg:shrink-0 lg:flex-col lg:items-stretch lg:gap-8 lg:py-6 dark:lg:border-r dark:lg:border-sidebar-border">
      <a
        href="/"
        className="flex items-center gap-3 rounded-md focus-visible:outline-sidebar-brand lg:px-2"
      >
        <LogoMark className="size-8 lg:size-9" />
        <span className="text-wordmark text-sidebar-strong max-sm:sr-only">
          <span className="font-bold">Case</span>
          <span className="font-light text-sidebar-brand">file</span>
        </span>
      </a>

      <div className="hidden items-center gap-3 rounded-md border border-sidebar-border px-3 py-2 lg:flex">
        <span aria-hidden className="size-2 shrink-0 rounded-full bg-sidebar-warning" />
        <div className="flex flex-col">
          <span className="text-small font-medium text-sidebar-strong">Demo workspace</span>
          <span className="text-caption font-normal text-sidebar-muted">Synthetic data only</span>
        </div>
      </div>

      <nav aria-label="Main" className="flex gap-1 lg:flex-col lg:gap-6">
        <SectionLink
          heading="Setup"
          label="Pipelines"
          href={PIPELINES_HREF}
          icon={Layers}
          isCurrent={section === "pipelines"}
        />
        <SectionLink
          heading="Review"
          label="Cases"
          href={CASES_HREF}
          icon={FolderCheck}
          isCurrent={section === "cases"}
        />
      </nav>

      <div className="ml-auto flex items-center lg:mt-auto lg:ml-0 lg:flex-col lg:items-stretch lg:gap-1">
        <a
          href={API_REFERENCE_URL}
          target="_blank"
          rel="noreferrer"
          className={cn(
            LINK_CLASSES,
            "hidden transition hover:bg-sidebar-hover hover:text-sidebar-strong lg:flex",
          )}
        >
          <BookOpen />
          <span className="flex-1">API reference</span>
          <ArrowUpRight className="text-sidebar-muted" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
        <EngineIndicator status={engineStatus} />
      </div>
    </aside>
  );
}

function SectionLink({ heading, label, href, icon: Icon, isCurrent }: SectionLinkProps) {
  const stateClasses = isCurrent
    ? "bg-sidebar-active text-sidebar-strong"
    : "transition hover:bg-sidebar-hover hover:text-sidebar-strong";

  return (
    <div className="flex flex-col gap-2">
      <span className="hidden px-3 text-overline text-sidebar-muted uppercase lg:block">
        {heading}
      </span>
      <a
        href={href}
        aria-current={isCurrent ? "page" : undefined}
        className={cn(LINK_CLASSES, stateClasses)}
      >
        <Icon className={cn(isCurrent && "text-sidebar-brand")} />
        {label}
      </a>
    </div>
  );
}
