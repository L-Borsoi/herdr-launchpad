#!/usr/bin/env python3
"""Launchpad's Claude Code SessionStart hook: when a session starts in a linked folder (or a subfolder, or
a git worktree of one, as Kanban's work sessions are), tell Claude which sessions are related and how,
from the link list in Herdr's data folder. Silent when there is nothing to say; never fails the session.
Installed by install.sh into ~/.claude/settings.json."""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.environ.get("HERDR_APP_HOME") or os.path.expanduser("~/.config/herdr-app")
SESSIONS = os.path.join(APP, "data", "launchpad", "sessions.json")
TYPE_NAMES = {"code": "Code project", "hardware": "Hardware project", "ramble": "Ramble"}


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def owner(folder, sessions):
    """The registered session folder that holds folder (the deepest one)."""
    hits = [s["folder"] for s in sessions if folder == s["folder"] or folder.startswith(s["folder"].rstrip("/") + "/")]
    return max(hits, key=len) if hits else None


def main_worktree(folder):
    """A linked git worktree's main checkout, so a Kanban card's worktree counts as its project."""
    try:
        r = subprocess.run(["git", "-C", folder, "rev-parse", "--path-format=absolute", "--git-common-dir"],
                           capture_output=True, text=True, timeout=3)
        common = r.stdout.strip()
        return os.path.dirname(common) if r.returncode == 0 and common.endswith("/.git") else None
    except (OSError, subprocess.SubprocessError):
        return None


def context(cwd):
    data = load(SESSIONS)
    sessions, links = data.get("sessions", []), data.get("links", [])
    if not links:
        return None
    folder = owner(cwd, sessions)
    worktree = None
    if not folder:
        main = main_worktree(cwd)
        folder = owner(main, sessions) if main else None
        worktree = folder and cwd
    if not folder:
        return None
    mine = [l for l in links if folder in (l.get("from"), l.get("to"))]
    if not mine:
        return None
    relations = load(os.path.join(HERE, "relations.json"))
    names = {s["folder"]: s for s in sessions}
    lines = []
    for l in mine:
        r = relations.get(l["type"], {})
        from_here = l["from"] == folder
        view = r.get("from") if from_here or r.get("symmetric") else r.get("to")
        other = l["to"] if from_here else l["from"]
        o = names.get(other, {})
        kind = TYPE_NAMES.get(o.get("type"), "")
        line = f"- {view.get('phrase', l['type']) if view else l['type']}: {o.get('name') or os.path.basename(other)}"
        line += f" ({kind}, {other})" if kind else f" ({other})"
        if view and view.get("meaning"):
            line += f". {view['meaning']}"
        if l.get("note"):
            line += f" Note: {l['note']}"
        lines.append(line)
    me = names.get(folder, {}).get("name") or os.path.basename(folder)
    where = f" (this is a git worktree of {folder})" if worktree else ""
    return "\n".join([
        f"Launchpad: this session belongs to \"{me}\"{where}, which is linked to other sessions:",
        *lines,
        "Their folders are readable here; start with their CLAUDE.md / notes.md when a task touches them. "
        f"The same list is in {os.path.join(folder, 'RELATED.md')}.",
    ])


def main():
    try:
        event = json.load(sys.stdin)
        text = context(os.path.realpath(event.get("cwd") or os.getcwd()))
    except Exception:  # a hook must never stop a session from starting
        return 0
    if text:
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "SessionStart", "additionalContext": text}}))
    return 0


sys.exit(main())
