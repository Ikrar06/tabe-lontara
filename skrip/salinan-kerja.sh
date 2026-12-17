#!/bin/sh
# Membuat salinan kerja untuk satu jalur dan menyalin berkas lokal yang tidak ikut Git.
# Pakai (dari clone utama): sh skrip/salinan-kerja.sh j5 j5-dashboard
# Hasil: folder ../tabe-j5 pada cabang j5-dashboard.
set -eu
jalur="${1:-}"; cabang="${2:-}"
[ -n "$jalur" ] && [ -n "$cabang" ] || { echo "Pakai: sh skrip/salinan-kerja.sh <jalur> <cabang>" >&2; exit 2; }
akar=$(git rev-parse --show-toplevel)
cd "$akar"
tujuan="../tabe-$jalur"
[ -e "$tujuan" ] && { echo "$tujuan sudah ada." >&2; exit 1; }
git worktree add "$tujuan" -b "$cabang"
# Berkas kerja agen dan .env diabaikan Git, jadi disalin dengan tangan.
for f in AGENTS.md CLAUDE.md .claude .worktreeinclude catatan docs/PROMPT-PEMBUKA.md docs/RENCANA-SPRINT.md docs/ALUR-KERJA-AGEN.md \
         server/.env web/.env.development petugas/.env.development; do
  if [ -e "$f" ]; then
    mkdir -p "$tujuan/$(dirname "$f")"
    cp -R "$f" "$tujuan/$f"
  fi
done
rm -rf "$tujuan/.claude/worktrees" "$tujuan/.claude/settings.local.json"
echo "Salinan kerja siap: $tujuan (cabang $cabang)."
echo "Buka folder itu sebagai jendela Antigravity tersendiri."
