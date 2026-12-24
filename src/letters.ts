import { TFile } from "obsidian";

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
  opensAt: Date;
  /** True when the property held a time as well as a date. */
  hasTime: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const SEAL_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/;

/** Reads a seal date from a frontmatter value. Date-only values open at local midnight. */
export function parseSealDate(value: unknown): { at: Date; hasTime: boolean } | null {
  if (typeof value !== "string") return null;
  const match = SEAL_DATE.exec(value.trim());
  if (!match) return null;
  const [year, month, day, hour, minute, second] = match.slice(1).map((part) => (part ? Number(part) : 0));
  if (hour > 23 || minute > 59 || second > 59) return null;
  const at = new Date(year, month - 1, day, hour, minute, second);
  // Reject dates that rolled over, such as 2027-02-30.
  if (at.getFullYear() !== year || at.getMonth() !== month - 1 || at.getDate() !== day) return null;
  return { at, hasTime: match[4] !== undefined };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** A date as YYYY-MM-DD, in local time: the form the seal property takes. */
export function isoDay(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function startOfToday(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

/** Today plus some days, months or years, at midnight. */
export function fromToday(amount: number, unit: "day" | "month" | "year"): Date {
  const date = startOfToday();
  if (unit === "day") date.setDate(date.getDate() + amount);
  else if (unit === "month") date.setMonth(date.getMonth() + amount);
  else date.setFullYear(date.getFullYear() + amount);
  return date;
}

/** The key used to remember that a letter was opened or announced for one particular date. */
export function dateKey(letter: Letter): string {
  const day = isoDay(letter.opensAt);
  return letter.hasTime ? `${day}T${pad(letter.opensAt.getHours())}:${pad(letter.opensAt.getMinutes())}` : day;
}

export function stateOf(letter: Letter, opened: Record<string, string>, now = new Date()): LetterState {
  if (letter.opensAt.getTime() > now.getTime()) return "sealed";
  return opened[letter.file.path] === dateKey(letter) ? "open" : "arrived";
}

/** A compact countdown for the file explorer: 5h, 12d, 8mo, 3y. */
export function shortCountdown(opensAt: Date, now = new Date()): string {
  const ms = opensAt.getTime() - now.getTime();
  const hours = ms / (60 * 60 * 1000);
  if (hours < 1) return "<1h";
  if (hours < 24) return `${Math.ceil(hours)}h`;
  const days = Math.ceil(ms / DAY_MS);
  if (days < 100) return `${days}d`;
  const months = Math.round(days / 30.44);
  if (months < 24) return `${months}mo`;
  return `${Math.round(days / 365.25)}y`;
}

/** "December 24, 2027", or with a time when the seal has one. Follows the system's language. */
export function formatOpening(letter: Letter): string {
  const options: Intl.DateTimeFormatOptions = letter.hasTime
    ? { dateStyle: "long", timeStyle: "short" }
    : { dateStyle: "long" };
  return new Intl.DateTimeFormat(undefined, options).format(letter.opensAt);
}

/** "in a month", "in 3 days", "yesterday". */
export function relativeTime(date: Date, now = new Date()): string {
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  const ms = date.getTime() - now.getTime();
  const minutes = Math.round(ms / 60000);
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  const hours = Math.round(ms / 3600000);
  if (Math.abs(hours) < 24) return rtf.format(hours, "hour");
  const days = Math.round(ms / DAY_MS);
  if (Math.abs(days) < 30) return rtf.format(days, "day");
  if (Math.abs(days) < 365) return rtf.format(Math.round(days / 30.44), "month");
  return rtf.format(Math.round(days / 365.25), "year");
}

/** The two halves of the cancellation stamp: "24 Dec" and "2027". */
export function stampLines(date: Date): [string, string] {
  return [date.toLocaleDateString(undefined, { day: "numeric", month: "short" }), String(date.getFullYear())];
}
