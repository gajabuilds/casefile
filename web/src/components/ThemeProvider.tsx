import { type ReactNode, useLayoutEffect, useMemo, useState } from "react";

import { type Theme, ThemeContext } from "@/hooks/useTheme";

type ThemeProviderProps = {
  children: ReactNode;
};

const STORAGE_KEY = "casefile-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/** Holds the theme: the user's last choice, else the system's. Puts `dark` on <html> to match. */
export function ThemeProvider({ children }: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(readInitialTheme);

  // <html> is outside React. Sync it before the browser paints, so the page never flashes.
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const value = useMemo(() => {
    function toggleTheme() {
      const nextTheme = theme === "dark" ? "light" : "dark";
      window.localStorage.setItem(STORAGE_KEY, nextTheme);
      setTheme(nextTheme);
    }

    return { theme, toggleTheme };
  }, [theme]);

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

function readInitialTheme(): Theme {
  const storedTheme = window.localStorage.getItem(STORAGE_KEY);

  if (storedTheme === "light" || storedTheme === "dark") {
    return storedTheme;
  }

  const prefersDark = window.matchMedia(DARK_QUERY).matches;
  return prefersDark ? "dark" : "light";
}
