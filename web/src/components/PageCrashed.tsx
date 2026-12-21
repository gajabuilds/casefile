import { CircleX, RotateCw } from "lucide-react";

import { Button } from "@/components/ui/button";

/** What a page shows when it crashes: plain words and a Reload button. */
export function PageCrashed() {
  function handleReload() {
    window.location.reload();
  }

  return (
    <section
      role="alert"
      className="flex flex-col items-start gap-4 rounded-lg border border-border bg-surface p-8 shadow-card"
    >
      <span className="flex size-10 items-center justify-center rounded-md bg-fail-soft text-fail">
        <CircleX size={20} aria-hidden />
      </span>
      <h1 className="text-title">This page stopped working</h1>
      <p className="text-muted">Reload the page to start again. Anything typed on it is lost.</p>
      <Button onClick={handleReload}>
        <RotateCw />
        Reload
      </Button>
    </section>
  );
}
