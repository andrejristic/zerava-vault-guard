import { Notice, TFile, type TAbstractFile } from "obsidian";
import type VaultGuardPlugin from "./main";
import { hashText } from "./util";
import { setMark, stripGuardKeys } from "./frontmatter";
import { PERUN_DOWNLOAD_URL } from "./constants";

const DEBOUNCE_MS = 1500;
const OWN_WRITE_TTL_MS = 10000;
const OFFLINE_NOTICE_MS = 5 * 60 * 1000;
const MAX_FILE_BYTES = 1024 * 1024;

export interface VerdictRecord {
	hash: string;
	verdict: "clean" | "suspicious";
	attackType: string | null;
	checkedAt: number;
}

export type CheckOutcome =
	| { kind: "checked"; record: VerdictRecord }
	| { kind: "skipped" }
	| { kind: "offline" };

/**
 * F1: checks a note on create and modify.
 * The plugin sends the text to Perun and marks suspicious notes in the frontmatter.
 * It never deletes or changes the note text.
 */
export class Guard {
	private timers = new Map<string, number>();
	private ownWrites = new Map<string, number>();
	private lastOfflineNotice = 0;

	constructor(private readonly plugin: VaultGuardPlugin) {}

	/** Tell the guard that the plugin itself will write this path. */
	noteOwnWrite(path: string): void {
		this.ownWrites.set(path, Date.now() + OWN_WRITE_TTL_MS);
	}

	onVaultEvent(abstract: TAbstractFile): void {
		if (!(abstract instanceof TFile)) return;
		const file = abstract;
		if (file.extension !== "md") return;

		const until = this.ownWrites.get(file.path);
		if (until !== undefined) {
			this.ownWrites.delete(file.path);
			if (Date.now() < until) return;
		}

		const previous = this.timers.get(file.path);
		if (previous !== undefined) window.clearTimeout(previous);
		const timer = window.setTimeout(() => {
			this.timers.delete(file.path);
			void this.checkFile(file).catch((error: unknown) => {
				console.error("Vault Guard: check failed", error);
			});
		}, DEBOUNCE_MS);
		this.timers.set(file.path, timer);
	}

	/** Check one note. Used by F1 and by the vault scan (F2). */
	async checkFile(file: TFile, force = false): Promise<CheckOutcome> {
		if (file.extension !== "md") return { kind: "skipped" };
		if (file.stat.size > MAX_FILE_BYTES) return { kind: "skipped" };

		const content = await this.plugin.app.vault.read(file);
		const plain = stripGuardKeys(content);
		const hash = hashText(plain);

		if (!force) {
			const cached = this.plugin.verdicts[file.path];
			if (cached && cached.hash === hash) {
				return { kind: "checked", record: cached };
			}
		}

		if (plain.trim().length === 0) {
			const record: VerdictRecord = {
				hash,
				verdict: "clean",
				attackType: null,
				checkedAt: Date.now(),
			};
			this.plugin.verdicts[file.path] = record;
			this.plugin.scheduleSave();
			return { kind: "checked", record };
		}

		const result = await this.plugin.perun.check(file.path, plain);
		if (!result.ok) {
			this.notifyOffline(result.error);
			return { kind: "offline" };
		}

		const record: VerdictRecord = {
			hash,
			verdict: result.verdict,
			attackType: result.attackType,
			checkedAt: Date.now(),
		};
		this.plugin.verdicts[file.path] = record;
		this.plugin.scheduleSave();

		if (record.verdict === "suspicious") {
			await this.onSuspicious(file, record);
		}
		return { kind: "checked", record };
	}

	private async onSuspicious(file: TFile, record: VerdictRecord): Promise<void> {
		const type = record.attackType ?? "unknown type";
		new Notice(`Vault Guard: "${file.path}" is suspicious (${type}).`);
		if (this.plugin.settings.markFrontmatter) {
			await this.markFile(file, record.attackType);
		}
	}

	/** Write the frontmatter mark. The note body stays the same. */
	async markFile(file: TFile, attackType: string | null): Promise<void> {
		const content = await this.plugin.app.vault.read(file);
		const marked = setMark(content, attackType);
		if (marked === content) return;
		this.noteOwnWrite(file.path);
		await this.plugin.app.vault.modify(file, marked);
	}

	private notifyOffline(error: string): void {
		const now = Date.now();
		if (now - this.lastOfflineNotice < OFFLINE_NOTICE_MS) return;
		this.lastOfflineNotice = now;
		new Notice(
			`Vault Guard: Perun is not available at ${this.plugin.settings.perunUrl} (${error}). Download and start Perun from ${PERUN_DOWNLOAD_URL}.`,
			10000,
		);
	}

	dispose(): void {
		for (const timer of this.timers.values()) window.clearTimeout(timer);
		this.timers.clear();
		this.ownWrites.clear();
	}
}
