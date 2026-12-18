"""Aplikasi FastAPI Tabe' Lontara: pagar server (KM1) dan pendaftaran rute.

Lapisan dari luar ke dalam (Starlette selalu menaruh ServerErrorMiddleware paling luar):
  Pagar           kepala keamanan di semua jawaban, batas badan 2 MB, galat 500 tanpa jejak
  CorsTabe        CORS hanya dari ASAL_WEB_DIIZINKAN
  penangan galat  semua jawaban gagal berbentuk { "galat": Galat } (kontrak/api.md)
  rute

Batas badan bawaan FastAPI (max_body_size) tidak dipakai karena menjawab 413 sebagai teks biasa
di luar lapisan kita, tanpa bentuk galat kontrak dan tanpa kepala keamanan.
"""

import logging
import os
from collections.abc import Mapping

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from starlette.datastructures import Headers
from starlette.exceptions import HTTPException
from starlette.middleware.cors import CORSMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from model import Galat, JawabanGalat, KodeGalat
from rute import sehat
from setelan import Setelan, SetelanTidakSah, baca_setelan, muat_env_lokal

log = logging.getLogger("tabe")

# Badan permintaan paling besar 2 MB (kontrak/api.md, "Ketentuan umum").
BATAS_BADAN = 2_000_000

# docs/KEAMANAN.md bagian "Kepala keamanan dan CSP". Dipasang di semua jawaban server,
# karena API juga bisa dipanggil langsung di alamat run.app tanpa lewat Hosting.
KEPALA_KEAMANAN: tuple[tuple[bytes, bytes], ...] = (
    (b"content-security-policy", b"default-src 'none'; frame-ancestors 'none'"),
    (b"x-content-type-options", b"nosniff"),
    (b"cache-control", b"no-store"),
    (b"strict-transport-security", b"max-age=31536000; includeSubDomains"),
    (b"x-frame-options", b"DENY"),
    (b"referrer-policy", b"no-referrer"),
)
_KEPALA_CSP = b"content-security-policy"

# Halaman dokumentasi otomatis hanya ada di pengembangan. Swagger UI dan ReDoc memuat skrip
# dari luar, jadi CSP API tidak dipasang di halaman itu.
_HALAMAN_DOKUMENTASI = frozenset({"/docs", "/docs/oauth2-redirect", "/redoc"})

# Pesan bawaan untuk setiap kode. Boleh ditampilkan ke warga atau petugas.
PESAN: dict[KodeGalat, str] = {
    "masukan_tidak_sah": "Permintaan tidak bisa diproses. Periksa isian lalu coba lagi.",
    "kategori_tidak_dikenal": "Kategori aduan tidak dikenali. Coba pilih ulang.",
    "teks_terlalu_panjang": "Teksnya terlalu panjang. Persingkat lalu coba lagi.",
    "lokasi_di_luar_makassar": "Lokasinya di luar Makassar. Periksa titik lokasi lalu coba lagi.",
    "foto_terlalu_besar": "Kiriman terlalu besar. Kurangi foto lalu coba lagi.",
    "tidak_berhak": "Tidak berhak membuka ini.",
    "tidak_ditemukan": "Yang dicari tidak ditemukan.",
    "tautan_tidak_aktif": "Tautan ini sudah tidak aktif.",
    "terlalu_sering": "Terlalu sering. Tunggu sebentar lalu coba lagi.",
    "model_gagal": "Tabe' sedang tidak bisa menjawab. Coba lagi sebentar lagi.",
    "galat_server": "Ada gangguan di server. Coba lagi sebentar lagi.",
}

_KODE_MENURUT_STATUS: dict[int, KodeGalat] = {
    401: "tidak_berhak",
    403: "tidak_berhak",
    404: "tidak_ditemukan",
    413: "foto_terlalu_besar",
    429: "terlalu_sering",
}


def jawaban_galat(
    status: int,
    kode: KodeGalat,
    pesan: str | None = None,
    headers: Mapping[str, str] | None = None,
) -> JSONResponse:
    isi = JawabanGalat(galat=Galat(kode=kode, pesan=pesan or PESAN[kode]))
    return JSONResponse(isi.model_dump(), status_code=status, headers=headers)


class GalatApi(Exception):
    """Dilempar rute untuk menjawab gagal dengan kode dari kontrak, misalnya
    `raise GalatApi(400, "kategori_tidak_dikenal", "Kategori aduan tidak dikenali.")`."""

    def __init__(self, status: int, kode: KodeGalat, pesan: str | None = None) -> None:
        super().__init__(kode)
        self.status = status
        self.kode: KodeGalat = kode
        self.pesan = pesan


class BadanTerlaluBesar(HTTPException):
    """Badan melewati BATAS_BADAN saat dibaca. Turunan HTTPException supaya FastAPI
    meneruskannya apa adanya ke penangan galat, bukan menggantinya dengan 400."""

    def __init__(self) -> None:
        super().__init__(status_code=413)


def _kode_untuk_status(status: int) -> KodeGalat:
    if status >= 500:
        return "galat_server"
    return _KODE_MENURUT_STATUS.get(status, "masukan_tidak_sah")


async def _tangani_http(request: Request, exc: HTTPException) -> Response:
    # Termasuk 404 alamat tidak ada dan 405 metode tidak didaftarkan.
    return jawaban_galat(exc.status_code, _kode_untuk_status(exc.status_code), headers=exc.headers)


async def _tangani_validasi(request: Request, exc: RequestValidationError) -> Response:
    # Ganti 422 bawaan FastAPI. Isi exc.errors() memuat nilai masukan, jadi tidak dicatat ke log.
    jenis = {e.get("type") for e in exc.errors()}
    kode: KodeGalat = "teks_terlalu_panjang" if "string_too_long" in jenis else "masukan_tidak_sah"
    return jawaban_galat(400, kode)


async def _tangani_galat_api(request: Request, exc: GalatApi) -> Response:
    return jawaban_galat(exc.status, exc.kode, exc.pesan)


def _rute(scope: Scope) -> str:
    """Pola rute (misalnya /api/bukti/{kode}), bukan alamat sebenarnya, supaya kode tidak masuk log."""
    rute = scope.get("route")
    return getattr(rute, "path", None) or "-"


class CorsTabe(CORSMiddleware):
    """CORSMiddleware yang menjawab permintaan pendahuluan yang ditolak dalam bentuk galat kontrak."""

    def preflight_response(self, request_headers: Headers) -> Response:
        jawaban = super().preflight_response(request_headers)
        if jawaban.status_code >= 400:
            # Tanpa Access-Control-Allow-Origin, jadi browser tetap menolak.
            return jawaban_galat(400, "masukan_tidak_sah")
        return jawaban


class Pagar:
    """Lapisan terluar milik kita: kepala keamanan, batas badan, dan galat 500 tanpa jejak.

    Badan dengan Content-Length di atas batas ditolak 413 sebelum dibaca. Badan tanpa
    Content-Length dihitung saat dibaca dan dihentikan begitu melewati batas.
    """

    def __init__(
        self,
        app: ASGIApp,
        *,
        batas_badan: int,
        tanpa_csp: frozenset[str] = frozenset(),
        log_rinci: bool = False,
    ) -> None:
        self.app = app
        self.batas_badan = batas_badan
        self.tanpa_csp = tanpa_csp
        self.log_rinci = log_rinci

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        kepala = KEPALA_KEAMANAN
        if scope["path"] in self.tanpa_csp:
            kepala = tuple(k for k in KEPALA_KEAMANAN if k[0] != _KEPALA_CSP)
        nama_kepala = {nama for nama, _ in KEPALA_KEAMANAN}
        sudah_mulai = False

        async def kirim(pesan: Message) -> None:
            nonlocal sudah_mulai
            if pesan["type"] == "http.response.start":
                sudah_mulai = True
                lama = [(k, v) for k, v in pesan.get("headers", []) if k.lower() not in nama_kepala]
                pesan = {**pesan, "headers": [*lama, *kepala]}
            await send(pesan)

        try:
            panjang = int(Headers(scope=scope).get("content-length", "0"))
        except ValueError:
            panjang = 0
        if panjang > self.batas_badan:
            await jawaban_galat(413, "foto_terlalu_besar")(scope, receive, kirim)
            return

        terbaca = 0

        async def terima() -> Message:
            nonlocal terbaca
            pesan = await receive()
            if pesan["type"] == "http.request":
                terbaca += len(pesan.get("body", b""))
                if terbaca > self.batas_badan:
                    raise BadanTerlaluBesar()
            return pesan

        try:
            await self.app(scope, terima, kirim)
        except BadanTerlaluBesar:
            if sudah_mulai:
                raise
            await jawaban_galat(413, "foto_terlalu_besar")(scope, receive, kirim)
        except Exception as exc:
            # Hanya metode, pola rute, dan jenis galat. Pesan galat bisa memuat isi permintaan,
            # jadi jejak lengkap hanya dicatat di pengembangan.
            log.error(
                "galat tak tertangani: %s %s %s",
                scope.get("method"),
                _rute(scope),
                type(exc).__name__,
                exc_info=self.log_rinci,
            )
            if sudah_mulai:
                raise
            await jawaban_galat(500, "galat_server")(scope, receive, kirim)


def buat_app(setelan: Setelan) -> FastAPI:
    dokumentasi = setelan.pengembangan
    app = FastAPI(
        title="Tabe' Lontara",
        version=setelan.versi,
        # /docs, /redoc, dan /openapi.json hanya ada di pengembangan (docs/LINGKUNGAN.md).
        docs_url="/docs" if dokumentasi else None,
        redoc_url="/redoc" if dokumentasi else None,
        openapi_url="/openapi.json" if dokumentasi else None,
        # Telemetri OpenTelemetry bawaan FastAPI dimatikan. Kita tidak memakainya, dan bila hidup
        # ia menyimpan alamat, badan permintaan, dan pesan galat validasi yang bisa memuat isi aduan.
        telemetry={"tracing": False, "metrics": False, "logs": False},
    )
    app.state.setelan = setelan

    app.add_exception_handler(HTTPException, _tangani_http)
    app.add_exception_handler(RequestValidationError, _tangani_validasi)
    app.add_exception_handler(GalatApi, _tangani_galat_api)

    # Yang ditambah terakhir menjadi lapisan terluar.
    app.add_middleware(
        CorsTabe,
        allow_origins=list(setelan.asal_web_diizinkan),
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type", "Authorization", "X-Firebase-AppCheck"],
        allow_credentials=False,
        max_age=600,
    )
    app.add_middleware(
        Pagar,
        batas_badan=BATAS_BADAN,
        tanpa_csp=_HALAMAN_DOKUMENTASI if dokumentasi else frozenset(),
        log_rinci=setelan.pengembangan,
    )

    app.include_router(sehat.router)
    return app


def _buat_app_dari_lingkungan() -> FastAPI:
    muat_env_lokal()
    try:
        setelan = baca_setelan(os.environ)
    except SetelanTidakSah as exc:
        raise SystemExit(f"Server tidak menyala: {exc}") from None
    return buat_app(setelan)


app = _buat_app_dari_lingkungan()
