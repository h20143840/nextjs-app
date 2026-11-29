// Typed separator for adding several items in one go, e.g. "Write tests; Fix login"
export const SEPARATOR = ";";

// Turn a text box's contents into separate items: one per line and/or
// separated by ";". Bullets/numbers at the start ("- ", "* ", "1. ", "[ ] ")
// are removed and empty parts are skipped.
//   splitItems("A; B\n- C")  ->  ["A", "B", "C"]
export function splitItems(text) {
  return text
    .split(/\r?\n/)
    .flatMap((line) => line.split(SEPARATOR))
    .map((part) =>
      part.replace(/^\s*(?:[-*•]\s+|\d+[.)]\s+|\[[ xX]?\]\s*)/, "").trim(),
    )
    .filter(Boolean);
}
