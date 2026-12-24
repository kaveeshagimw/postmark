import { App, PluginSettingTab, Setting } from "obsidian";
import type PostmarkPlugin from "./main";

export const WAX_COLOURS = {
  crimson: "Crimson",
  burgundy: "Burgundy",
  gold: "Gold",
  forest: "Forest green",
  navy: "Navy",
  black: "Black",
  accent: "Theme accent",
} as const;

export type WaxColour = keyof typeof WAX_COLOURS;

export interface PostmarkSettings {
  property: string;
  lettersFolder: string;
  wax: WaxColour;
  monogram: string;
  showInExplorer: boolean;
  notify: boolean;
  animate: boolean;
}

export const DEFAULT_SETTINGS: PostmarkSettings = {
  property: "sealed-until",
  lettersFolder: "Letters",
  wax: "crimson",
  monogram: "",
  showInExplorer: true,
  notify: true,
  animate: true,
};

export class PostmarkSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: PostmarkPlugin) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    const s = this.plugin.settings;

    const support = containerEl.createDiv({ cls: "postmark-support" });
    support.createSpan({ text: "Postmark is free and always will be. If it has made your vault a nicer place, you can support it." });
    support.createEl("a", {
      cls: "postmark-coffee",
      text: "☕ Buy me a coffee",
      href: "https://buymeacoffee.com/kaveeshaonobsidian",
    });

    new Setting(containerEl)
      .setName("Seal property")
      .setDesc("The property that holds the date a note opens on. Any note with a date here is a letter.")
      .addText((t) =>
        t.setPlaceholder(DEFAULT_SETTINGS.property).setValue(s.property).onChange(async (v) => {
          s.property = v.trim() || DEFAULT_SETTINGS.property;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName("Letters folder")
      .setDesc("Where new letters to your future self are written.")
      .addText((t) =>
        t.setPlaceholder(DEFAULT_SETTINGS.lettersFolder).setValue(s.lettersFolder).onChange(async (v) => {
          s.lettersFolder = v.trim();
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl).setName("Wax").setHeading();

    new Setting(containerEl)
      .setName("Wax colour")
      .setDesc("Themes that support Postmark may colour the wax themselves.")
      .addDropdown((d) => {
        for (const [key, label] of Object.entries(WAX_COLOURS)) d.addOption(key, label);
        d.setValue(s.wax).onChange(async (v) => {
          s.wax = v as WaxColour;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName("Monogram")
      .setDesc("One or two letters pressed into the wax. Leave empty to use the first letter of each note's name.")
      .addText((t) =>
        t.setPlaceholder("K").setValue(s.monogram).onChange(async (v) => {
          s.monogram = v.trim().slice(0, 2);
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName("Animate the seal")
      .setDesc("Stamp the wax when you seal a note, and crack it when you break the seal. Always off when your system asks for reduced motion.")
      .addToggle((t) =>
        t.setValue(s.animate).onChange(async (v) => {
          s.animate = v;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl).setName("Arrivals").setHeading();

    new Setting(containerEl)
      .setName("Show seals in the file explorer")
      .setDesc("Mark letters with a seal and a countdown, such as 12d or 8mo.")
      .addToggle((t) =>
        t.setValue(s.showInExplorer).onChange(async (v) => {
          s.showInExplorer = v;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName("Tell me when a letter arrives")
      .setDesc("Show a notice when a letter's date comes round.")
      .addToggle((t) =>
        t.setValue(s.notify).onChange(async (v) => {
          s.notify = v;
          await this.plugin.saveSettings();
        }),
      );
  }
}
