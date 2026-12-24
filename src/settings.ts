import { App, PluginSettingTab, SettingDefinitionItem } from "obsidian";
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

type SettingKey = keyof PostmarkSettings;

/**
 * Declared rather than drawn by hand, so Obsidian can render the tab and
 * include every setting in its settings search.
 */
export class PostmarkSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: PostmarkPlugin) {
    super(app, plugin);
  }

  getSettingDefinitions(): SettingDefinitionItem<SettingKey>[] {
    return [
      {
        name: "Support Postmark",
        desc: "Postmark is free and always will be. If it has made your vault a nicer place, you can support it.",
        searchable: false,
        render: (setting) => {
          setting.settingEl.addClass("postmark-support");
          setting.controlEl.createEl("a", {
            cls: "postmark-coffee",
            text: "☕ Buy me a coffee",
            href: "https://buymeacoffee.com/kaveeshaonobsidian",
          });
        },
      },
      {
        name: "Seal property",
        desc: "The property that holds the date a note opens on. Any note with a date here is a letter.",
        control: { type: "text", key: "property", placeholder: DEFAULT_SETTINGS.property },
      },
      {
        name: "Letters folder",
        desc: "Where new letters to your future self are written.",
        control: { type: "folder", key: "lettersFolder", placeholder: DEFAULT_SETTINGS.lettersFolder },
      },
      {
        type: "group",
        heading: "Wax",
        items: [
          {
            name: "Wax colour",
            desc: "Themes that support Postmark may colour the wax themselves.",
            control: { type: "dropdown", key: "wax", options: { ...WAX_COLOURS } },
          },
          {
            name: "Monogram",
            desc: "One or two letters pressed into the wax. Leave empty to use the first letter of each note's name.",
            control: { type: "text", key: "monogram", placeholder: "K" },
          },
          {
            name: "Animate the seal",
            desc: "Stamp the wax when you seal a note, and crack it when you break the seal. Always off when your system asks for reduced motion.",
            control: { type: "toggle", key: "animate" },
          },
        ],
      },
      {
        type: "group",
        heading: "Arrivals",
        items: [
          {
            name: "Show seals in the file explorer",
            desc: "Mark letters with a seal and a countdown, such as 12d or 8mo.",
            control: { type: "toggle", key: "showInExplorer" },
          },
          {
            name: "Tell me when a letter arrives",
            desc: "Show a notice when a letter's date comes round.",
            control: { type: "toggle", key: "notify" },
          },
        ],
      },
    ];
  }

  getControlValue(key: string): unknown {
    return this.plugin.settings[key as SettingKey];
  }

  /** Tidies a few values, then saves through the plugin, which keeps its other data alongside. */
  async setControlValue(key: string, value: unknown): Promise<void> {
    const s = this.plugin.settings;
    switch (key as SettingKey) {
      case "property":
        s.property = String(value).trim() || DEFAULT_SETTINGS.property;
        break;
      case "lettersFolder":
        s.lettersFolder = String(value).trim();
        break;
      case "monogram":
        s.monogram = String(value).trim().slice(0, 2);
        break;
      case "wax":
        if (String(value) in WAX_COLOURS) s.wax = String(value) as WaxColour;
        break;
      case "showInExplorer":
      case "notify":
      case "animate":
        s[key as "showInExplorer" | "notify" | "animate"] = Boolean(value);
        break;
    }
    await this.plugin.saveSettings();
  }
}
