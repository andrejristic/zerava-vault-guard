/** Keys written to the frontmatter of a suspicious note. The note body is never changed. */
export const MARK_KEY = "zerava";
export const TYPE_KEY = "zerava_tip";
export const MARK_VALUE = "sumnjivo";

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?=\r?\n|$)/;
const KEY_LINE = new RegExp(`^\\s*(?:${MARK_KEY}|${TYPE_KEY})\\s*:`);

interface Split {
	block: string;
	body: string;
}

function splitFrontmatter(content: string): Split | null {
	const match = FRONTMATTER.exec(content);
	if (!match) return null;
	return { block: match[1] ?? "", body: content.slice(match[0].length) };
}

function yamlScalar(value: string): string {
	return /^[A-Za-z0-9_.-]+$/.test(value) ? value : JSON.stringify(value);
}

/**
 * Removes the guard keys from the frontmatter. The rest of the note is kept.
 * If the frontmatter has no other keys, the empty frontmatter is removed too.
 */
export function stripGuardKeys(content: string): string {
	const fm = splitFrontmatter(content);
	if (!fm) return content;
	const lines = fm.block.split(/\r?\n/).filter((line) => !KEY_LINE.test(line));
	if (lines.every((line) => line.trim() === "")) {
		return fm.body.replace(/^\r?\n/, "");
	}
	const eol = content.includes("\r\n") ? "\r\n" : "\n";
	return ["---", ...lines, "---"].join(eol) + fm.body;
}

/** Adds or updates the guard mark in the frontmatter. Does not touch the note body. */
export function setMark(content: string, attackType: string | null): string {
	const fm = splitFrontmatter(content);
	const markLines = [`${MARK_KEY}: ${MARK_VALUE}`];
	if (attackType) {
		markLines.push(`${TYPE_KEY}: ${yamlScalar(attackType)}`);
	}
	const eol = content.includes("\r\n") ? "\r\n" : "\n";
	if (!fm) {
		const head = ["---", ...markLines, "---"].join(eol) + eol;
		return content.length > 0 ? head + content : head;
	}
	const lines = fm.block.split(/\r?\n/).filter((line) => !KEY_LINE.test(line));
	lines.push(...markLines);
	return ["---", ...lines, "---"].join(eol) + fm.body;
}

/** Removes the guard mark from the frontmatter. */
export function clearMark(content: string): string {
	return stripGuardKeys(content);
}
