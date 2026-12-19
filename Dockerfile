# Server Tabe' Lontara untuk Cloud Run. Konteks build adalah akar repositori (skrip/deploy.sh memakai
# --source .), karena server membaca data/kategori-lontara.json dan docs/INSTRUKSI-SISTEM-TABE.md saat
# menyala (K-31, server/sumber.py). .dockerignore dan .gcloudignore berbentuk daftar izin: hanya server/
# dan kedua berkas itu yang ikut. COPY di bawah juga menyebut jalurnya satu per satu.
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_ROOT_USER_ACTION=ignore

WORKDIR /app

COPY server/requirements.txt server/requirements.txt
RUN pip install -r server/requirements.txt

# Kode milik root, jadi pengguna aplikasi bisa membaca tetapi tidak bisa mengubahnya.
COPY data/kategori-lontara.json data/kategori-lontara.json
COPY docs/INSTRUKSI-SISTEM-TABE.md docs/INSTRUKSI-SISTEM-TABE.md
COPY server/ server/

RUN groupadd --gid 10001 tabe \
    && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin tabe
USER 10001:10001
WORKDIR /app/server

# Cloud Run mengisi PORT (bawaan 8080) dan meminta server mendengar di 0.0.0.0.
# Tanpa kepala "server: uvicorn". Log akses uvicorn dimatikan karena memuat alamat lengkap
# (termasuk kode di /api/bukti/{kode}) dan alamat IP; log permintaan sudah dicatat Cloud Run.
ENV PORT=8080
EXPOSE 8080
CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port \"$PORT\" --no-server-header --no-access-log"]
