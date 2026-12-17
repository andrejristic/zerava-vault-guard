import { requestUrl } from "obsidian";

export type Verdict = "clean" | "suspicious";

export interface PerunAnswer {
	version: number;
	verdict: Verdict;
	attack_type: string | null;
	reasons?: string[];
}

export type CheckResult =
	| { ok: true; verdict: Verdict; attackType: string | null }
	| { ok: false; error: string };

const REQUEST_TIMEOUT_MS = 15000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const timer = window.setTimeout(() => reject(new Error("timeout")), ms);
		promise.then(
			(value) => {
				window.clearTimeout(timer);
				resolve(value);
			},
			(error: unknown) => {
				window.clearTimeout(timer);
				reject(error instanceof Error ? error : new Error(String(error)));
			},
		);
	});
}

function checkUrl(base: string): string {
	const trimmed = base.trim().replace(/\/+$/, "");
	return `${trimmed}/zerava/check`;
}

/** Thin client for the local Perun guard. All detection logic lives in Perun. */
export class PerunClient {
	constructor(private readonly getBaseUrl: () => string) {}

	async check(path: string, text: string): Promise<CheckResult> {
		const url = checkUrl(this.getBaseUrl());
		try {
			const response = await withTimeout(
				requestUrl({
					url,
					method: "POST",
					contentType: "application/json",
					body: JSON.stringify({ version: 1, path, text }),
					throw: false,
				}),
				REQUEST_TIMEOUT_MS,
			);
			if (response.status < 200 || response.status >= 300) {
				return { ok: false, error: `HTTP ${response.status}` };
			}
			const answer = response.json as unknown as Partial<PerunAnswer>;
			if (answer.verdict !== "clean" && answer.verdict !== "suspicious") {
				return { ok: false, error: "invalid answer from Perun" };
			}
			const attackType = typeof answer.attack_type === "string" && answer.attack_type.length > 0 ? answer.attack_type : null;
			return { ok: true, verdict: answer.verdict, attackType };
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			return { ok: false, error: message };
		}
	}
}
