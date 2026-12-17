import { Notice, TFile } from "obsidian";
import type VaultGuardPlugin from "./main";
import { clearMark } from "./frontmatter";
import { scanVault } from "./scan";

async function clearActiveMark(plugin: VaultGuardPlugin, file: TFile): Promise<void> {
	const content = await plugin.app.vault.read(file);
	const cleared = clearMark(content);
	if (cleared !== content) {
		plugin.guard.noteOwnWrite(file.path);
		await plugin.app.vault.modify(file, cleared);
	}
	if (plugin.verdicts[file.path]) {
		delete plugin.verdicts[file.path];
		plugin.scheduleSave();
	}
	new Notice(`Vault Guard: mark cleared from "${file.path}".`);
}

export function registerCommands(plugin: VaultGuardPlugin): void {
	plugin.addCommand({
		id: "scan-vault",
		name: "Scan vault for hidden instructions",
		callback: () => {
			void scanVault(plugin).catch((error: unknown) => {
				console.error("Vault Guard: scan failed", error);
				new Notice("Vault Guard: the scan failed. See the developer console for details.");
			});
		},
	});

	plugin.addCommand({
		id: "clear-mark",
		name: "Clear mark from the active note",
		checkCallback: (checking: boolean) => {
			const file = plugin.app.workspace.getActiveFile();
			if (!file || file.extension !== "md") return false;
			if (!checking) {
				void clearActiveMark(plugin, file).catch((error: unknown) => {
					console.error("Vault Guard: could not clear the mark", error);
				});
			}
			return true;
		},
	});
}
