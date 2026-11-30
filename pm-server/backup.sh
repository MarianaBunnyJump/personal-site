#!/usr/bin/env bash
# 每日备份 /var/lib/mariana-pm/state.json，保留 30 份
set -euo pipefail
DIR=/var/lib/mariana-pm
OUT=/var/lib/mariana-pm/backups
mkdir -p "$OUT"
STAMP=$(date +%F-%H%M)
cp "$DIR/state.json" "$OUT/state-$STAMP.json"
ls -1t "$OUT"/state-*.json | tail -n +31 | xargs -r rm --
