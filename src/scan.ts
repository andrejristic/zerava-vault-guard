import { Notice, TFile } from "obsidian";
import type VaultGuardPlugin from "./main";
import type { ScanEntry } from "./report";
import { buildReport } from "./report";
import { REPORT_PREFIX } from "./constants";
import { formatFileStamp } from "./util";

export function isReportNote(file: TFile): boolean {
	return file.basename.startsWith(REPORT_PREFIX);
}

/**
 * F2: checks every Markdown note in the vault and writes a report note.
 * Suspicious notes get the same frontmatter mark as in F1.
 */
export async function scanVault(plugin: VaultGuardPlugin): Promise<void> {
	const files = plugin.app.vault.getMarkdownFiles().filter((file) => !isReportNote(file));
	if (files.length === 0) {
		new Notice("Vault Guard: there are no notes to scan.");
		return;
	}

	new Notice(`Vault Guard: scanning ${files.length} notes…`);
	const entries: ScanEntry[] = [];
	let stoppedEarly = false;

	for (const file of files) {
		const outcome = await plugin.guard.checkFile(file, true);
		if (outcome.kind === "offline") {
			stoppedEarly = true;
			break;
		}
		if (outcome.kind === "checked") {
			entries.push({ path: file.path, record: outcome.record });
		}
	}

	if (entries.length === 0) {
		new Notice("Vault Guard: scan stopped. Perun is not available.");
		return;
	}

	const now = new Date();
	const reportPath = await createReportNote(plugin, entries, now, stoppedEarly);
	const suspicious = entries.filter((entry) => entry.record.verdict === "suspicious").length;
	const tail = stoppedEarly ? " The scan stopped early." : "";
	new Notice(`Vault Guard: scan finished. ${suspicious} suspicious of ${entries.length} notes.${tail} Report: ${reportPath}`, 10000);
}

async function createReportNote(
	plugin: VaultGuardPlugin,
	entries: ScanEntry[],
	now: Date,
	stoppedEarly: boolean,
): Promise<string> {
	const base = `${REPORT_PREFIX} ${formatFileStamp(now)}`;
	let path = `${base}.md`;
	let counter = 2;
	while (plugin.app.vault.getAbstractFileByPath(path)) {
		path = `${base} ${counter}.md`;
		counter++;
	}
	plugin.guard.noteOwnWrite(path);
	const content = buildReport(entries, now, stoppedEarly);
	const file = await plugin.app.vault.create(path, content);
	await plugin.app.workspace.getLeaf(false).openFile(file);
	return path;
}
