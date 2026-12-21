import { useEffect } from "react";

/** Scrolls the window to the top each time `view` changes, as opening a new page would. */
export function useScrollToTop(view: string) {
  // The window's scroll position is outside React: without this, a new view opens where the
  // last one was scrolled to, for example halfway down the form.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view]);
}
