/** Plain words for what research found: an area's name, a page's site, why it wasn't saved. */

// Each underscore in an area's snake_case name, such as "source_of_funds".
const UNDERSCORES = /_/g;

/** An area's name as the admin reads it: "source_of_funds" becomes "Source of funds". */
export function formatAreaName(area: string): string {
  const words = area.replace(UNDERSCORES, " ").trim();
  const first = words.charAt(0).toUpperCase();

  return first + words.slice(1);
}

/** The site a page is on, such as "www.sama.gov.sa", or the whole link if it can't be read. */
export function formatHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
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
