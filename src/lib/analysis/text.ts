/** Text utilities shared by the resume and job-description parsers. */

const LIGATURES: Record<string, string> = {
  "ﬀ": "ff",
  "ﬁ": "fi",
  "ﬂ": "fl",
  "ﬃ": "ffi",
  "ﬄ": "ffl",
};

export const BULLET_CHARS = "•●▪■◦‣∙·○◆►▸➢✓✔-*–—";
const BULLET_RE = new RegExp(`^\\s*[${escapeForCharClass(BULLET_CHARS)}]\\s+`);

function escapeForCharClass(chars: string): string {
  return chars.replace(/[\\\]\-^]/g, "\\$&");
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Normalises text coming from PDFs and copy-paste: unifies line endings,
 * expands ligatures, straightens quotes, removes control characters and
 * collapses runs of whitespace while keeping line structure intact.
 */
export function normalizeText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[ﬀ-ﬄ]/g, (ch) => LIGATURES[ch] ?? ch)
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”‟]/g, '"')
    .replace(/ /g, " ")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function isBulletLine(line: string): boolean {
  return BULLET_RE.test(line);
}

export function stripBullet(line: string): string {
  return line.replace(BULLET_RE, "").trim();
}

export function wordCount(text: string): number {
  const matches = text.match(/[A-Za-z0-9][\w'+#./-]*/g);
  return matches ? matches.length : 0;
}

export const STOPWORDS = new Set(
  `a about above across after again against all also am an and any are as at be because been before being
  below between both but by can could did do does doing down during each either etc few for from further had
  has have having he her here hers him his how i if in into is it its itself just me more most my no nor not
  now of off on once only or other our ours out over own per same she should so some such than that the
  their them then there these they this those through to too under until up upon very via was we were what
  when where which while who whom why will with within without would you your yours yourself us plus
  including include includes like well new etc e.g i.e`.split(/\s+/),
);

/**
 * Words that appear in nearly every job posting and say nothing about the
 * role. Removing them keeps the keyword list focused on domain language.
 */
export const JOB_BOILERPLATE = new Set(
  `ability able experience experienced year years work working team teams role roles candidate candidates
  job position opportunity opportunities company strong excellent good great skills skill knowledge
  understanding familiarity proficiency proficient requirements required requirement preferred qualifications
  qualification responsibilities responsibility looking join help seeking ideal must nice bonus plus based
  equal employer applicants application apply salary benefits benefit range location remote hybrid office
  time full part day days week weeks month months degree related field bachelor bachelors master masters
  using use used build building develop developing development developer engineer engineers engineering
  software across support environment environments world class fast paced passionate passion etc other
  minimum basic hands hand demonstrated proven track record solid deep high quality level levels industry
  will may need needs want make making drive driving own ownership grow growth learn learning best
  including within new employees employee people culture mission value values competitive health
  insurance paid leave holidays policy disability veteran status race color religion gender sexual
  orientation identity national origin age pregnancy accommodation accommodations encourage diverse
  diversity inclusion inclusive us our we you your yourself intern interns internship write writing written
  built maintain maintaining improve improving design designing efficient clear interest exposure pursuing
  closely end ship shipping take part related familiar strongly preferably ideally looking`.split(/\s+/),
);

/** Lowercase word tokens, keeping tech punctuation such as c++, c#, node.js. */
export function tokenize(text: string): string[] {
  const tokens = text.toLowerCase().match(/[a-z][a-z0-9+#]*(?:[.-][a-z0-9+#]+)*/g);
  return tokens ?? [];
}

/**
 * A deliberately light stemmer. We only need "deployment" and "deployments",
 * or "optimize" and "optimizing", to collide; aggressive stemming produces
 * confusing keyword labels in the UI.
 */
export function stem(word: string): string {
  let w = word.toLowerCase();
  if (w.length <= 4) return w;
  for (const suffix of ["ations", "ation", "ments", "ment", "ings", "ing", "ies", "ers", "er", "ed", "es", "s"]) {
    if (w.endsWith(suffix) && w.length - suffix.length >= 4) {
      w = w.slice(0, -suffix.length);
      if (suffix === "ies") w += "y";
      break;
    }
  }
  if (w.endsWith("e") && w.length > 5) w = w.slice(0, -1);
  return w;
}

export function stemPhrase(phrase: string): string {
  return tokenize(phrase).map(stem).join(" ");
}

/** Returns a short excerpt around `index` for evidence display. */
export function excerpt(text: string, index: number, length: number, radius = 60): string {
  const start = Math.max(0, index - radius);
  const end = Math.min(text.length, index + length + radius);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < text.length ? "…" : "";
  return `${prefix}${text.slice(start, end).replace(/\s+/g, " ").trim()}${suffix}`;
}
