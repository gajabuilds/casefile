/** Renders components and hooks the way the app does: with a query client, the theme and icons. */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, renderHook } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LucideProvider } from "lucide-react";
import type { ReactElement, ReactNode } from "react";

import { ThemeProvider } from "@/components/ThemeProvider";

type ProvidersProps = {
  children: ReactNode;
};

type HookOptions<Props> = {
  initialProps?: Props;
};

/** Render a component inside the app's providers, with a user to drive it. */
export function renderWithProviders(ui: ReactElement) {
  const user = userEvent.setup();
  const result = render(ui, { wrapper: createProviders() });

  return { user, ...result };
}

/** Run a hook inside the app's providers. */
export function renderHookWithProviders<Result, Props>(
  hook: (props: Props) => Result,
  options: HookOptions<Props> = {},
) {
  return renderHook(hook, { ...options, wrapper: createProviders() });
}

/** A fresh query client per test, with retries off so a failure shows at once. */
function createProviders() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return function Providers({ children }: ProvidersProps) {
    return (
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <LucideProvider size={16} strokeWidth={1.75}>
            {children}
          </LucideProvider>
        </ThemeProvider>
      </QueryClientProvider>
    );
  };
}
