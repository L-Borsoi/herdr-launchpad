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
  - `main.js`: the sidebar block ("+ New space"), the dialog as an overlay, and the agent entry point below.
  - `newspace.js` the dialog, `create.js` making a session and opening its space, `registry.js` the
    session list, `types.js` types and templates, `paths.js` WSL paths and names.
- `launchpad/types/<type>.json`: a space type: name, folder rules (`parent`, `naming` name / slug /
  date-slug, `git`, `dirs`, `files`), `tabs` (kind kanban / agent / shell / mod / later; `default`,
  `locked`), `task`. Adding a type is adding a JSON file (and its templates), not code.
- `launchpad/templates/`: the starter files types write (`CLAUDE.md`, `notes.md`, `RELATED.md`), with
  `{{name}} {{date}} {{folder}} {{folder_windows}} {{project}} {{task}}`. Written only into new folders,
  never over an existing file.
- **Making a typed space without the dialog** (agents): a tab with the mod and props `create` makes it,
  then closes itself. From bash (PowerShell breaks the quoting):
  `herdr-app do tab.new '{"name":"Launchpad","mod":"launchpad","props":{"create":{"type":"code","name":"X"}}}'`.
  Fields: `type`, `name`, `mode` (new / existing), `folder`, `parent`, `tabs` (ids), `task`.
- Sessions and links: one central list in the app's `data/launchpad/` (a session is its folder, not a Herdr
  space, so links survive closing a space). Each linked folder also gets a `RELATED.md`, rewritten from the
  list, and a Claude Code hook tells new sessions in a linked folder what's related.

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
