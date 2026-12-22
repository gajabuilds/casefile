/** When a text is too long to read at a glance, so the screen shows two lines and a Show more. */

// About two lines of a card on a laptop screen. Longer text is cut to two lines until the admin
// opens it. On a phone a shorter text may wrap to more lines, but nothing is cut without Show more.
export const SHORT_TEXT_MAX_CHARACTERS = 160;

/** Whether the text runs past two lines, so it is cut with a Show more. */
export function isLongText(text: string): boolean {
  return text.length > SHORT_TEXT_MAX_CHARACTERS;
}
