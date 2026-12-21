import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";

type ThemeSwitchProps = {
  isDark: boolean;
  onToggle: () => void;
};

/** Switches between the light and dark themes. */
export function ThemeSwitch({ isDark, onToggle }: ThemeSwitchProps) {
  const label = isDark ? "Switch to light theme" : "Switch to dark theme";
  const Icon = isDark ? Sun : Moon;

  return (
    <Button variant="outline" size="icon" aria-label={label} title={label} onClick={onToggle}>
      <Icon />
    </Button>
  );
}
