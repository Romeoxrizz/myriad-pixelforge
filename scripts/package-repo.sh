#!/usr/bin/env bash
# Build a clean, ready-to-share ZIP of MYRIAD PIXELFORGE.
#
# Includes source, docs, README artwork, CI config and the lockfile.
# Skips node_modules, dist, .git, build caches, local secrets and other archives,
# so the result is small and unpacks into a single `myriad-pixelforge/` folder.
#
# Usage: scripts/package-repo.sh   →  myriad-pixelforge-udit-vashisht.zip in the repo root
# Needs: python3 (standard library only)
set -euo pipefail
cd "$(dirname "$0")/.."

NAME="myriad-pixelforge-udit-vashisht"

python3 - "$NAME.zip" <<'PY'
import os
import sys
import zipfile

out = sys.argv[1]
skip_dirs = {"node_modules", "dist", ".git", ".wrangler", "coverage"}
skip_files = {".DS_Store", ".dev.vars"}
skip_ext = (".zip", ".tsbuildinfo", ".local", ".log")

count = 0
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for root, dirs, files in os.walk("."):
        dirs[:] = sorted(d for d in dirs if d not in skip_dirs and not d.startswith(".freecode"))
        for name in sorted(files):
            if name in skip_files or name.startswith(".freecode") or name.endswith(skip_ext):
                continue
            path = os.path.join(root, name)
            arcname = os.path.join("myriad-pixelforge", os.path.relpath(path, "."))
            z.write(path, arcname)
            count += 1

print(f"Wrote {out}: {count} files, {os.path.getsize(out) / 1024:.0f} KiB")
PY
