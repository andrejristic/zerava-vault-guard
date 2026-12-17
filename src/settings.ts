import { PluginSettingTab, Setting, type App, type SettingDefinitionItem } from "obsidian";
import type VaultGuardPlugin from "./main";
import { DEFAULT_PERUN_URL } from "./constants";

export interface VaultGuardSettings {
	/** Local address of the Perun guard. */
	perunUrl: string;
	/** Write the zerava: sumnjivo mark to the frontmatter of suspicious notes. */
	markFrontmatter: boolean;
}

export const DEFAULT_SETTINGS: VaultGuardSettings = {
	perunUrl: DEFAULT_PERUN_URL,
	markFrontmatter: true,
};

export class VaultGuardSettingTab extends PluginSettingTab {
	constructor(app: App, private readonly plugin: VaultGuardPlugin) {
		super(app, plugin);
	}

	/** Declarative settings for Obsidian 1.13 and later (settings search). */
	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			{
				name: "Perun URL",
				desc: "Local address of the Perun guard. The plugin sends note text only to this address.",
				control: { type: "text", key: "perunUrl", defaultValue: DEFAULT_PERUN_URL },
			},
			{
				name: "Mark suspicious notes in frontmatter",
				desc: "Adds zerava: sumnjivo and zerava_tip to the frontmatter of a suspicious note. The note text is not changed.",
				control: { type: "toggle", key: "markFrontmatter", defaultValue: true },
			},
		];
	}

	getControlValue(key: string): unknown {
		if (key === "perunUrl") return this.plugin.settings.perunUrl;
		if (key === "markFrontmatter") return this.plugin.settings.markFrontmatter;
		return undefined;
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		if (key === "perunUrl") {
			const text = typeof value === "string" ? value.trim() : "";
			this.plugin.settings.perunUrl = text.length > 0 ? text : DEFAULT_PERUN_URL;
		} else if (key === "markFrontmatter") {
			this.plugin.settings.markFrontmatter = value === true;
		}
		await this.plugin.saveSettings();
	}

	/** Fallback for Obsidian older than 1.13. */
	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName("Perun URL")
			.setDesc("Local address of the Perun guard. The plugin sends note text only to this address.")
			.addText((text) =>
				text
					.setPlaceholder(DEFAULT_PERUN_URL)
					.setValue(this.plugin.settings.perunUrl)
					.onChange(async (value) => {
						const next = value.trim();
						this.plugin.settings.perunUrl = next.length > 0 ? next : DEFAULT_PERUN_URL;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName("Mark suspicious notes in frontmatter")
			.setDesc("Adds zerava: sumnjivo and zerava_tip to the frontmatter of a suspicious note. The note text is not changed.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.markFrontmatter).onChange(async (value) => {
					this.plugin.settings.markFrontmatter = value;
					await this.plugin.saveSettings();
				}),
			);
	}
}
