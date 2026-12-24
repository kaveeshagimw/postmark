import { App, Modal, Setting, SuggestModal } from "obsidian";
import { formatOpening, fromToday, isoDay, Letter, LetterState, parseSealDate, relativeTime, startOfToday } from "./letters";

/** Asks for the date a note should stay sealed until. */
export class SealModal extends Modal {
  private value: string;

  constructor(app: App, private noteName: string, current: string | null, private onSeal: (date: string) => void) {
    super(app);
    this.value = current ?? isoDay(fromToday(1, "year"));
  }

  onOpen(): void {
    const { contentEl } = this;
    this.titleEl.setText("Seal this letter");
    contentEl.createEl("p", {
      text: `"${this.noteName}" will be hidden behind a wax seal until the date you choose. On that day it arrives, and you can break the seal.`,
    });

    let input: HTMLInputElement;
    new Setting(contentEl)
      .setName("Sealed until")
      .addText((text) => {
        input = text.inputEl;
        input.type = "date";
        input.min = isoDay(fromToday(1, "day"));
        text.setValue(this.value).onChange((v) => (this.value = v));
      });

    const presets = new Setting(contentEl).setName("Or seal it for");
    const choices: [string, number, "month" | "year"][] = [
      ["A month", 1, "month"],
      ["Six months", 6, "month"],
      ["A year", 1, "year"],
      ["Five years", 5, "year"],
    ];
    for (const [label, amount, unit] of choices) {
      presets.addButton((b) =>
        b.setButtonText(label).onClick(() => {
          this.value = isoDay(fromToday(amount, unit));
          input.value = this.value;
        }),
      );
    }

    new Setting(contentEl)
      .addButton((b) => b.setButtonText("Cancel").onClick(() => this.close()))
      .addButton((b) =>
        b
          .setButtonText("Seal it")
          .setCta()
          .onClick(() => {
            const parsed = parseSealDate(this.value);
            if (!parsed || parsed.hasTime || parsed.at.getTime() <= startOfToday().getTime()) {
              input.addClass("postmark-invalid");
              input.focus();
              return;
            }
            this.close();
            this.onSeal(isoDay(parsed.at));
          }),
      );
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

/** A plain yes-or-no question. */
export class ConfirmModal extends Modal {
  constructor(
    app: App,
    private heading: string,
    private message: string,
    private yes: string,
    private no: string,
    private onYes: () => void,
  ) {
    super(app);
  }

  onOpen(): void {
    this.titleEl.setText(this.heading);
    this.contentEl.createEl("p", { text: this.message });
    new Setting(this.contentEl)
      .addButton((b) => b.setButtonText(this.no).onClick(() => this.close()))
      .addButton((b) =>
        b
          .setButtonText(this.yes)
          .setDestructive()
          .onClick(() => {
            this.close();
            this.onYes();
          }),
      );
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

export interface ListedLetter {
  letter: Letter;
  state: LetterState;
}

/** Every letter in the vault: arrived first, then sealed by date, then opened. */
export class LettersModal extends SuggestModal<ListedLetter> {
  constructor(app: App, private letters: ListedLetter[], private onChoose: (item: ListedLetter) => void) {
    super(app);
    this.setPlaceholder(letters.length ? "Find a letter…" : "No letters yet. Seal a note to send one.");
    this.emptyStateText = letters.length ? "No letter matches." : "No letters yet. Seal a note to send one.";
  }

  getSuggestions(query: string): ListedLetter[] {
    const q = query.toLowerCase();
    const order: Record<LetterState, number> = { arrived: 0, sealed: 1, open: 2 };
    return this.letters
      .filter((item) => item.letter.file.basename.toLowerCase().includes(q))
      .sort((a, b) => {
        if (a.state !== b.state) return order[a.state] - order[b.state];
        const diff = a.letter.opensAt.getTime() - b.letter.opensAt.getTime();
        return a.state === "open" ? -diff : diff;
      });
  }

  renderSuggestion(item: ListedLetter, el: HTMLElement): void {
    el.addClass("postmark-suggestion");
    el.dataset.state = item.state;
    el.createDiv({ cls: "postmark-suggestion-title", text: item.letter.file.basename });
    const when = formatOpening(item.letter);
    const note =
      item.state === "arrived" ? `Arrived ${when}. The seal is unbroken.` :
      item.state === "sealed" ? `Sealed until ${when} (${relativeTime(item.letter.opensAt)})` :
      `Opened, sealed until ${when}`;
    el.createDiv({ cls: "postmark-suggestion-note", text: note });
  }

  onChooseSuggestion(item: ListedLetter): void {
    this.onChoose(item);
  }
}
