#!/bin/sh
# Copies the mod into Herdr's mods folder (Herdr reloads it on save). Runs in Git Bash or WSL.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
app=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
dest="$app/mods/launchpad"
mkdir -p "$dest"
# Replace the files, keep what Herdr writes there itself (jsconfig.json, .d.ts).
find "$dest" -mindepth 1 -maxdepth 1 ! -name jsconfig.json ! -name '*.d.ts' -exec rm -rf {} +
cp -r "$here/launchpad/." "$dest/"
echo "synced to $dest"
