# Changelog

All notable changes to Postmark are recorded here. Versions follow
[semantic versioning](https://semver.org); each version is a git tag and a
GitHub release.

## 1.0.1

### Changed

- Needs Obsidian 1.13 or later. Settings now use Obsidian's declarative
  settings, so each one turns up in the settings search.
- Dates are handled with the browser's own date tools instead of Moment;
  they follow your system's language.
- The seal splits with clipping boxes rather than `clip-path`.
- Releases carry GitHub build attestations, so anyone can check the files
  were built from this repository.

## 1.0.0

First version.

- Seal any note until a date, through a command or the `sealed-until`
  property. Dates can carry a time.
- A sealed note shows as an envelope: a wax seal with a monogram, a
  cancellation stamp with the opening date, and a countdown. Its text is
  hidden in the reading view, Live Preview, embeds and hover previews.
- A notice when a letter arrives, and **Break the seal** to open it, with a
  crack-and-open animation (off under reduced motion, or in settings).
- **Open this letter early…**, with a confirmation.
- **Write a letter to your future self**, which starts a dated letter in a
  letters folder.
- **Show letters**, a searchable list of every letter, also on the ribbon.
- Seals and countdowns in the file explorer.
- A support link at the top of the settings.
- Wax colours (crimson, burgundy, gold, forest green, navy, black, theme
  accent) and a monogram setting.
- `--postmark-*` variables and data attributes for themes to style.
