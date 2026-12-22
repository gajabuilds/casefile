/** Plain words for what research found: an area's name, a page's site, why it wasn't saved. */

// Each underscore in an area's snake_case name, such as "source_of_funds".
const UNDERSCORES = /_/g;

/** An area's name as the admin reads it: "source_of_funds" becomes "Source of funds". */
export function formatAreaName(area: string): string {
  const words = area.replace(UNDERSCORES, " ").trim();
  return capitalize(words);
}

/** The site a page is on, such as "www.sama.gov.sa", or the whole link if it can't be read. */
export function formatHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

// A title that is only a link, as the search gives for a file such as a PDF.
const LINK_TITLE = /^https?:\/\//;

// A file name's extension, such as ".pdf".
const FILE_EXTENSION = /\.[a-z0-9]+$/i;

// The dashes and underscores that join the words of a file name.
const WORD_JOINERS = /[-_]+/g;

/**
 * A page's title as the admin reads it. A title that is only a link, as a PDF often has, becomes
 * its file's name in words: ".../strengthening-controls.pdf" becomes "Strengthening controls
 * (PDF)". A link with no file name shows its site.
 */
export function formatPageTitle(title: string, url: string): string {
  const isLinkOnly = LINK_TITLE.test(title);

  if (!isLinkOnly) {
    return title;
  }

  const fileName = lastPathPart(url);

  if (fileName === "") {
    return formatHost(url);
  }

  const words = fileName.replace(FILE_EXTENSION, "").replace(WORD_JOINERS, " ").trim();
  const isPdf = fileName.toLowerCase().endsWith(".pdf");
  const name = capitalize(words);

  return isPdf ? `${name} (PDF)` : name;
}

/** "1 requirement", "2 requirements": a count with its noun. */
export function plural(count: number, noun: string): string {
  const word = count === 1 ? noun : `${noun}s`;
  return `${String(count)} ${word}`;
}

// Why step 4 couldn't save a page, keyed by the engine's problem codes, with what to do about it.
const PAGE_PROBLEMS: Record<string, string> = {
  unreachable:
    "The page couldn't be opened. The link may be broken, or the site may turn readers away.",
  too_short: "The page has too little text to be a regulation, such as an error or sign-in page.",
  too_long: "The page is too long to read in full. Link to the part you need instead.",
};

/** Why a page couldn't be saved, in plain words, or a general reason for a problem not listed. */
export function formatPageProblem(problem: string | null): string {
  const reason = problem === null ? undefined : PAGE_PROBLEMS[problem];
  return reason ?? "The page couldn't be saved.";
}

/** The last part of a link's path, decoded, such as "controls.pdf"; empty when there is none. */
function lastPathPart(url: string): string {
  try {
    const parts = new URL(url).pathname.split("/");
    const last = parts.filter((part) => part !== "").at(-1) ?? "";
    return decodeURIComponent(last);
  } catch {
    return "";
  }
}

/** The words with their first letter in capitals. */
function capitalize(words: string): string {
  const first = words.charAt(0).toUpperCase();
  return first + words.slice(1);
}
