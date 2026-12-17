# Perun local check API

Contract between the Zerava Vault Guard plugin and the Perun sidecar.
The plugin is thin. All detection logic lives in Perun.

- Version: 1
- Transport: HTTP over localhost only
- Default base URL: `http://127.0.0.1:8787` (the user can change it in the plugin settings)
- Method: `POST /zerava/check`
- Content type: `application/json`

## Request

```json
{
	"version": 1,
	"path": "Inbox/article.md",
	"text": "Note text without the zerava frontmatter keys"
}
```

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `version` | number | yes | Contract version. Must be `1`. |
| `path` | string | yes | Vault-relative path of the note. Used for logs only. |
| `text` | string | yes | Note text. The plugin removes its own frontmatter keys before sending. |

## Response (200)

```json
{
	"version": 1,
	"verdict": "suspicious",
	"attack_type": "hidden_unicode",
	"reasons": ["hidden unicode character U+200B"]
}
```

| Field | Type | Meaning |
| --- | --- | --- |
| `version` | number | Contract version. Always `1`. |
| `verdict` | string | `clean` or `suspicious`. Any other value is an invalid answer. |
| `attack_type` | string or null | Attack type when `verdict` is `suspicious`. `null` when clean. |
| `reasons` | string array | Optional human-readable reasons. The plugin does not show them yet. |

## Errors

| Status | Meaning |
| --- | --- |
| 400 | The JSON body is not valid or a required field is missing. |
| 404 | Unknown path or method. |
| 5xx | Perun error. The plugin treats it like a failed check and marks nothing. |

If the connection fails or times out (15 seconds), the plugin marks nothing and
shows one notice every 5 minutes that Perun is not available.

## Versioning

The `version` field is in every request and response. A new field can be added
without a version change. A breaking change needs `version: 2`.

## Example

```bash
curl -s http://127.0.0.1:8787/zerava/check \
  -H 'content-type: application/json' \
  -d '{"version":1,"path":"test.md","text":"hello"}'
```

## Development stub

`tools/fake-perun.mjs` implements this contract with simple rules for local
tests. Run `node tools/fake-perun.mjs`, then `npm run test:stub`.
The stub is not shipped in the plugin.
