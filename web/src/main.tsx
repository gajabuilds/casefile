import "@/styles/index.css";

import { QueryClientProvider } from "@tanstack/react-query";
import { LucideProvider } from "lucide-react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { createQueryClient } from "@/api/queryClient";
import { App } from "@/App";
import { ThemeProvider } from "@/components/ThemeProvider";

const queryClient = createQueryClient();
const rootElement = document.getElementById("root");

if (rootElement === null) {
  throw new Error("index.html has no #root element to mount the app in.");
}

// Every icon is 16px with a 1.75 stroke unless it asks for 20px.
createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <LucideProvider size={16} strokeWidth={1.75}>
          <App />
        </LucideProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
);
