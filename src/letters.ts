import { moment, TFile } from "obsidian";

/**
 * A letter is any note whose seal property holds a valid date.
 *
 * - sealed:  the date is still to come; the note is an envelope.
 * - arrived: the date has passed, but the seal hasn't been broken yet.
 * - open:    the seal was broken (for this date); the note reads normally.
 */
export type LetterState = "sealed" | "arrived" | "open";

export interface Letter {
  file: TFile;
  opensAt: moment.Moment;
  /** True when the property held a time as well as a date. */
  hasTime: boolean;
}

const FORMATS = [
  "YYYY-MM-DD",
  "YYYY-MM-DDTHH:mm",
  "YYYY-MM-DDTHH:mm:ss",
  "YYYY-MM-DD HH:mm",
];

/** Reads a seal date from a frontmatter value. Date-only values open at local midnight. */
export function parseSealDate(value: unknown): { at: moment.Moment; hasTime: boolean } | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  const at = moment(text, FORMATS, true);
  if (!at.isValid()) return null;
  return { at, hasTime: text.length > 10 };
}

/** The key used to remember that a letter was opened or announced for one particular date. */
export function dateKey(letter: Letter): string {
  return letter.opensAt.format(letter.hasTime ? "YYYY-MM-DDTHH:mm" : "YYYY-MM-DD");
}

export function stateOf(letter: Letter, opened: Record<string, string>, now = moment()): LetterState {
  if (letter.opensAt.isAfter(now)) return "sealed";
  return opened[letter.file.path] === dateKey(letter) ? "open" : "arrived";
}

/** A compact countdown for the file explorer: 5h, 12d, 8mo, 3y. */
export function shortCountdown(opensAt: moment.Moment, now = moment()): string {
  const hours = opensAt.diff(now, "hours", true);
  if (hours < 1) return "<1h";
  if (hours < 24) return `${Math.ceil(hours)}h`;
  const days = Math.ceil(opensAt.diff(now, "days", true));
  if (days < 100) return `${days}d`;
  const months = Math.round(opensAt.diff(now, "months", true));
  if (months < 24) return `${months}mo`;
  return `${Math.round(opensAt.diff(now, "years", true))}y`;
}

export function formatOpening(letter: Letter): string {
  return letter.opensAt.format(letter.hasTime ? "LLL" : "LL");
}
