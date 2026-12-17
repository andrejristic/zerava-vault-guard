# Zerava Vault Guard

An Obsidian plugin that checks notes for hidden instructions (indirect prompt injection).
It is a thin plugin: it sends note text to the local **Perun** guard on localhost and shows the answer.
All detection logic is in Perun, not in this plugin.

Made by Zerava Technologies Inc. This plugin is not affiliated with or endorsed by Obsidian.

## What it does

- **Check on entry (free).** When a Markdown note is created or changed, the plugin sends its text to Perun.
  If Perun says the note is suspicious, the plugin adds a mark to the frontmatter (`zerava: sumnjivo`, `zerava_tip: <attack type>`) and shows a notice.
  The plugin never deletes or changes the note text.
- **Scan the whole vault (free).** The command **Scan vault for hidden instructions** checks every Markdown note and writes a report note (`Zerava scan report YYYY-MM-DD HH-mm.md`) that lists each note, its verdict, the attack type and the time.
- **Protect on the way out (paid, separate part).** The Zerava MCP server gives a vault to Claude or ChatGPT only after the content passes through Perun.
  This is the real protection. It is a separate part and is not needed for this plugin.

## Limitation (read this)

**Other plugins and tools that read files directly bypass Perun.**
Only an AI that reads the vault through the Zerava MCP server is protected.
This plugin only shows what Perun finds on entry; it cannot stop another program from reading a note.

## Requirements

- Obsidian desktop (the plugin is desktop only).
- Perun installed and running on the same computer.
  This plugin does not install, download or update Perun. Get Perun from https://zeravatech.ca.
  If Perun is not running, the plugin shows one notice every 5 minutes and marks nothing.

## How it works

1. Obsidian sends a `create` or `modify` event for a Markdown note.
2. The plugin sends the note text to `POST <Perun URL>/zerava/check` on localhost (default `http://127.0.0.1:8787`).
3. Perun answers `clean` or `suspicious` with an attack type.
4. On `suspicious`, the plugin shows a notice and writes the frontmatter mark (can be turned off in the settings).

The API contract is in [docs/PERUN-API.md](docs/PERUN-API.md).

Notes without changes are not sent again. The plugin ignores its own frontmatter writes.
Only `.md` notes up to 1 MB are checked.

## Settings

- **Perun URL**: local address of Perun. Default: `http://127.0.0.1:8787`.
- **Mark suspicious notes in frontmatter**: adds `zerava: sumnjivo` and `zerava_tip` to a suspicious note. On by default.

## Commands

- **Scan vault for hidden instructions**: checks all notes and creates a report note.
- **Clear mark from the active note**: removes the guard keys from the active note's frontmatter.

## Disclosures

- **Network use**: the plugin sends note text over localhost to Perun at the configured address (default `127.0.0.1:8787`).
  It does not call the internet. It makes no other network requests.
- **Payment**: the entry check and the vault scan are free. The protection on the way out (Zerava MCP server + Perun) is a paid part and is not part of this plugin.
  You do not need to pay to use this plugin.
- **Telemetry**: none. The plugin sends no statistics to Zerava or anyone else.
- **Ads**: none.
- **Self-update**: none. The plugin does not install or update itself, Perun or any dependency.
- **Files**: the plugin reads only Markdown notes in the vault. It does not read files outside the vault.

## Privacy

Note text goes only to the Perun program on the same computer. The plugin stores its settings and the last verdict per note in its own `data.json`.

## Development

```bash
npm install
npm run build        # typecheck + production bundle (main.js)
npm run lint         # eslint with eslint-plugin-obsidianmd
npm run test:stub    # contract test for the fake Perun stub
```

To test without Perun, start the stub in another terminal:

```bash
node tools/fake-perun.mjs
```

Then copy `main.js`, `manifest.json` and `versions.json` into `<vault>/.obsidian/plugins/zerava-vault-guard/` and enable the plugin in Obsidian.

## License

MIT. See [LICENSE](LICENSE). Perun is a separate product under the Zerava license.
