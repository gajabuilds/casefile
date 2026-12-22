/**
 * The admin's review of what research found: pure changes to its list of areas, the rules a link
 * must meet before it joins an area, and the request that saves the review. The engine applies
 * the same rules again; these only show a problem before anything is sent.
 */

/** What the review needs of a page: its link. */
type LinkedPage = { url: string };

/** What the review needs of an area: its name, and its pages. */
type ListedArea = { area: string; sources: LinkedPage[] };

/** What saving needs of an area: whether each of its pages was saved, as step 4 left it. */
type SavedArea = { sources: { status: string }[] };

/** What the engine takes to save a review. */
type ReviewRequest = ReturnType<typeof toReviewRequest>;

/** Why saving or confirming the review failed: a code, and the engine's reason if it gave one. */
export type ReviewFailure = { code: string; reason: string | null };

/** Where the admin's review stands, and what they can do next. The pipeline's page supplies it. */
export type SourceReview = {
  isEditing: boolean;
  isSaving: boolean;
  isConfirming: boolean;
  saveFailure: ReviewFailure | null;
  confirmFailure: ReviewFailure | null;
  startEditing: () => void;
  cancelEditing: () => void;
  save: (request: ReviewRequest) => void;
  confirm: () => void;
};

// Any space, tab or line break: a link has none.
const WHITESPACE = /\s/;

/** The areas without the one the admin removed. */
export function withoutArea<Area extends ListedArea>(areas: Area[], name: string): Area[] {
  return areas.filter((area) => area.area !== name);
}

/** The areas with one page taken out of one area. */
export function withoutPage<Area extends ListedArea>(
  areas: Area[],
  name: string,
  url: string,
): Area[] {
  return areas.map((area) => {
    if (area.area !== name) {
      return area;
    }

    const sources = area.sources.filter((source) => source.url !== url);
    return { ...area, sources };
  });
}

/** The areas with a page added at the end of one area. */
export function withPage<Area extends ListedArea>(
  areas: Area[],
  name: string,
  page: Area["sources"][number],
): Area[] {
  return areas.map((area) => {
    if (area.area !== name) {
      return area;
    }

    const sources = [...area.sources, page];
    return { ...area, sources };
  });
}

/** A page the admin adds by its link: its title is the link, and nothing has read it yet. */
export function addedPage(url: string) {
  return {
    url,
    title: url,
    reason: null,
    quote: null,
    origin: "admin" as const,
    status: "pending" as const,
    problem: null,
  };
}

/** What is wrong with a link the admin wants to add to an area, or null when it can be added. */
export function checkAddedLink(area: ListedArea, link: string): string | null {
  const url = parseLink(link);
  const isHttps = url?.protocol === "https:";
  const hasSite = (url?.hostname ?? "") !== "";
  const isOneWord = !WHITESPACE.test(link);
  const isWebLink = isHttps && hasSite && isOneWord;

  if (!isWebLink) {
    return "Enter the page's full address, starting with https://";
  }

  const isListed = area.sources.some((source) => source.url === link);
  return isListed ? "This page is already in this area." : null;
}

/** The request that saves the review: the description, and each area's page links in order. */
export function toReviewRequest(summary: string, areas: ListedArea[]) {
  return {
    summary: summary.trim(),
    areas: areas.map((area) => ({
      area: area.area,
      sourceUrls: area.sources.map((source) => source.url),
    })),
  };
}

/** The names of the areas with no page, which must get one, or go, before confirming. */
export function areasWithoutPage(areas: ListedArea[]): string[] {
  const emptyAreas = areas.filter((area) => area.sources.length === 0);
  return emptyAreas.map((area) => area.area);
}

/** Whether every page of every area has its saved copy, so nothing is left for step 4 to read. */
export function isEveryPageSaved(areas: SavedArea[]): boolean {
  const pages = areas.flatMap((area) => area.sources);
  return pages.every((page) => page.status === "saved");
}

/** Whether step 4 couldn't save a page, so the admin must remove or replace it. */
export function hasBlockedPage(areas: SavedArea[]): boolean {
  for (const area of areas) {
    const isBlocked = area.sources.some((source) => source.status === "blocked");
    if (isBlocked) {
      return true;
    }
  }

  return false;
}

function parseLink(link: string): URL | null {
  try {
    return new URL(link);
  } catch {
    return null;
  }
}
