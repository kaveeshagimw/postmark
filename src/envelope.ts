import { moment } from "obsidian";
import { formatOpening, Letter, LetterState } from "./letters";

export interface EnvelopeOptions {
  letter: Letter;
  state: Exclude<LetterState, "open">;
  monogram: string;
  /** Play the stamping animation, for a letter that was sealed a moment ago. */
  justSealed: boolean;
  onBreak: (envelope: HTMLElement) => void;
  onOpenEarly: () => void;
}

/**
 * Builds the envelope that stands in for a sealed note. Everything is drawn
 * with DOM and CSS (styles.css); the wax is an inline SVG whose colours come
 * from the --postmark-* variables, so themes can restyle all of it.
 */
export function buildEnvelope(opts: EnvelopeOptions): HTMLElement {
  const { letter, state } = opts;
  const envelope = createDiv({ cls: "postmark-envelope" });
  envelope.dataset.state = state;
  envelope.dataset.path = letter.file.path;
  envelope.dataset.opens = letter.opensAt.toISOString();
  if (opts.justSealed) envelope.addClass("is-stamping");

  const card = envelope.createDiv({ cls: "postmark-card" });
  card.createDiv({ cls: "postmark-flap" });

  const stamp = card.createDiv({ cls: "postmark-stamp", attr: { "aria-hidden": "true" } });
  stamp.createSpan({ text: state === "sealed" ? "Opens" : "Arrived" });
  stamp.createSpan({ cls: "postmark-stamp-day", text: letter.opensAt.format("D MMM") });
  stamp.createSpan({ text: letter.opensAt.format("YYYY") });

  const seal = card.createDiv({ cls: "postmark-seal" });
  const glyph = (opts.monogram || letter.file.basename.charAt(0) || "✉").slice(0, 2).toUpperCase();
  // The wax is drawn twice and each copy clipped to one half, so the seal can split.
  for (const side of ["is-left", "is-right"]) {
    const half = seal.createDiv({ cls: `postmark-seal-half ${side}` });
    half.appendChild(waxSvg(letter.file.path, glyph));
  }
  seal.appendChild(crackSvg());

  const address = card.createDiv({ cls: "postmark-address" });
  address.createDiv({
    cls: "postmark-kicker",
    text: state === "sealed" ? "A letter, sealed" : "A letter has arrived",
  });
  address.createDiv({ cls: "postmark-title", text: letter.file.basename });
  const when = address.createDiv({ cls: "postmark-when" });
  fillWhen(when, letter, state);

  const actions = envelope.createDiv({ cls: "postmark-actions" });
  if (state === "arrived") {
    const button = actions.createEl("button", { cls: "mod-cta", text: "Break the seal" });
    button.addEventListener("click", () => opts.onBreak(envelope));
  } else {
    const button = actions.createEl("button", { cls: "postmark-early", text: "Open early…" });
    button.addEventListener("click", () => opts.onOpenEarly());
  }

  return envelope;
}

/** Refreshes the countdown line without rebuilding the envelope. */
export function updateEnvelope(envelope: HTMLElement, letter: Letter, state: LetterState): void {
  const when = envelope.querySelector<HTMLElement>(".postmark-when");
  if (when && state !== "open") fillWhen(when, letter, state);
}

function fillWhen(el: HTMLElement, letter: Letter, state: LetterState): void {
  el.empty();
  if (state === "sealed") {
    el.createSpan({ text: `Opens ${formatOpening(letter)}` });
    el.createSpan({ cls: "postmark-countdown", text: letter.opensAt.from(moment()) });
  } else {
    el.createSpan({ text: `Sealed until ${formatOpening(letter)}` });
  }
}

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attr: Record<string, string | number>): SVGElementTagNameMap[K] {
  return createSvg(tag, { attr });
}

/** A small seeded random, so each letter always gets the same blob of wax. */
function seeded(text: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function blobPath(seed: string): string {
  const rand = seeded(seed);
  const points = 22;
  const coords: [number, number][] = [];
  for (let i = 0; i < points; i++) {
    const angle = (i / points) * Math.PI * 2;
    const radius = 43 + rand() * 5;
    coords.push([50 + Math.cos(angle) * radius, 50 + Math.sin(angle) * radius]);
  }
  // A closed curve through the midpoints, using each point as the control.
  const mid = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(coords[points - 1], coords[0]);
  let d = `M${start[0].toFixed(1)} ${start[1].toFixed(1)}`;
  for (let i = 0; i < points; i++) {
    const p = coords[i];
    const m = mid(p, coords[(i + 1) % points]);
    d += ` Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}`;
  }
  return d + "Z";
}

function waxSvg(seed: string, glyph: string): SVGSVGElement {
  const root = svg("svg", { viewBox: "0 0 100 100", "aria-hidden": "true", class: "postmark-wax" });
  root.appendChild(svg("path", { d: blobPath(seed), class: "postmark-wax-pool" }));
  root.appendChild(svg("circle", { cx: 50, cy: 50, r: 31, class: "postmark-wax-ring" }));
  root.appendChild(svg("circle", { cx: 50, cy: 50, r: 26, class: "postmark-wax-ring is-inner" }));
  root.appendChild(svg("ellipse", { cx: 38, cy: 33, rx: 16, ry: 9, class: "postmark-wax-shine" }));
  const text = svg("text", { x: 50, y: 51, class: "postmark-wax-glyph", "text-anchor": "middle", "dominant-baseline": "central" });
  text.textContent = glyph;
  root.appendChild(text);
  return root;
}

function crackSvg(): SVGSVGElement {
  const root = svg("svg", { viewBox: "0 0 100 100", "aria-hidden": "true", class: "postmark-crack" });
  root.appendChild(svg("path", { d: "M50 4 L46 22 L54 36 L47 52 L55 66 L48 80 L52 96", pathLength: 1 }));
  return root;
}
