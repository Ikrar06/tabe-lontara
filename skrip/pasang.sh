#!/bin/sh
# Jalankan sekali setelah clone: sh skrip/pasang.sh
# Mengaktifkan hook git repositori ini dan memeriksa identitas git.
set -e
cd "$(git rev-parse --show-toplevel)"
git config core.hooksPath .githooks
chmod +x .githooks/* 2>/dev/null || true
echo "Hook git aktif: $(git config core.hooksPath)"
nama=$(git config user.name || true)
surel=$(git config user.email || true)
echo "Identitas git: ${nama:-<kosong>} <${surel:-kosong}>"
if [ -z "$nama" ] || [ -z "$surel" ]; then
  echo "Setel dulu:  git config user.name \"Nama Kamu\"  dan  git config user.email \"surel-github-kamu\""
fi
echo "Pastikan surel itu terdaftar di akun GitHub-mu supaya commit tercatat atas namamu."
