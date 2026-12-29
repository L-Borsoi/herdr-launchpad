#!/bin/sh
# Installs Launchpad: copies the mod into Herdr (sync.sh) and adds its SessionStart hook to Claude Code's
# settings. Run where Claude Code runs (in WSL mode: in the distro). Backs settings.json up first; running
# it again changes nothing.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
sh "$here/sync.sh"
python3 - <<'EOF'
import json, os, shutil, time
path = os.path.expanduser("~/.claude/settings.json")
s = json.load(open(path)) if os.path.exists(path) else {}
cmd = 'python3 -I "$HOME/.config/herdr-app/mods/launchpad/hook.py"'
start = s.setdefault("hooks", {}).setdefault("SessionStart", [])
if any(h.get("command") == cmd for g in start for h in g.get("hooks", [])):
    print("hook: already installed")
else:
    if os.path.exists(path):
        shutil.copy2(path, f"{path}.bak-launchpad-{time.strftime('%Y%m%d-%H%M%S')}")
    start.append({"matcher": "startup|resume|clear|compact", "hooks": [{"type": "command", "command": cmd, "timeout": 10}]})
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(s, f, indent=2)
        f.write("\n")
    os.replace(tmp, path)
    print("hook: added to", path)
EOF
