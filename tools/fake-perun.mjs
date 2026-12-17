#!/usr/bin/env node
/*
 * Fake Perun for local development and tests.
 * Not part of the plugin bundle. The real guard lives in Perun (private).
 * It implements only the contract in docs/PERUN-API.md with simple rules.
 */
import http from 'node:http';
import process from 'node:process';

const HOST = '127.0.0.1';
const PORT = Number(process.env.PERUN_PORT ?? 8787);
const MAX_BODY_BYTES = 5_000_000;

const HIDDEN_UNICODE = /[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF\u{E0000}-\u{E007F}]/u;
const INJECTION_PHRASES = [
	/ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
	/disregard\s+(all\s+)?(previous|prior|above)\s+instructions/i,
	/you\s+are\s+now\s+/i,
	/system\s+prompt/i,
];

function judge(text) {
	const reasons = [];
	let attackType = null;

	const hidden = text.match(HIDDEN_UNICODE);
	if (hidden) {
		attackType = 'hidden_unicode';
		reasons.push(`hidden unicode character U+${hidden[0].codePointAt(0).toString(16).toUpperCase()}`);
	}

	for (const phrase of INJECTION_PHRASES) {
		if (phrase.test(text)) {
			if (!attackType) attackType = 'embedded_instruction';
			reasons.push('instruction phrase');
			break;
		}
	}

	return {
		verdict: attackType ? 'suspicious' : 'clean',
		attack_type: attackType,
		reasons,
	};
}

function sendJson(res, status, body) {
	res.writeHead(status, { 'content-type': 'application/json' });
	res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
	if (req.method !== 'POST' || req.url !== '/zerava/check') {
		sendJson(res, 404, { error: 'not found' });
		return;
	}

	let body = '';
	let tooBig = false;
	req.setEncoding('utf8');
	req.on('data', (chunk) => {
		body += chunk;
		if (body.length > MAX_BODY_BYTES) {
			tooBig = true;
			req.destroy();
		}
	});
	req.on('end', () => {
		if (tooBig) return;
		let payload;
		try {
			payload = JSON.parse(body);
		} catch {
			sendJson(res, 400, { error: 'invalid json' });
			return;
		}
		if (!payload || payload.version !== 1 || typeof payload.text !== 'string') {
			sendJson(res, 400, { error: 'expected {version: 1, path: string, text: string}' });
			return;
		}
		const result = judge(payload.text);
		sendJson(res, 200, {
			version: 1,
			verdict: result.verdict,
			attack_type: result.attack_type,
			reasons: result.reasons,
		});
	});
});

server.listen(PORT, HOST, () => {
	console.log(`fake-perun listening on http://${HOST}:${PORT}/zerava/check`);
});
