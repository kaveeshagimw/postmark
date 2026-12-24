import { debounce, MarkdownView, normalizePath, Notice, Plugin, TFile } from "obsidian";
import { buildEnvelope, updateEnvelope } from "./envelope";
import { dateKey, formatOpening, isoDay, Letter, LetterState, parseSealDate, shortCountdown, stateOf } from "./letters";
import { ConfirmModal, LettersModal, ListedLetter, SealModal } from "./modals";
import { DEFAULT_SETTINGS, PostmarkSettings, PostmarkSettingTab, WAX_COLOURS } from "./settings";

interface PostmarkData {
  settings: PostmarkSettings;
  /** path -> the seal date it was opened for */
  opened: Record<string, string>;
  /** path -> the seal date its arrival was announced for */
  announced: Record<string, string>;
}

/** How long the seal takes to crack and the flap to open; matches styles.css. */
const BREAK_MS = 1500;

export default class PostmarkPlugin extends Plugin {
  settings: PostmarkSettings = { ...DEFAULT_SETTINGS };
  private opened: Record<string, string> = {};
  private announced: Record<string, string> = {};
  private letters = new Map<string, Letter>();
  private justSealed = new Set<string>();
  private breaking = new Set<string>();
  private watched = new WeakSet<HTMLElement>();

  private refreshSoon = debounce(() => this.refresh(), 100, true);
  private explorerSoon = debounce(() => this.decorateExplorer(), 100, true);

  async onload(): Promise<void> {
    await this.loadState();
    this.addSettingTab(new PostmarkSettingTab(this.app, this));
    this.applyBodyClasses();

    // Hide a sealed letter's text wherever Obsidian renders it: embeds and
    // hover previews as well as the reading view behind the envelope.
    this.registerMarkdownPostProcessor((el, ctx) => {
      const letter = this.letters.get(ctx.sourcePath);
      if (letter && this.stateOf(letter) !== "open") el.addClass("postmark-hidden-section");
    });

    this.addRibbonIcon("mail", "Show letters", () => this.showLetters());

    this.addCommand({
      id: "seal-note",
      name: "Seal this note…",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || file.extension !== "md") return false;
        if (!checking) this.seal(file);
        return true;
      },
    });

    this.addCommand({
      id: "open-early",
      name: "Open this letter early…",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        const letter = file && this.letters.get(file.path);
        if (!letter || this.stateOf(letter) !== "sealed") return false;
        if (!checking) this.openEarly(letter);
        return true;
      },
    });

    this.addCommand({
      id: "write-letter",
      name: "Write a letter to your future self",
      callback: () => void this.writeLetter(),
    });

    this.addCommand({
      id: "show-letters",
      name: "Show letters",
      callback: () => this.showLetters(),
    });

    this.registerEvent(
      this.app.metadataCache.on("changed", (file) => {
        this.updateLetter(file);
        this.refreshSoon();
      }),
    );
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        this.letters.delete(oldPath);
        if (file instanceof TFile) this.updateLetter(file);
        let moved = false;
        for (const record of [this.opened, this.announced]) {
          if (oldPath in record) {
            record[file.path] = record[oldPath];
            delete record[oldPath];
            moved = true;
          }
        }
        if (moved) void this.saveState();
        this.refreshSoon();
      }),
    );
    this.registerEvent(
      this.app.vault.on("delete", (file) => {
        this.letters.delete(file.path);
        this.refreshSoon();
      }),
    );
    this.registerEvent(this.app.workspace.on("file-open", () => this.refreshSoon()));
    this.registerEvent(this.app.workspace.on("layout-change", () => this.refreshSoon()));

    this.app.workspace.onLayoutReady(() => {
      this.rebuild();
      this.refresh();
    });

    // Letters arrive on their own: check once a minute.
    this.registerInterval(window.setInterval(() => this.refresh(), 60 * 1000));
  }

  onunload(): void {
    document.body.removeClasses([...this.waxClasses(), "postmark-no-motion"]);
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      if (!(leaf.view instanceof MarkdownView)) continue;
      leaf.view.containerEl.removeClass("postmark-is-sealed");
      leaf.view.contentEl.querySelector(":scope > .postmark-envelope")?.remove();
    }
    for (const leaf of this.app.workspace.getLeavesOfType("file-explorer")) {
      leaf.view.containerEl.querySelectorAll<HTMLElement>(".nav-file-title[data-postmark]").forEach((el) => {
        delete el.dataset.postmark;
        delete el.dataset.postmarkLabel;
      });
    }
  }

  // --- State -------------------------------------------------------------

  private async loadState(): Promise<void> {
    const data = ((await this.loadData()) ?? {}) as Partial<PostmarkData>;
    this.settings = { ...DEFAULT_SETTINGS, ...(data.settings ?? {}) };
    this.opened = data.opened ?? {};
    this.announced = data.announced ?? {};
  }

  private async saveState(): Promise<void> {
    const data: PostmarkData = { settings: this.settings, opened: this.opened, announced: this.announced };
    await this.saveData(data);
  }

  async saveSettings(): Promise<void> {
    await this.saveState();
    this.applyBodyClasses();
    this.rebuild();
    this.refresh();
  }

  private stateOf(letter: Letter): LetterState {
    return stateOf(letter, this.opened);
  }

  private rebuild(): void {
    this.letters.clear();
    for (const file of this.app.vault.getMarkdownFiles()) this.updateLetter(file);
  }

  private updateLetter(file: TFile): void {
    const frontmatter = this.app.metadataCache.getFileCache(file)?.frontmatter;
    const parsed = parseSealDate(frontmatter?.[this.settings.property]);
    if (parsed) this.letters.set(file.path, { file, opensAt: parsed.at, hasTime: parsed.hasTime });
    else this.letters.delete(file.path);
  }

  private motionAllowed(): boolean {
    return this.settings.animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  private waxClasses(): string[] {
    return Object.keys(WAX_COLOURS).map((key) => `postmark-wax-${key}`);
  }

  private applyBodyClasses(): void {
    document.body.removeClasses(this.waxClasses());
    document.body.addClass(`postmark-wax-${this.settings.wax}`);
    document.body.toggleClass("postmark-no-motion", !this.settings.animate);
  }

  // --- Drawing -----------------------------------------------------------

  private refresh(): void {
    this.announceArrivals();
    this.refreshViews();
    this.decorateExplorer();
  }

  private refreshViews(): void {
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const view = leaf.view;
      if (!(view instanceof MarkdownView)) continue;
      const existing = view.contentEl.querySelector<HTMLElement>(":scope > .postmark-envelope");
      if (existing && this.breaking.has(existing.dataset.path ?? "")) continue;

      const letter = view.file ? this.letters.get(view.file.path) : undefined;
      const state = letter ? this.stateOf(letter) : "open";
      if (!letter || state === "open") {
        existing?.remove();
        view.containerEl.removeClass("postmark-is-sealed");
        continue;
      }

      view.containerEl.addClass("postmark-is-sealed");
      if (
        existing &&
        existing.dataset.path === letter.file.path &&
        existing.dataset.state === state &&
        existing.dataset.opens === letter.opensAt.toISOString()
      ) {
        updateEnvelope(existing, letter, state);
        continue;
      }

      existing?.remove();
      const envelope = buildEnvelope({
        letter,
        state,
        monogram: this.settings.monogram,
        justSealed: this.justSealed.delete(letter.file.path) && this.motionAllowed(),
        onBreak: (el) => this.breakSeal(letter, el),
        onOpenEarly: () => this.openEarly(letter),
      });
      envelope.addClass(`postmark-wax-${this.settings.wax}`);
      view.contentEl.appendChild(envelope);
    }
  }

  private decorateExplorer(): void {
    for (const leaf of this.app.workspace.getLeavesOfType("file-explorer")) {
      const root = leaf.view.containerEl;
      this.watchExplorer(root);
      root.querySelectorAll<HTMLElement>(".nav-file-title[data-path]").forEach((el) => {
        const letter = this.settings.showInExplorer ? this.letters.get(el.dataset.path ?? "") : undefined;
        const state = letter ? this.stateOf(letter) : "open";
        if (!letter || state === "open") {
          delete el.dataset.postmark;
          delete el.dataset.postmarkLabel;
          return;
        }
        el.dataset.postmark = state;
        el.dataset.postmarkLabel = state === "sealed" ? shortCountdown(letter.opensAt) : "new";
      });
    }
  }

  /** The explorer renders items lazily (a folder's contents appear when it opens), so watch for new ones. */
  private watchExplorer(root: HTMLElement): void {
    if (this.watched.has(root)) return;
    this.watched.add(root);
    const observer = new MutationObserver(() => this.explorerSoon());
    observer.observe(root, { childList: true, subtree: true });
    this.register(() => observer.disconnect());
  }

  private announceArrivals(): void {
    const arrived: Letter[] = [];
    for (const letter of this.letters.values()) {
      if (this.stateOf(letter) !== "arrived") continue;
      const key = dateKey(letter);
      if (this.announced[letter.file.path] === key) continue;
      this.announced[letter.file.path] = key;
      arrived.push(letter);
    }
    if (!arrived.length) return;
    void this.saveState();
    if (!this.settings.notify) return;

    if (arrived.length > 3) {
      new Notice(
        createFragment((f) => {
          f.appendText(`✉ ${arrived.length} letters have arrived. `);
          const link = f.createEl("a", { text: "Show letters", href: "#" });
          link.addEventListener("click", (e) => {
            e.preventDefault();
            this.showLetters();
          });
        }),
        15000,
      );
      return;
    }
    for (const letter of arrived) {
      new Notice(
        createFragment((f) => {
          f.appendText("✉ A letter has arrived: ");
          const link = f.createEl("a", { text: letter.file.basename, href: "#" });
          link.addEventListener("click", (e) => {
            e.preventDefault();
            void this.app.workspace.getLeaf(false).openFile(letter.file);
          });
        }),
        15000,
      );
    }
  }

  // --- Actions -----------------------------------------------------------

  private seal(file: TFile): void {
    // Suggest the current date only while it's still to come; an arrived or
    // opened letter is being resealed, so start from the default instead.
    const current = this.letters.get(file.path);
    const suggested = current && this.stateOf(current) === "sealed" ? isoDay(current.opensAt) : null;
    new SealModal(this.app, file.basename, suggested, (date) => {
      void (async () => {
        delete this.opened[file.path];
        delete this.announced[file.path];
        this.justSealed.add(file.path);
        await this.saveState();
        await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
          fm[this.settings.property] = date;
        });
        const sealed = parseSealDate(date);
        if (sealed) new Notice(`Sealed until ${formatOpening({ file, opensAt: sealed.at, hasTime: false })}.`);
      })();
    }).open();
  }

  private openEarly(letter: Letter): void {
    new ConfirmModal(
      this.app,
      "Open this letter early?",
      `"${letter.file.basename}" was meant to stay sealed until ${formatOpening(letter)}. Opening it now changes that date to today.`,
      "Open it now",
      "Keep it sealed",
      () => {
        void (async () => {
          const today = isoDay(new Date());
          this.announced[letter.file.path] = today;
          await this.saveState();
          await this.app.fileManager.processFrontMatter(letter.file, (fm: Record<string, unknown>) => {
            fm[this.settings.property] = today;
          });
        })();
      },
    ).open();
  }

  private breakSeal(letter: Letter, envelope: HTMLElement): void {
    const path = letter.file.path;
    if (this.breaking.has(path)) return;
    this.breaking.add(path);
    const duration = this.motionAllowed() ? BREAK_MS : 0;
    envelope.addClass("is-breaking");
    window.setTimeout(() => {
      void (async () => {
        this.opened[path] = dateKey(letter);
        this.breaking.delete(path);
        await this.saveState();
        this.refresh();
        // Sections rendered while the letter was sealed were hidden; draw them again.
        for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
          if (leaf.view instanceof MarkdownView && leaf.view.file?.path === path) leaf.view.previewMode.rerender(true);
        }
      })();
    }, duration);
  }

  private showLetters(): void {
    const items: ListedLetter[] = [...this.letters.values()].map((letter) => ({ letter, state: this.stateOf(letter) }));
    new LettersModal(this.app, items, (item) => {
      void this.app.workspace.getLeaf(false).openFile(item.letter.file);
    }).open();
  }

  private async writeLetter(): Promise<void> {
    const folder = this.settings.lettersFolder ? normalizePath(this.settings.lettersFolder) : "";
    if (folder && !this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder);

    const base = `Letter written ${isoDay(new Date())}`;
    const pathFor = (n: number) => normalizePath(`${folder ? folder + "/" : ""}${base}${n > 1 ? ` (${n})` : ""}.md`);
    let n = 1;
    while (this.app.vault.getAbstractFileByPath(pathFor(n))) n++;

    const file = await this.app.vault.create(pathFor(n), `Dear future me,\n\nIt's ${new Intl.DateTimeFormat(undefined, { dateStyle: "long" }).format(new Date())} as I write this.\n\n`);
    await this.app.workspace.getLeaf(false).openFile(file);
    new Notice('When the letter is finished, run "Seal this note…" to seal it.');
  }
}
