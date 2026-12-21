import { createContext, use } from "react";

/** The two themes. tokens.css has a set of values for each. */
export type Theme = "light" | "dark";

/** The current theme and a way to switch it. ThemeProvider supplies it. */
export type ThemeContextValue = {
  theme: Theme;
  toggleTheme: () => void;
};

export const ThemeContext = createContext<ThemeContextValue | null>(null);

/** The current theme and a way to switch it. Works only inside ThemeProvider. */
export function useTheme(): ThemeContextValue {
  const value = use(ThemeContext);

  if (value === null) {
    throw new Error("useTheme() needs a ThemeProvider above it.");
  }

  return value;
}
