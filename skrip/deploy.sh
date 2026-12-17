#!/bin/sh
# Memasang Tabe' Lontara ke staging atau produksi. Dijalankan orang, bukan agen.
# Pakai: sh skrip/deploy.sh staging | produksi
# Belum pernah dijalankan pada project tim. Coba di staging lebih dulu.
set -eu

lingkungan="${1:-}"
case "$lingkungan" in
  staging)  mode_vite="staging";    maks=2; min=0 ;;
  produksi) mode_vite="production"; maks=3; min=1 ;;
  *) echo "Pakai: sh skrip/deploy.sh staging | produksi" >&2; exit 2 ;;
esac

akar=$(git rev-parse --show-toplevel)
cd "$akar"

project=$(sed -n "s/.*\"$lingkungan\"[[:space:]]*:[[:space:]]*\"\([^\"]*\)\".*/\1/p" .firebaserc)
[ -n "$project" ] || { echo "Alias $lingkungan tidak ada di .firebaserc" >&2; exit 1; }

if [ -n "$(git status --porcelain)" ]; then
  echo "Masih ada perubahan yang belum di-commit. Pasang hanya dari keadaan bersih." >&2; exit 1
fi

versi=$(git rev-parse --short=7 HEAD)
if [ "$lingkungan" = "staging" ]; then
  git fetch -q origin main
  [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || {
    echo "Staging dipasang dari origin/main. HEAD sekarang bukan origin/main." >&2; exit 1; }
else
  tag=$(git describe --tags --exact-match HEAD 2>/dev/null || true)
  case "$tag" in
    v*) ;;
    *) echo "Produksi hanya dipasang dari tag rilis v*. HEAD tidak bertag." >&2; exit 1 ;;
  esac
  git merge-base --is-ancestor HEAD origin/main || {
    echo "Tag $tag tidak berada di main." >&2; exit 1; }
  printf 'Memasang %s (%s) ke PRODUKSI. Ketik ID project untuk melanjutkan: ' "$tag" "$versi"
  read -r jawab
  [ "$jawab" = "$project" ] || { echo "Tidak cocok. Batal." >&2; exit 1; }
fi

for f in "web/.env.$mode_vite" "petugas/.env.$mode_vite" "server/env.$lingkungan.yaml"; do
  [ -f "$f" ] || { echo "Berkas $f belum ada." >&2; exit 1; }
done
if grep -E -q '^VITE_(API|LIVE)_TIRUAN=.+' "web/.env.$mode_vite" "petugas/.env.$mode_vite"; then
  echo "Mode tiruan masih terisi di .env.$mode_vite." >&2; exit 1
fi

echo "== Membangun web dan dashboard (mode $mode_vite) =="
rm -rf publik && mkdir publik
(cd web && npm ci && npm run typecheck && npm run build -- --mode "$mode_vite")
(cd petugas && npm ci && npm run typecheck && npm run build -- --mode "$mode_vite")
cp -r web/dist/. publik/
mkdir -p publik/petugas && cp -r petugas/dist/. publik/petugas/

if grep -r -l -E 'PRIVATE KEY|GEMINI_API_KEY' publik >/dev/null 2>&1; then
  echo "Hasil build tampak memuat rahasia. Batal." >&2; exit 1
fi

echo "== Memasang server ke Cloud Run ($project) =="
berkas_env=$(mktemp)
trap 'rm -f "$berkas_env"' EXIT
cat "server/env.$lingkungan.yaml" > "$berkas_env"
printf 'VERSI: "%s"\n' "$versi" >> "$berkas_env"
gcloud run deploy tabe-server \
  --project "$project" \
  --source server \
  --region asia-southeast2 \
  --service-account "tabe-server@$project.iam.gserviceaccount.com" \
  --allow-unauthenticated \
  --min-instances "$min" --max-instances "$maks" \
  --concurrency 40 --memory 1Gi --timeout 60 \
  --env-vars-file "$berkas_env" \
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest,MAPS_API_KEY_SERVER=MAPS_API_KEY_SERVER:latest"

echo "== Memasang aturan dan hosting ($project) =="
firebase deploy --project "$lingkungan" --only firestore:rules,firestore:indexes,storage
firebase deploy --project "$lingkungan" --only hosting

echo "== Selesai: $lingkungan, versi $versi =="
echo "Periksa: https://$project.web.app/api/sehat"
