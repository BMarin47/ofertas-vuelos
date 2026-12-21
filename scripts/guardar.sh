#!/usr/bin/env bash
set -euo pipefail
git add data
git diff --cached --quiet && { echo "Sin cambios"; exit 0; }
git commit -qm "$1 $(date +%F)"
for i in 1 2 3; do
  git push -q && exit 0
  git pull -q --rebase
done
exit 1
