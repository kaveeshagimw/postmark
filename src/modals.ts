import { App, Modal, moment, Setting, SuggestModal } from "obsidian";
import { formatOpening, Letter, LetterState } from "./letters";

/** Asks for the date a note should stay sealed until. */
export class SealModal extends Modal {
  private value: string;

  constructor(app: App, private noteName: string, current: string | null, private onSeal: (date: string) => void) {
    super(app);
    this.value = current ?? moment().add(1, "year").format("YYYY-MM-DD");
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
        input.min = moment().add(1, "day").format("YYYY-MM-DD");
        text.setValue(this.value).onChange((v) => (this.value = v));
      });

    const presets = new Setting(contentEl).setName("Or seal it for");
    const choices: [string, number, moment.unitOfTime.DurationConstructor][] = [
      ["A month", 1, "month"],
      ["Six months", 6, "months"],
      ["A year", 1, "year"],
      ["Five years", 5, "years"],
    ];
    for (const [label, amount, unit] of choices) {
      presets.addButton((b) =>
        b.setButtonText(label).onClick(() => {
          this.value = moment().add(amount, unit).format("YYYY-MM-DD");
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
            const date = moment(this.value, "YYYY-MM-DD", true);
            if (!date.isValid() || !date.isAfter(moment(), "day")) {
              input.addClass("postmark-invalid");
              input.focus();
              return;
            }
            this.close();
            this.onSeal(date.format("YYYY-MM-DD"));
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
          .setWarning()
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
        const diff = a.letter.opensAt.valueOf() - b.letter.opensAt.valueOf();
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
      item.state === "sealed" ? `Sealed until ${when} (${item.letter.opensAt.fromNow()})` :
      `Opened, sealed until ${when}`;
    el.createDiv({ cls: "postmark-suggestion-note", text: note });
  }

  onChooseSuggestion(item: ListedLetter): void {
    this.onChoose(item);
  }
}
