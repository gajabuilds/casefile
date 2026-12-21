import { ChevronRight } from "lucide-react";

import { ThemeSwitch } from "@/components/ThemeSwitch";
import { cn } from "@/lib/cn";

type TopBarProps = {
  breadcrumb: string[];
  isDark: boolean;
  onToggleTheme: () => void;
};

/** The bar above every page: where the user is, and the theme switch. */
export function TopBar({ breadcrumb, isDark, onToggleTheme }: TopBarProps) {
  const lastIndex = breadcrumb.length - 1;

  return (
    <header className="flex h-16 items-center gap-4 border-b border-border bg-surface px-4 sm:px-8">
      <nav aria-label="Breadcrumb">
        <ol className="flex items-center gap-2 text-control text-faint">
          {breadcrumb.map((crumb, index) => {
            const isCurrent = index === lastIndex;
            const hasSeparator = index > 0;

            return (
              <li key={crumb} className="flex items-center gap-2">
                {hasSeparator && <ChevronRight aria-hidden />}
                <span
                  aria-current={isCurrent ? "page" : undefined}
                  className={cn(isCurrent && "font-medium text-foreground")}
                >
                  {crumb}
                </span>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="ml-auto">
        <ThemeSwitch isDark={isDark} onToggle={onToggleTheme} />
      </div>
    </header>
  );
}
