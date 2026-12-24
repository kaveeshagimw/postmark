# Postmark

Wax-sealed letters to your future self, for [Obsidian](https://obsidian.md).

Seal a note until a date you choose. Until then it's an envelope you can't read, with a wax seal and a countdown. On the day, a letter arrives, and you break the seal to read it.

Postmark is free and always will be. If it has made your vault a nicer place to think, you can [buy me a coffee](https://buymeacoffee.com/kaveeshaonobsidian). It helps me keep it working as Obsidian changes, and make the next thing.

<a href="https://www.buymeacoffee.com/kaveeshaonobsidian"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" width="217" height="60"></a>

![A sealed letter](./images/sealed.png)

<details>
<summary>More screenshots</summary>

**Sealing a note**

![The seal dialog](./images/seal-dialog.png)

</details>

## How it works

1. **Write.** Run **Write a letter to your future self** from the command palette, or open any note you like.
2. **Seal.** Run **Seal this note…** and pick a date: a month, six months, a year, five years, or any day you like. A wax seal is pressed onto the envelope, and the note's text is hidden.
3. **Wait.** In the file explorer, the letter carries a small seal and a countdown, such as `12d` or `8mo`.
4. **Receive.** When the date comes round, Postmark tells you a letter has arrived.
5. **Open.** Click **Break the seal**. The wax cracks, the flap opens, and the letter is yours to read.

The seal date lives in an ordinary property, `sealed-until`, so you can also seal a note by adding it yourself:

```yaml
---
sealed-until: 2027-12-24
---
```

A date opens at midnight, local time. Add a time if you want one: `2027-12-24T09:00`.

## Commands

| Command | What it does |
| --- | --- |
| Write a letter to your future self | Starts a new letter in your letters folder. |
| Seal this note… | Seals the current note until a date, or changes the date of a sealed one. |
| Open this letter early… | Asks first, then lets the letter arrive today. |
| Show letters | Lists every letter: arrived, still sealed, and opened. Also on the ribbon. |

## Settings

- **Seal property:** the property that holds the date. Change it if `sealed-until` clashes with something you already use.
- **Letters folder:** where new letters are written.
- **Wax colour:** crimson, burgundy, gold, forest green, navy, black, or your theme's accent.
- **Monogram:** one or two letters pressed into the wax. By default, each seal carries the first letter of its note's name.
- **Animate the seal:** the stamping and cracking animations. They're always off when your system asks for reduced motion.
- **Show seals in the file explorer** and **Tell me when a letter arrives.**

## A seal, not a lock

Postmark hides a letter. It doesn't encrypt it. The text is still in the file, so it can turn up in search results, in backlinks, and in any other app that opens your vault. Embeds and hover previews of a sealed letter come up blank. The seal is there to keep you from peeking by accident, the way an envelope does.

## What Postmark reads

To find your letters, Postmark looks at every note's properties, using the
index Obsidian already keeps. It doesn't read the text of your notes. It only
writes to a note when you seal it or open it early, and it makes no network
requests.

## For theme authors

Every colour and font comes from a few variables, so a theme can restyle the envelope without overriding any rules:

```css
body {
  --postmark-wax: #8a2335;
  --postmark-paper: #e8dcc4;
  --postmark-ink: #2a1b15;
  --postmark-ink-faint: #7a6656;
  --postmark-font: "EB Garamond", serif;
}
```

There are also hooks for more:

- `.postmark-is-sealed` on a markdown view showing a sealed letter.
- `.postmark-envelope[data-state="sealed" | "arrived"]`, with `.is-stamping` and `.is-breaking` while it animates.
- `.nav-file-title[data-postmark="sealed" | "arrived"]` in the file explorer, with the countdown in `data-postmark-label`.
- `.postmark-wax-<colour>` on the body, for the colour chosen in settings.

## Installing

Postmark isn't in the community plugin directory yet. Until it is, you can install it by hand:

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/kaveeshagimw/postmark/releases/latest).
2. Put them in a folder called `postmark` inside your vault's `.obsidian/plugins` folder.
3. Reload Obsidian, then turn on Postmark under **Settings → Community plugins**.

Postmark needs Obsidian 1.13 or later.

## Building

```sh
npm install
npm run dev     # rebuilds main.js as you edit
npm run build   # type-checks and builds a release copy
```

## Licence

[MIT](./LICENSE)
