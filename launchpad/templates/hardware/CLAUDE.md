# {{name}}

Hardware (PCB) project, created {{date}} with Launchpad. The board is designed in **EasyEDA Pro** (a
Windows app) through its command-line client, `easyeda-pro`, which you run from this Linux (WSL) shell.

## What this is

TODO: the board: what it does, what it connects to, constraints (size, layers, connectors, power,
manufacturer).

## Where things are

Everything for this board is in this folder, `{{folder}}` (Windows: `{{folder_windows}}`):

- `CLAUDE.md` (this file), `notes.md` (decisions, part choices and why, open questions).
- `eda/`: the EasyEDA project (`{{project}}.eprj3` with its `sch/`, `pcb/`, `panel/`), a local folder
  project. Only EasyEDA and its CLI touch it.
- `evidence/`: the JSON each important CLI step returned. `exports/`: Gerber, BOM, pick-and-place,
  netlist.

`C:\Projetos\Hardware` is one of EasyEDA's project roots (`APP_PROJECT_DIR` in
`C:\Users\Leonardo\Documents\EasyEDA-Pro\config.json`); the CLI refuses writes outside its roots. EasyEDA
runs **semi-offline** (local projects, online part library): open sessions with `--mode half_offline` if
a session reports another mode.

## Related sessions

Linked projects (for example the firmware that runs on this board) and how they relate are in
[RELATED.md](RELATED.md). Read it first. Pinouts, connector assignments and peripherals shared with a
firmware project must agree with it: when they don't, stop and say which side is wrong.

## Using EasyEDA's CLI

The client's own guide is the reference:
https://prodocs.easyeda.com/storage/texts/api/guide/cli-for-ai.md. Read it at the start of a design
session. Where it and the installed client disagree, the client's `--help` and `doc` output win.

**Paths:** `easyeda-pro.exe` is a Windows program. Give it Windows paths with forward slashes
(`C:/Users/...`); convert with `wslpath -m <linux path>`.

**Before anything:**
1. `easyeda-pro.exe --help` (version on the first line), then `easyeda-pro.exe doctor`. On
   `connected:false`, ask the person to open EasyEDA Pro. Never download or install the client yourself.
2. Confirm with the person before creating or changing anything: the project folder, new or existing
   project, the friendly name, project name (a-z, 0-9 and hyphens only) and description. Don't invent them.
3. `open` once and keep its `sessionId`; pass `--session <id>` to every later command. Don't open the
   project again, since each `open` makes a new window. `session list` shows the ones already open.

**While designing:**
- Do everything through the CLI and its APIs (`invoke`). **Never read or write the `.eprj3` project files
  directly**: the editor syncs them both ways and a concurrent edit can corrupt the project.
- Put code in a file and pass `--code-file`, not long `--code` strings. Variables don't survive between
  `invoke` calls: pass IDs with `--args`.
- Check the top-level `ok` of every reply, and then `value`: `invoke` `ok:true` only means the code ran.
- Wait with the guide's barriers (`waitForPersistReady`, `waitForAllDocsConsistent`, `waitForReady`,
  `waitForDocumentReady`), never with fixed sleeps. A read right after a write may be stale (~1 s).
- Find APIs with `doc api --search <word>`, `doc api --class-name <C> --method-name <m>` and
  `doc format --search <word>`. Don't guess signatures.
- Read pin positions with `sch_SourcePin.getGeometry`; never compute them. Wires must be horizontal or
  vertical, endpoints aren't snapped, and a wire crossing a pin isn't connected to it.
- Pick parts by exact LCSC number (`getByLcscIds`) once chosen; `search()` is fuzzy. Write each choice and
  why (package, rating, stock, price) in `notes.md`.
- Validate generated source with `format validate --file <path>`; `ok:true` with `value.ok:false` means
  problems were found.
- Save the JSON of each important step to `evidence/`.

**Checks:** run schematic and PCB DRC (target: 0 errors) and report what remains. **AI-made schematics
and netlists can be wrong:** list what the person must review by hand (every net on a connector, power
and ground, polarised parts) before layout and before ordering.

**Never without the person's explicit OK:** placing an order (the order APIs only return a link: give it
to them), closing or aborting a window they opened, overwriting exports, or long operations (say how long
first). In scripts, close your own sessions with `session close --session <id> --destroy`.

## How we work

- Tasks live on the space's Kanban board: schematic, part selection, layout, DRC, exports, order.
- Show trade-offs (part A vs B, 2 vs 4 layers, routing choices) before deciding; raise better options.
- Commit only when asked; never push without asking.
