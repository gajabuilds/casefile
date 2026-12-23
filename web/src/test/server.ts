/** The MSW server every test uses: it answers the app's calls to the engine at the network level. */

import { setupServer } from "msw/node";

import { caseHandlers } from "@/test/caseHandlers";
import { handlers } from "@/test/handlers";

export const server = setupServer(...handlers, ...caseHandlers);
