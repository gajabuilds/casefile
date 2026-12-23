import type { ReactNode } from "react";

import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import type { AdminSection } from "@/lib/adminAddress";
import type { EngineStatus } from "@/lib/engineStatus";

type AppShellProps = {
  section: AdminSection;
  breadcrumb: string[];
  engineStatus: EngineStatus;
  isDark: boolean;
  onToggleTheme: () => void;
  children: ReactNode;
};

/** The layout every admin page shares: the sidebar, the top bar, and the page in a centred column. */
export function AppShell({
  section,
  breadcrumb,
  engineStatus,
  isDark,
  onToggleTheme,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen lg:flex">
      <a
        href="#main"
        className="sr-only rounded-md bg-surface px-4 py-2 text-control focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-10"
      >
        Skip to content
      </a>

      <Sidebar section={section} engineStatus={engineStatus} />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar breadcrumb={breadcrumb} isDark={isDark} onToggleTheme={onToggleTheme} />

        <main id="main" className="px-4 py-8 sm:px-8 lg:py-12">
          <div className="mx-auto w-full max-w-content">{children}</div>
        </main>
      </div>
    </div>
  );
}
