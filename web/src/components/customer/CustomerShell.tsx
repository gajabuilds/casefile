import type { ReactNode } from "react";

import { LogoMark } from "@/components/LogoMark";
import { ThemeSwitch } from "@/components/ThemeSwitch";

type CustomerShellProps = {
  isDark: boolean;
  onToggleTheme: () => void;
  children: ReactNode;
};

/** The customer's layout: a slim bar with the brand, and one narrow column that suits a phone. */
export function CustomerShell({ isDark, onToggleTheme, children }: CustomerShellProps) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-2xl items-center gap-3 px-4 sm:px-6">
          <LogoMark className="size-8" />
          <span className="text-wordmark">
            <span className="font-bold">Case</span>
            <span className="font-light text-primary">file</span>
          </span>
          <div className="ml-auto">
            <ThemeSwitch isDark={isDark} onToggle={onToggleTheme} />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 lg:py-12">{children}</main>

      <footer className="mx-auto w-full max-w-2xl px-4 pb-8 text-small text-faint sm:px-6">
        This is a demo. Never use your real documents here.
      </footer>
    </div>
  );
}
