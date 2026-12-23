/** Runs before every test file: DOM matchers, the MSW server, and a clean page and address. */

import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";

import { server } from "@/test/server";

beforeAll(() => {
  // A call no handler answers is a test bug, not a pass.
  server.listen({ onUnhandledFrame: "error" });
  sendFormsAsText();
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  window.localStorage.clear();
  document.documentElement.className = "";
  // The address can name a pipeline; each test starts from the list of pipelines.
  window.history.replaceState(null, "", "/");
});

afterAll(() => {
  server.close();
});

// jsdom has no matchMedia. ThemeProvider reads it to follow the system, which tests set to light.
Object.defineProperty(window, "matchMedia", {
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

// jsdom doesn't scroll. useScrollToTop calls scrollTo on every view change; tests spy on it.
Object.defineProperty(window, "scrollTo", {
  value: () => undefined,
  writable: true,
});

/**
 * Send a form to the MSW server as text, each file as its name: "type=iqama&file=iqama.pdf".
 * Vitest can't read a jsdom file's bytes, so a form with a file never leaves the page otherwise.
 */
function sendFormsAsText() {
  const send = globalThis.fetch;

  globalThis.fetch = (input, init) => {
    if (!(init?.body instanceof FormData)) {
      return send(input, init);
    }

    const fields = new URLSearchParams();
    init.body.forEach((value, name) => {
      fields.append(name, value instanceof File ? value.name : value);
    });

    return send(input, { ...init, body: fields.toString() });
  };
}
