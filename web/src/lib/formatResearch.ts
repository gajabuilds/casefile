/** Plain words for what research found: an area's name, and the site a page is on. */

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
