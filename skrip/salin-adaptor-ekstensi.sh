#!/usr/bin/env sh
# Menyalin adaptor ke folder ekstensi supaya ekstensi memakai isi yang sama persis.
# Jalankan setiap kali adaptor/isi-form-lontara.js atau adaptor/teruskan-paket.js berubah.
# adaptor/ekstensi/pesan.uji.js gagal bila salinannya berbeda.
set -eu
akar=$(cd "$(dirname "$0")/.." && pwd)
for nama in isi-form-lontara.js teruskan-paket.js; do
  cp "$akar/adaptor/$nama" "$akar/adaptor/ekstensi/$nama"
done
echo "Adaptor tersalin ke adaptor/ekstensi/."
