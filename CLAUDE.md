# Herdr Manager

This repository is **Launchpad**, a Herdr mod that creates pre-configured spaces (Code project, Hardware
project, Ramble) and links them. It is also the folder of the **Herdr Manager** space: the one place for
work about *using Herdr itself*, not about what's inside any space. Here an agent:

- builds and changes mods (Launchpad first, others when asked);
- creates spaces, tabs and layouts the predefined Launchpad types don't cover;
- adds or changes Launchpad's space types (`types/*.json`, `templates/`);
- keeps keys, layouts and settings tidy, and tracks Herdr-related to-dos.

It does not do the projects' own work: that happens in their spaces.

## The setup on this computer

- Herdr desktop app on Windows, in **WSL mode**: its shells, agents and `exec()` run in the Arch distro
  `archlinux` (user `leonardo`); herdr-core (`hc`) runs there too. This repo is
  `C:\Projetos\herdr-launchpad` = `/mnt/c/Projetos/herdr-launchpad`.
- App home: `C:\Users\Leonardo\.config\herdr-app` (in Arch, `~/.config/herdr-app` links to it). Mods live
  in its `mods/`, layouts in `layouts/` (current: `main-copy`), keys in `keys.json`.
- Other mods: LeoKenny's `herdr-mods`, cloned at `C:\Projetos\herdr-mods` on the local branch `wsl` (WSL
  fixes, never pushed). Synced into the app with `./sync-mods.sh` from Arch.

## Before changing anything in Herdr

1. Read `~/.config/herdr-app/AGENTS.md` (the installed guide) and the `.d.ts` files beside it for the API.
   Never edit those: the app rewrites them. `herdr-app --skill` and `hc --skill` explain driving the window
   and the core.
2. Inspect first: `herdr-app ls`, `herdr-app status`, `herdr-app commands`.
3. Create spaces and tabs only when asked; give each a clear name. Never stop or restart the person's app
   or core.
4. Back up a layout, `keys.json` or `settings.json` before editing it (a dated `.bak-` copy beside it).

**WSL facts mods must respect:** `exec()` runs in Arch and `home()` is `/home/leonardo`, but `appHome()`
stays the Windows path `C:\Users\Leonardo\.config\herdr-app` and `window().platform` is `"windows"`.
Detect WSL with `settings().wsl`. Convert an `appHome()` path for a Linux program to `/mnt/c/...`. Windows
programs (`explorer.exe`, `easyeda-pro.exe`) run from Arch; give them `wslpath -w` / `-m` paths.

## Launchpad

- `launchpad/`: the mod, copied into the app's `mods/launchpad/` by `./sync.sh` (Git Bash or WSL). Edit
  here, then sync; never edit the copy in the app.
  - `main.js`: the sidebar block ("+ New space", "Links", "Manager"), the dialogs as overlays, the palette
    commands `launchpad.new` / `launchpad.links` / `launchpad.manager` (they need the sidebar block shown),
    and the agent entry points.
  - `newspace.js` the New space dialog, `linksview.js` the Links dialog, `ui.js` their shared pieces,
    `create.js` making a session and opening its space, `registry.js` the session list, `links.js`
    links + `RELATED.md` + the `CLAUDE.md` pointer, `types.js` types and templates, `paths.js` WSL paths.
  - `relations.json`: the link types, each with how it reads from both ends (`from` / `to` phrase and
    meaning, `symmetric` when both ends read the same). Adding a link type is editing this file.
  - `hook.py`: Claude Code SessionStart hook, installed by `./install.sh` (run in Arch; idempotent, backs
    up `~/.claude/settings.json`; also writes the `easyeda-pro` wrapper).
  - `easyeda.js`: EasyEDA Pro through its CLI, called by full path (Herdr's service in Arch has only
    `/usr/bin` on its PATH) from `cwd /mnt/c` (it starts through `cmd.exe`, which can't sit in a Linux
    folder).
- `launchpad/types/<type>.json`: a space type: name, folder rules (`parent`, `naming` name / slug /
  date-slug, `git`, `dirs`, `files`, `create: "easyeda"`), `tabs` (kind kanban / agent / shell / mod /
  action with `action` easyeda.open / easyeda.mcp / later; `default`, `locked`), `task`. Adding a type is
  adding a JSON file (and its templates), not code; a new `create` or `action` needs code in `create.js`.
- **Hardware sessions** (EasyEDA facts found by testing 4.1.148): EasyEDA creates a project only as
  `<one of its project roots>/<name>/<name>.eprj3` (roots = `APP_PROJECT_DIR`; the parent must be one) and
  refuses a folder that already exists, so the session folder IS the EasyEDA project folder: Launchpad has
  EasyEDA create it first (hidden session, `dmt_Project.createProject` + `openProject`, which adds the
  first schematic and PCB), then adds git, `.gitattributes` (`* -text`: Windows git would make EasyEDA's
  LF files CRLF), the templates, `evidence/`, `exports/`. Extra files and `.git` beside the project don't
  disturb it. "Open in EasyEDA" opens a visible window (or brings up one already on it); the MCP option
  writes `.mcp.json` (EasyEDA's MCP server has only `help` / `discover` / `call`, a thin layer over the
  CLI). An existing Hardware folder must hold a `.eprj3`. Agents use `easyeda-pro` (wrapper in
  `~/.local/bin`: Linux paths in the arguments, relative files included, become `C:/...`).
- **Spinning off**: opened while a registered session's space is shown, New space offers "Spun off from
  <it>" (ticked when it's a ramble). The new session is linked (`spun_off`, new → origin) before its space
  opens, and its Claude's first message points at the origin's `notes.md` (a ramble) or `CLAUDE.md`.
  Agents: `create.spun_off_from` (folder) + `create.note`; the shared ramble rules
  (`templates/ramble/CLAUDE.md`, copied once to `~/rambles/CLAUDE.md`, update that copy by hand when the
  template changes) tell a ramble's agent to propose it, wait for the OK and write the idea up first.
- The Links dialog's **Open** shows a linked session's space, or opens it again with its type's default
  tabs (`reopen()` in `create.js`).
- **The Herdr Manager space**: the sidebar's Manager button (palette `launchpad.manager`) shows the space
  on this repository, or makes it again at the top of the list (Claude + Shell) if it was closed. Herdr
  has no pinned spaces; this button is what keeps it permanent. It is registered as type `manager`.
- `launchpad/templates/`: the starter files types write (`CLAUDE.md`, `notes.md`), with
  `{{name}} {{date}} {{folder}} {{folder_windows}} {{project}} {{task}}`. Written only into new folders,
  never over an existing file.
- **Making a typed space without the dialog** (agents): a tab with the mod and props `create` makes it,
  then closes itself. From bash (PowerShell breaks the quoting):
  `herdr-app do tab.new '{"name":"Launchpad","mod":"launchpad","props":{"create":{"type":"code","name":"X"}}}'`.
  Fields: `type`, `name`, `mode` (new / existing), `folder`, `parent`, `tabs` (ids), `task`. Likewise
  `{"link":{"from","to","type","note"?,"pointer"?}}` and `{"unlink":{"from","to","type"}}` (folders, `~`
  allowed; types from `relations.json`). Herdr refuses a mod tab while no space is open.
- Sessions and links: one central list, the app's `data/launchpad/sessions.json` (`sessions`, `links`). A
  session is its folder, not a Herdr space, so links survive closing a space; linking a folder Launchpad
  never made registers it as type `folder`. Each linked folder gets a `RELATED.md` rewritten from the list
  (deleted when its last link goes; a hand-made `RELATED.md` without Launchpad's marker is left alone and
  reported), and, when ticked, one "Related sessions" section appended to its `CLAUDE.md` if that has one
  and doesn't mention `RELATED.md` yet (CRLF files keep CRLF). `hook.py` gives a Claude session started in
  a linked folder, a subfolder or a git worktree of one (Kanban's work sessions) the list as context.

## After every mod change

```sh
herdr-app check ~/.config/herdr-app/mods/<name>   # must pass
herdr-app status                                  # errors: []
herdr-app shot /tmp/mod.png                        # then look at the picture
```

Never call a mod done without a passing check and a look at the running window. Use `theme()` colors,
no redraw timers, and guard side effects in `init()` with `checking()`.

## How we work

- Show trade-offs before decisions and raise better approaches; challenge assumptions that don't hold.
- Cite files by path. Label code as real or illustrative.
- Make only the requested change; don't touch other mods, layouts or settings unless the request needs it.
- Commit only when asked; never push without asking (GitHub account: L-Borsoi).
