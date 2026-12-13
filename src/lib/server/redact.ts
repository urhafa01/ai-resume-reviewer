import "server-only";

/**
 * Removes direct identifiers before resume text leaves the server for a
 * third-party model. The analysis does not need a candidate's email, phone
 * number or profile URLs, so there is no reason to send them.
 */
const PATTERNS: Array<[RegExp, string]> = [
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]"],
  [/(https?:\/\/)?(www\.)?(linkedin|github|gitlab)\.com\/[\w\-/.%]+/gi, "[profile-url]"],
  [/https?:\/\/[^\s)]+/gi, "[url]"],
  [/(?<!\w)(\+?\d{1,3}[\s.-]?)?(\(\d{2,4}\)|\d{2,4})[\s.-]\d{3,4}[\s.-]\d{3,4}(?!\w)/g, "[phone]"],
  [/\b\d{3}-\d{2}-\d{4}\b/g, "[id-number]"],
];

export interface RedactionResult {
  text: string;
  redactions: number;
}

export function redactPii(input: string): RedactionResult {
  let redactions = 0;
  let text = input;
  for (const [pattern, replacement] of PATTERNS) {
    text = text.replace(pattern, () => {
      redactions += 1;
      return replacement;
    });
  }
  return { text, redactions };
}
