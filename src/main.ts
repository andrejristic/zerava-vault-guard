import { Plugin, TFile } from "obsidian";
import { DEFAULT_SETTINGS, VaultGuardSettingTab, type VaultGuardSettings } from "./settings";
import { PerunClient } from "./perun";
import { Guard, type VerdictRecord } from "./guard";
import { registerCommands } from "./commands";

interface PluginData {
	settings?: Partial<VaultGuardSettings>;
	verdicts?: Record<string, VerdictRecord>;
}

export default class VaultGuardPlugin extends Plugin {
	settings: VaultGuardSettings = { ...DEFAULT_SETTINGS };
	verdicts: Record<string, VerdictRecord> = {};
	perun!: PerunClient;
	guard!: Guard;
	private saveChain: Promise<void> = Promise.resolve();

	async onload(): Promise<void> {
		const data = (await this.loadData()) as PluginData | null;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, data?.settings ?? {});
		this.verdicts = data?.verdicts ?? {};

		this.perun = new PerunClient(() => this.settings.perunUrl);
		this.guard = new Guard(this);

		this.registerEvent(this.app.vault.on("create", (file) => this.guard.onVaultEvent(file)));
		this.registerEvent(this.app.vault.on("modify", (file) => this.guard.onVaultEvent(file)));
		this.registerEvent(
			this.app.vault.on("delete", (file) => {
				if (file instanceof TFile && this.verdicts[file.path]) {
					delete this.verdicts[file.path];
					this.scheduleSave();
				}
			}),
		);

		registerCommands(this);
		this.addSettingTab(new VaultGuardSettingTab(this.app, this));
	}

	onunload(): void {
		this.guard.dispose();
	}

	/** Save settings and verdicts to data.json. Writes run one after another. */
	writeData(): Promise<void> {
		this.saveChain = this.saveChain
			.then(() => this.saveData({ settings: this.settings, verdicts: this.verdicts }))
			.catch((error: unknown) => {
				console.error("Vault Guard: could not save data", error);
			});
		return this.saveChain;
	}

	saveSettings(): Promise<void> {
		return this.writeData();
	}

	scheduleSave(): void {
		void this.writeData();
	}
}
