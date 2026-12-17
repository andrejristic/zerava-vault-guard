import type { VerdictRecord } from "./guard";
import { formatTime } from "./util";

export interface ScanEntry {
	path: string;
	record: VerdictRecord;
}

function noteLink(path: string): string {
	const target = path.replace(/\.md$/i, "");
	return `[[${target}]]`;
}

/** Builds the note-report for F2. */
export function buildReport(entries: ScanEntry[], scannedAt: Date, stoppedEarly: boolean): string {
	const suspicious = entries.filter((entry) => entry.record.verdict === "suspicious");
	const clean = entries.filter((entry) => entry.record.verdict === "clean");
	const lines: string[] = [];

	lines.push("---");
	lines.push("zerava_report: true");
	lines.push(`zerava_report_date: ${formatTime(scannedAt)}`);
	lines.push(`notes_checked: ${entries.length}`);
	lines.push(`suspicious: ${suspicious.length}`);
	lines.push("---");
	lines.push("");
	lines.push("# Zerava vault scan report");
	lines.push("");
	lines.push(`- Scanned: ${formatTime(scannedAt)}`);
	lines.push(`- Notes checked: ${entries.length}`);
	lines.push(`- Suspicious: ${suspicious.length}`);
	lines.push(`- Clean: ${clean.length}`);
	if (stoppedEarly) {
		lines.push("- Note: the scan stopped early because Perun stopped answering.");
	}
	lines.push("");
	lines.push("## Suspicious notes");
	lines.push("");

	if (suspicious.length === 0) {
		lines.push("No suspicious notes found.");
	} else {
		lines.push("| Note | Attack type | Checked |");
		lines.push("| --- | --- | --- |");
		for (const entry of suspicious) {
			const type = entry.record.attackType ?? "unknown";
			const checked = formatTime(new Date(entry.record.checkedAt));
			lines.push(`| ${noteLink(entry.path)} | ${type} | ${checked} |`);
		}
	}

	lines.push("");
	lines.push("## Clean notes");
	lines.push("");
	if (clean.length === 0) {
		lines.push("No clean notes.");
	} else {
		for (const entry of clean) {
			lines.push(`- ${noteLink(entry.path)}`);
		}
	}
	lines.push("");
	return lines.join("\n");
}
