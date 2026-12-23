# Web guide

Strict rules for every file in `web/`. The web app is one client of the engine's HTTP API, with no special access: anything it does, another system could do too. They add to the root [AGENTS.md](../AGENTS.md) and never contradict it. The tools below enforce most of them. Where a tool can't, a reviewer does.

## Toolchain

| Job | Tool | Setting |
|---|---|---|
| Build | Vite | React + TypeScript template |
| UI | React 19, Tailwind v4, shadcn/ui | `components.json`; icons from lucide-react |
| Fonts | `@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono` | self-hosted, imported in `styles/index.css` |
| Server data | TanStack Query | |
| API types | openapi-typescript | `npm run generate:api` writes `api/schema.ts` from the running engine |
| Format | prettier | print width 100, double quotes, trailing commas, `prettier-plugin-tailwindcss` |
| Lint | eslint 9 | `typescript-eslint` strict type-checked, `react-hooks`, `jsx-a11y`, `simple-import-sort` |
| Types | tsc (TypeScript 6.0) | `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` |
| Unit tests | vitest, Testing Library, user-event | jsdom |
| API mocks | MSW | mocks at the network level |

TypeScript stays on 6.0, the last release with a JavaScript API: typescript-eslint's type-checked rules and openapi-typescript both need it, and TypeScript 7 has none. eslint stays on 9 until `eslint-plugin-jsx-a11y` supports 10.

The npm scripts, which `make check` runs inside the `web` container:

| Script | Does |
|---|---|
| `npm run lint` | eslint |
| `npm run format:check` | prettier, without writing; `npm run format` writes |
| `npm run typecheck` | tsc |
| `npm test` | vitest, once |
| `npm run generate:api` | regenerates `api/schema.ts` from the engine's `/openapi.json` |

A file that fails `make check` is not done.

## Folder structure

```
web/
├── Dockerfile            # two targets: dev (Vite, live reload) and prod (built files served by nginx)
├── nginx.conf.template   # prod only: serves the app and forwards /api to the engine
├── index.html
├── vite.config.ts        # forwards /api to the engine; also the vitest setup
├── components.json       # shadcn/ui settings for its CLI
├── eslint.config.js      # the lint rules, enforcing this guide where a tool can
├── prettier.config.js    # formatting
├── public/
│   └── logo-mark.svg     # the Casefile mark: the favicon, the sidebar and the welcome card
└── src/
    ├── main.tsx              # mounts the app inside its providers
    ├── App.tsx               # picks the admin's or the customer's app, by the name it is opened at
    ├── AdminApp.tsx          # the admin's layout and page switcher
    ├── CustomerApp.tsx       # the customer's layout and page switcher
    ├── pages/                # one file per page: Admin, Pipeline, Cases, Results, Customer, Case
    ├── components/           # components used by more than one page: the shell, the theme, the error and loading cards
    │   ├── admin/            # components only the admin's pages use: Admin and Pipeline
    │   ├── customer/         # components only the customer's pages use: Customer and Case
    │   ├── results/          # components only the admin's pages for customers' cases use: Cases and Results
    │   └── ui/               # shadcn/ui components, left as generated
    ├── api/
    │   ├── schema.ts         # generated from the engine, never edited by hand
    │   ├── client.ts         # the one place that calls the engine; turns failures into ApiError
    │   ├── queryClient.ts    # when queries retry, and where failures are logged
    │   ├── health.ts         # the health check
    │   ├── builder.ts        # calls to the builder routes, up to confirming the sources
    │   ├── rules.ts          # calls to the builder's rules and approval routes
    │   └── checker.ts        # calls to the checker routes
    ├── hooks/                # custom hooks
    ├── lib/                  # small pure helpers
    ├── styles/
    │   ├── tokens.css        # the design system: every colour, size and font
    │   └── index.css         # Tailwind setup and base styles
    └── test/
        ├── setup.ts          # runs before every test file: matchers, MSW, a clean page
        ├── render.tsx        # renderWithProviders() and renderHookWithProviders()
        ├── server.ts         # the MSW server used by every test
        ├── handlers.ts       # default API responses, built from synthetic data
        ├── caseHandlers.ts   # the same for cases, with a pipeline customers can start on
        ├── uploadHandlers.ts # swaps for the upload and submit answers
        ├── facts.ts          # facts read on a document, one found and one not
        ├── findings.ts       # what the rules found to fix on a document
        ├── resultsHandlers.ts # answers for the admin's list of cases, findings and decision
        └── ruleReview.ts     # makeRuleReview(): the admin's review of the rules, as components get it
```

`api/builder.ts` and `api/checker.ts` mirror the engine's builder and checker routes, function for function. The builder's rules and approval routes are in `api/rules.ts`, which keeps both files under the size limit.

`pages/` holds the admin's four pages. `AdminPage.tsx`, the list of pipelines and the form for a new one, and `PipelinePage.tsx`, one pipeline's setup, both use `components/admin/`. `CasesPage.tsx`, the list of every customer's case, and `ResultsPage.tsx`, what the checks found on one and the admin's decision, both use `components/results/`. It also holds the customer's two: `CustomerPage.tsx`, where the link they were sent starts their case, and `CasePage.tsx`, the documents they need, their uploads, Submit, what was read on each, and what to fix. Both use `components/customer/`.

## Addresses

One web app serves both people, each at their own address:

| Address | Who | Pages |
|---|---|---|
| http://admin.casefile.localhost | the admin | Admin, Pipeline, Cases, Results |
| http://customer.casefile.localhost | the customer | Customer, Case |

On the admin's address, `?pipeline=pip_…` opens that pipeline's page, `?page=cases` the list of cases, and `?case=case_…` one case, so a refresh, a failure or a shared link keeps it open. `AdminApp.tsx` reads the address through `hooks/useAdminAddress.ts`, and the browser's Back button follows it.

On the customer's address, `?pipeline=pip_…` is the link the admin sends, the same for every customer. Once a customer starts, `?case=case_…` is their own case. `CustomerApp.tsx` reads both through `hooks/useCustomerAddress.ts`, and shows the page for it. The customer never sees the admin's sidebar or pages, and reads errors in their own words, from `lib/caseErrorMessages.ts`.

Caddy sends both names to the same `web` service. `App.tsx` picks the app from `window.location.hostname`: a name that starts with `customer.` shows the customer's, and any other shows the admin's.

## Where new code goes

| Adding | Goes in | Also add |
|---|---|---|
| A page | `pages/<Name>Page.tsx` | its entry in the page switcher in `AdminApp.tsx` or `CustomerApp.tsx`, a folder `components/<name>/` |
| A component one page uses | `components/<page>/<Name>.tsx` | `<Name>.test.tsx` beside it if it has behaviour |
| A component two or more pages use | `components/<Name>.tsx` | move it here from a page folder as soon as a second page needs it |
| A shadcn/ui component | `components/ui/`, through the shadcn CLI only | nothing; never edit it by hand |
| A hook | `hooks/use<Name>.ts` | a test if it holds logic |
| An API call | `api/builder.ts`, `api/rules.ts` or `api/checker.ts`, matching the engine route | regenerate `api/schema.ts` first |
| A pure helper | `lib/<name>.ts` | `<name>.test.ts` beside it |
| A design token | `styles/tokens.css`, both themes | its row in the design system tables below |

Folder names are lowercase single words. Component files are PascalCase, everything else camelCase.

## File layout

Every component file follows this order:

```tsx
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import type { Finding } from "@/api/schema";

type FindingCardProps = {
  finding: Finding;
  onOpenQuote: (finding: Finding) => void;
};

/** One rule result, with the quote that supports it. */
export function FindingCard({ finding, onOpenQuote }: FindingCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  function handleToggle() {
    setIsExpanded((current) => !current);
  }

  return (
    <article className="rounded-xl border p-4">
      <Badge variant={statusVariant(finding.status)}>{finding.status}</Badge>
      ...
    </article>
  );
}

function statusVariant(status: Finding["status"]) {
  ...
}
```

1. Imports
2. Types
3. The exported component
4. Helpers, in the order the component uses them

## Components

- Function components only.
- One exported component per file. The file name matches it: `FindingCard.tsx`.
- Named exports only. No default exports.
- Props type is named `<Component>Props` and destructured in the signature.
- Under 120 lines. If it grows, split it into smaller components.
- Components show data and raise events. They don't fetch, and they hold no business logic.
- Pages fetch data through hooks and pass it down. `AdminApp.tsx` and `CustomerApp.tsx` count as pages: they read the theme, and the admin's reads the engine's status, for the layout.
- `ThemeProvider` is the one component that imports from `hooks/`: it supplies the context `useTheme` reads. Every other component gets the theme through props.

## Naming

| Kind | Convention | Example |
|---|---|---|
| Components | PascalCase | `FindingCard` |
| Hooks | `use` + noun | `useCaseFile` |
| Event props | `on` + event | `onApprove` |
| Event handlers | `handle` + event | `handleApprove` |
| Booleans | `is` / `has` / `should` | `isLoading`, `hasQuote` |
| Constants | UPPER_SNAKE_CASE | `MAX_UPLOAD_MB` |
| Files | PascalCase for components, camelCase otherwise | `FindingCard.tsx`, `formatDate.ts` |

- No abbreviations: `document`, not `doc`; `button`, not `btn`.
- Names match the engine. A `Finding` in Python is a `Finding` in TypeScript.

## Types

- No `any`. No `!` non-null assertions.
- No `as` casts, except inside `api/` where response data enters the app.
- Fixed sets of values are string unions, never TypeScript `enum`.
- API types come from `api/schema.ts`. Never redefine an engine type by hand.
- Use `type`, not `interface`, for consistency.

## Data and state

- Server data goes through TanStack Query hooks in `hooks/`. No `fetch` inside components.
- Local UI state uses `useState`. No global store.
- Derive values during render instead of copying them into state.
- `useEffect` is for syncing with something outside React. Not for deriving data and not for fetching.

## API calls

- Every call to the engine is a function in `api/builder.ts`, `api/rules.ts` or `api/checker.ts`, named after its engine route handler in camelCase: `get_case` becomes `getCase`.
- Functions take and return types from `api/schema.ts`. Nothing outside `api/` knows about URLs, methods or headers.
- Query keys come from one factory per part, never written inline:

```ts
export const caseKeys = {
  all: ["cases"] as const,
  detail: (caseId: string) => ["cases", caseId] as const,
};
```

- Hooks wrap these functions: `useCase(caseId)` for queries, `useStartChecks()` for mutations.
- Polling for background work lives in the hook. It stops as soon as the status is `done` or `failed`.

## Errors

**From the API**

- `api/` is the only place that reads responses. Any non-2xx response becomes an `ApiError` with `code`, `message` and `traceId`.
- Components and hooks never inspect raw responses or status numbers.

**What the user sees**

- Messages come from `lib/errorMessages.ts`, which maps each error `code` to plain words. Never show a raw engine message, a status number or a stack trace.
- Every message says what to do next: "This file can't be read. Upload a clearer scan."
- Show the trace id small and selectable, as "Reference: 4bf92f35", so a problem can be traced.
- A finding with status `fix` is a result, not an error. It's shown in the results, never as a red error banner.

**Where it shows**

| Failure | Shown as |
|---|---|
| A form field is invalid | inline, under the field |
| Setting up a pipeline fails | on the setup card: the step that failed, what to do, and Retry or Edit request; the form keeps what the user typed |
| An action fails (save, upload, approve) | a toast, and the form keeps what the user typed |
| A page can't load its data | an error state in place of the content, with a Retry button |
| A component crashes | the page's `ErrorBoundary` fallback, with a Reload button |

- Every page is wrapped in an `ErrorBoundary`.
- Every query has three designed states: loading, error and empty. None of them is a blank screen.

**Retries**

- Queries retry once on network errors and never on 4xx responses.
- Mutations never retry on their own. The user decides.

**Catching**

- No empty `catch`. No `catch` that only logs.

## Logging

- No `console.log` in committed code. eslint's `no-console` rule enforces it.
- All logging goes through `lib/logger.ts`, the only file allowed to use `console`.
- Errors are logged with their `code` and `traceId`, so they match the engine's logs.
- Never log document contents, form values or personal data.

## Design system

Every visual value lives in one file, `styles/tokens.css`, as a CSS variable. Tailwind reads the variables through `@theme`. Components use Tailwind classes that point at tokens, never raw values.

Change a token and the whole app changes. No component needs editing.

### Theme

- Light and dark themes are two sets of the same variables: `:root` for light, `.dark` for dark.
- `ThemeProvider` puts the `dark` class on `<html>`. It starts from the system setting and remembers the user's choice in `localStorage`.
- Components never check the theme. They use semantic tokens, and the tokens switch.

### Colour

Brand colours come from the Casefile logo. Where a design colour failed WCAG AA, the token is a shade deeper.

| Token | Light | Dark | Use |
|---|---|---|---|
| `background` | `#F6F8FB` | `#0B1220` | page |
| `surface` | `#FFFFFF` | `#111A2E` | cards, panels |
| `subtle` | `#F8FAFC` | `#0E1627` | card footers, ids and quotes set apart |
| `accent` | `#F1F5F9` | `#1A2540` | hover background of quiet buttons |
| `border` | `#E2E8F0` | `#1E293B` | dividers, card edges |
| `border-strong` | `#CBD5E1` | `#334155` | inputs, steps still to come |
| `foreground` | `#0F172A` | `#E2E8F0` | main text |
| `muted` | `#475569` | `#94A3B8` | secondary text |
| `faint` | `#5F6E85` | `#7D8BA3` | hints, metadata, placeholders |
| `primary` | `#0F766E` | `#2DD4BF` | main actions, focus ring, work in progress |
| `primary-foreground` | `#FFFFFF` | `#042F2E` | text on `primary` |
| `primary-soft` | `#F0FDFA` | `primary` at 12% | background behind work in progress |

The sidebar stays navy in both themes:

| Token | Light | Dark | Use |
|---|---|---|---|
| `sidebar` | `#0B1220` | `#080D19` | the sidebar; a shade darker than the dark page |
| `sidebar-foreground` | `#CBD5E1` | same | nav items |
| `sidebar-strong` | `#FFFFFF` | same | the wordmark, the current page |
| `sidebar-muted` | `#94A3B8` | same | labels, the engine's status |
| `sidebar-border` | `#1E293B` | same | dividers |
| `sidebar-hover`, `sidebar-active` | `#131D30`, `#14233A` | same | nav item on hover, the current page |
| `sidebar-brand` | `#5EEAD4` | same | "file" in the wordmark, focus outlines |
| `sidebar-online`, `sidebar-warning`, `sidebar-offline` | `#34D399`, `#FBBF24`, `#F87171` | same | the engine's status dot, the demo badge |

Status colours, one per finding result. Each has a text colour and a soft background, `pass-soft` and so on: a 50 shade on light, the text colour at 12% on dark.

| Token | Light | Dark | Meaning |
|---|---|---|---|
| `pass` | `#047857` | `#34D399` | the check passed |
| `fix` | `#B45309` | `#FBBF24` | the customer can fix it (re-upload, missing page) |
| `fail` | `#B91C1C` | `#F87171` | the check failed; the admin must look |
| `review` | `#1D4ED8` | `#60A5FA` | waiting on a person |

- Components use semantic names only: `bg-surface`, `text-muted`, `text-fail`. Never `bg-slate-50` or `text-red-600`.
- shadcn/ui components read their own names: `input`, `ring`, `card`, `secondary`, `muted-foreground`, `destructive` and the like. `tokens.css` points each one at a Casefile colour above. Our own components use the Casefile names only.
- Text and background pairs meet WCAG AA contrast (4.5:1 for body text) in both themes.

### Typography

- Fonts: **Inter** for the interface, **JetBrains Mono** for quotes from documents, ids and numbers that need to line up. Both are self-hosted, no font CDN.
- Use the named text styles only. No one-off font sizes.

| Style | Size / line height | Weight | Use |
|---|---|---|---|
| `text-display` | 30 / 38, tracking −0.02em | 600 | page title, once per page |
| `text-title` | 24 / 32, tracking −0.015em | 600 | section title, the title of a status card |
| `text-heading` | 18 / 28 | 600 | card title |
| `text-body` | 15 / 24 | 400 | default text |
| `text-control` | 14 / 20 | 400 | nav items, links, step names, dense text |
| `text-small` | 13 / 20 | 400 | labels, hints, table cells |
| `text-caption` | 12 / 16 | 500 | badges, metadata |
| `text-overline` | 11 / 16, tracking 0.06em, uppercase | 600 | small group labels |
| `text-quote` | 14 / 22, mono | 400 | evidence quoted from a document, ids |
| `text-wordmark` | 21 / 28, tracking −0.02em | 700 and 300 | the Casefile wordmark only: bold "Case", light "file" |

### Spacing

- A 4px grid. Use these steps only: `1` (4px), `2` (8px), `3` (12px), `4` (16px), `6` (24px), `8` (32px), `12` (48px), `16` (64px).
- Inside a component: `2` to `4`. Between components: `6` to `8`. Between page sections: `12` to `16`.
- Use `gap` on flex and grid layouts instead of margins on children.

### Shape and depth

| Token | Value | Use |
|---|---|---|
| `radius-sm` | 6px | small marks: ids, focus outlines on links |
| `radius-md` | 10px | buttons, inputs, callouts, icon tiles |
| `radius-lg` | 14px | cards, panels |
| `radius-full` | round | badges, status dots, step markers |
| `shadow-card` | soft, one layer | cards on the light theme; dark uses borders instead |
| `shadow-button` | soft, one layer | the main button on a card, light theme only |

- Motion is for feedback only, using Tailwind's default `transition` timing. No custom animations.

### Layout

- Content width: at most `1120px` (`max-w-content`), centred.
- The sidebar sits on the left from `lg` up. Below `lg` it becomes a bar across the top.
- Breakpoints: Tailwind defaults (`sm`, `md`, `lg`). Design for `lg` first. Every page still works at `sm`.
- Icons: lucide-react, sizes `16` and `20` only, stroke `1.75`.

## Styling

- Tailwind classes only, pointing at tokens. No inline `style` objects. No raw hex, px or font sizes in components.
- No CSS files beyond `styles/tokens.css` and `styles/index.css`.
- Class order is sorted by the prettier Tailwind plugin.
- Conditional classes use `cn()` from `lib/cn.ts`. It's shadcn's `cn` package, told about the text styles and shadows in `tokens.css`.
- shadcn/ui components import `cn` from the package directly, as generated, so it doesn't know the named text styles. Don't pass `text-small` and the like to a shadcn component's `className`: it would read them as colours.
- shadcn/ui components in `components/ui/` stay as generated, so upgrades stay easy. They read the same tokens. Customise by wrapping them.
- Every screen is checked in both themes before it's done.

## Text on screen

- The admin reads at most two lines before deciding to read more. A status line, a note, a hint or an error message fits in two lines. Cut a long one rather than wrap it.
- Text the AI writes, such as why research picked an area, can still run long. Show it with `ShortText`, which cuts it to two lines with Show more. The length it cuts at lives in `lib/shortText.ts`.
- The why behind a note goes under a Details fold, so the note itself stays one short line.
- What Casefile fixed by itself is folded into one line, "Casefile fixed 3 mistakes in what it read", which opens to list each fix.

## Accessibility

- Use semantic elements: `button` for actions, `a` for navigation, `main`, `nav`, `section`, `article`.
- Every input has a label. Every image has `alt` text.
- Everything works with the keyboard.
- Status is never shown by colour alone. A failed check has a label or icon as well.

## Comments

- Every exported component and hook has a one-line JSDoc comment.
- Comments explain why, not what.
- No commented-out code.

## Tests

**Where tests live**

- Unit tests sit next to the file they test: `FindingCard.tsx` and `FindingCard.test.tsx`.

**Names**

- `describe` names the component. `it` is a sentence about behaviour: `it("shows the quote when the finding is expanded")`.

**Rendering**

- Always render with `renderWithProviders()` from `test/render.tsx`. It gives a fresh query client with retries off, and the theme.

**Finding elements**

- Find elements the way a user would, in this order: `getByRole`, `getByLabelText`, `getByText`.
- `getByTestId` only when nothing else works, with a comment saying why.
- Never `querySelector`, class names or component internals.

**Interacting**

- Use `userEvent`, never `fireEvent`. Always `await` it.
- Wait for results with `findBy…` queries, never with timers.

**The API**

- MSW intercepts requests at the network level. Components and hooks are never mocked.
- Default responses live in `test/handlers.ts`. A test overrides one handler to set up its case, like an error response.

**What every page test covers**

- The loading state, the error state with its Retry button, the empty state and the loaded state.

**Not allowed**

- Snapshot tests of markup. They break on every change and catch nothing.
- Tests of shadcn/ui components or generated API types.
