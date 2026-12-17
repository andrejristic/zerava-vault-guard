/** Small, stable hash of a note text. Used to skip unchanged notes. */
export function hashText(text: string): string {
	let hash = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) {
		hash ^= text.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193);
	}
	return `${(hash >>> 0).toString(16)}:${text.length.toString(16)}`;
}

/** Local time as YYYY-MM-DD HH:mm. */
export function formatTime(date: Date): string {
	const pad = (value: number) => value.toString().padStart(2, "0");
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Local time as YYYY-MM-DD HH-mm, safe for a file name. */
export function formatFileStamp(date: Date): string {
	return formatTime(date).replace(":", "-");
}
