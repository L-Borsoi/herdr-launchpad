#!/bin/sh
# Installs Launchpad: copies the mod into Herdr (sync.sh), adds its SessionStart hook to Claude Code's
# settings, and puts an `easyeda-pro` command (EasyEDA's CLI, taking Linux paths) in ~/.local/bin. Run where Claude Code runs (in WSL mode: in the distro). Backs settings.json up first; running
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

# easyeda-pro: EasyEDA Pro's Windows CLI with absolute Linux paths turned into Windows ones (C:/...), for
# agents in Hardware spaces. stdin passes through (the MCP server talks on it).
exe="/mnt/c/Program Files/easyeda-pro/easyeda-pro.exe"
if [ -x "$exe" ]; then
  mkdir -p "$HOME/.local/bin"
  cat > "$HOME/.local/bin/easyeda-pro" <<'WRAP'
#!/bin/bash
# EasyEDA Pro's CLI from WSL: absolute Linux paths in the arguments become Windows paths (forward slashes).
# Written by Launchpad's install.sh.
exe="/mnt/c/Program Files/easyeda-pro/easyeda-pro.exe"
args=()
for a in "$@"; do
  case "$a" in
    /*) args+=("$(wslpath -m "$a" 2>/dev/null || echo "$a")") ;;
    -*) args+=("$a") ;;
    *) if [ -e "$a" ]; then args+=("$(wslpath -m "$PWD/$a")"); else args+=("$a"); fi ;;  # a relative file
  esac
done
# It starts through cmd.exe, which can't use a Linux folder as its current one: start it from C:.
case "$PWD" in /mnt/?/*) ;; *) cd /mnt/c ;; esac
exec "$exe" "${args[@]}"
WRAP
  chmod 755 "$HOME/.local/bin/easyeda-pro"
  echo "easyeda-pro: $HOME/.local/bin/easyeda-pro"
else
  echo "easyeda-pro: EasyEDA Pro not found at $exe, skipped"
fi
