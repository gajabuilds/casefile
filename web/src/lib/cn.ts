/** Joins class names, letting a later Tailwind class win over an earlier one it conflicts with. */

import { createCn } from "cn/config";

// The named text styles and shadows from styles/tokens.css. Without this list, `text-small` would
// be read as a colour and dropped when a `text-muted` follows it.
const TEXT_STYLES = [
  "display",
  "title",
  "heading",
  "body",
  "control",
  "small",
  "caption",
  "overline",
  "quote",
  "wordmark",
];
const SHADOWS = ["card", "button"];

/** Join class names; conflicting Tailwind classes resolve to the last one. */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [{ text: TEXT_STYLES }],
      shadow: [{ shadow: SHADOWS }],
    },
  },
});
