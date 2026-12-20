"""Agen pengolah aduan (A6) dengan google-adk 2.16.

Satu agen khusus (`PengolahAduan`, turunan BaseAgent) mengatur urutan ARCHITECTURE.md Alur 3:

1. periksa_kategori   LlmAgent Flash, keluaran berskema (kategori dari enum 47 nama)
2. tentukan_wilayah   kode
3. cari_kasus_serupa  kode dan embedding
4. gabung_ke_kasus    kode, satu transaksi Firestore
5. usulkan_kategori   LlmAgent Flash, satu panggilan berskema untuk langkah 5 dan 6
6. nilai_urgensi
   catat_jejak        tiap langkah, ditulis ke kasus/{id}/jejak

Kedua LlmAgent tidak punya alat; keluarannya diperiksa ulang kode sebelum disimpan. Isi aduan
dikirim sebagai pesan pengguna di antara penanda <data_aduan> (KM6). SequentialAgent tidak
dipakai karena sudah usang di ADK 2.16, dan agen khusus bisa menangani kegagalan per langkah.

Kegagalan: model gagal di langkah 1 berarti kategori warga dipakai; embedding gagal berarti
gabung cukup dengan kategori dan jarak; langkah 5 dan 6 gagal atau seluruh agen melewati
BATAS_WAKTU_AGEN_DETIK berarti kasus tetap dibuat dengan tanpa_saran_agen: true.
"""

from __future__ import annotations

import asyncio
import logging
import re
import time
from collections.abc import AsyncGenerator, AsyncIterator
from typing import Any, Literal

from google.adk.agents import BaseAgent, LlmAgent
from google.adk.agents.invocation_context import InvocationContext
from google.adk.events import Event
from google.adk.models.google_llm import Gemini
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types
from pydantic import BaseModel, ConfigDict, create_model

import klien
import simpan
from catat import peristiwa
from model import BATAS, PANJANG_ALASAN, POLA_ID_ADUAN
from sumber import Sumber, sumber_aktif

from . import alat
from .instruksi import INSTRUKSI_KATEGORI, instruksi_usulan, susun_data_aduan

# Log ADK bisa memuat isi permintaan model pada tingkat DEBUG; dibatasi supaya isi aduan tidak tercatat.
logging.getLogger("google_adk").setLevel(logging.WARNING)

# Di bawah batas rute 20 detik (rute/aduan.py), supaya masih ada waktu menandai tanpa_saran_agen.
BATAS_WAKTU_AGEN_DETIK = 14.0
BATAS_WAKTU_LANGKAH_MODEL_DETIK = 7.0
NAMA_APLIKASI = "tabe_pengolah"
TINGKAT = ("rendah", "sedang", "tinggi")
KUNCI_KATEGORI = "hasil_kategori"
KUNCI_USULAN = "hasil_usulan"


# ---------------------------------------------------------------------------
# Skema keluaran model
# ---------------------------------------------------------------------------


def skema_kategori(kategori: tuple[str, ...]) -> type[BaseModel]:
    pilihan = Literal[kategori]  # type: ignore[valid-type]
    # Tanpa extra="forbid": additionalProperties tidak selalu diterima skema Gemini. Kode hanya membaca
    # isian yang dikenal dan memeriksa ulang nilainya.
    return create_model(
        "HasilKategori",
        kategori_cocok=(bool, ...),
        kategori_usulan=(pilihan, ...),
        alasan=(str, ...),
    )


def skema_usulan(kategori: tuple[str, ...]) -> type[BaseModel]:
    pilihan = Literal[kategori]  # type: ignore[valid-type]
    return create_model(
        "HasilUsulan",
        judul_usulan=(str, ...),
        kategori_usulan=(pilihan, ...),
        tingkat_mendesak=(Literal[TINGKAT], ...),  # type: ignore[valid-type]
        alasan_mendesak=(str, ...),
    )


def _konfigurasi(tingkat_berpikir: types.ThinkingLevel) -> types.GenerateContentConfig:
    return types.GenerateContentConfig(
        temperature=0.2,
        max_output_tokens=1024,
        thinking_config=types.ThinkingConfig(thinking_level=tingkat_berpikir),
    )


def _model() -> Gemini:
    nama = klien.setelan().model_flash
    if not nama:
        raise klien.KlienBelumSiap("MODEL_FLASH kosong")
    return Gemini(model=nama, client=klien.gemini())


def buat_agen_kategori(sumber: Sumber, model: Any) -> LlmAgent:
    return LlmAgent(
        name="periksa_kategori",
        description="Memeriksa kategori aduan.",
        model=model,
        instruction=lambda _ctx: INSTRUKSI_KATEGORI,
        output_schema=skema_kategori(sumber.kategori),
        output_key=KUNCI_KATEGORI,
        # MODEL_FLASH menolak MINIMAL (400 INVALID_ARGUMENT); LOW tetap cepat untuk satu keputusan.
        generate_content_config=_konfigurasi(types.ThinkingLevel.LOW),
        disallow_transfer_to_parent=True,
        disallow_transfer_to_peers=True,
    )


def buat_agen_usulan(sumber: Sumber, model: Any, proses: alat.Proses) -> LlmAgent:
    def instruksi(_ctx: Any) -> str:
        # Dibaca saat langkah 5 berjalan, setelah kasus dan jumlah pelapor diketahui.
        return instruksi_usulan(
            proses.kategori or proses.aduan.get("kategori", ""),
            proses.jumlah_pelapor,
            proses.aduan.get("tingkat_kerusakan"),
        )

    return LlmAgent(
        name="usulkan_dan_nilai",
        description="Menyusun judul usulan dan menilai tingkat mendesak.",
        model=model,
        instruction=instruksi,
        output_schema=skema_usulan(sumber.kategori),
        output_key=KUNCI_USULAN,
        generate_content_config=_konfigurasi(types.ThinkingLevel.LOW),
        disallow_transfer_to_parent=True,
        disallow_transfer_to_peers=True,
    )


# ---------------------------------------------------------------------------
# Pemeriksaan ulang keluaran model
# ---------------------------------------------------------------------------


def terapkan_kategori(proses: alat.Proses, hasil: dict[str, Any] | None, sumber: Sumber, lama_ms: int) -> None:
    """Langkah 1: kategori kasus tetap pilihan warga; usulan model dipakai bila salah satu dari 47."""
    kategori_warga = str(proses.aduan.get("kategori", ""))
    proses.kategori = kategori_warga
    proses.kategori_usulan = kategori_warga
    jumlah_foto = len(proses.aduan.get("foto") or [])
    masukan = f"Pilihan warga: {kategori_warga}; {jumlah_foto} foto"
    if not isinstance(hasil, dict):
        alat.catat_jejak(
            proses, "periksa_kategori", "Memeriksa kategori", masukan,
            f"Tetap {kategori_warga}", "Model tidak menjawab; dipakai pilihan warga.", lama_ms,
        )
        return
    usulan = hasil.get("kategori_usulan")
    if isinstance(usulan, str) and usulan in sumber.kategori_sah:
        proses.kategori_usulan = usulan
    cocok = proses.kategori_usulan == kategori_warga
    alasan = alat.teks_aman(hasil.get("alasan"), PANJANG_ALASAN) or "Tanpa alasan dari model."
    alat.catat_jejak(
        proses, "periksa_kategori", "Memeriksa kategori", masukan,
        "Cocok" if cocok else f"Diusulkan {proses.kategori_usulan}", alasan, lama_ms,
    )


def lantai_urgensi(tingkat: str, jumlah_pelapor: int) -> str:
    """Pedoman: 4 pelapor atau lebih paling rendah tinggi, 2 sampai 3 paling rendah sedang."""
    paling_rendah = "tinggi" if jumlah_pelapor >= 4 else "sedang" if jumlah_pelapor >= 2 else "rendah"
    return max(tingkat, paling_rendah, key=TINGKAT.index)


def bersihkan_usulan(proses: alat.Proses, hasil: dict[str, Any] | None, sumber: Sumber) -> dict[str, Any] | None:
    """Langkah 5 dan 6 yang boleh disimpan, atau None bila keluaran model tidak bisa dipakai."""
    if not isinstance(hasil, dict) or hasil.get("tingkat_mendesak") not in TINGKAT:
        return None
    judul = alat.teks_aman(hasil.get("judul_usulan"), BATAS["judul"]) or alat.teks_aman(
        proses.aduan.get("judul"), BATAS["judul"]
    )
    kategori = hasil.get("kategori_usulan")
    if not isinstance(kategori, str) or kategori not in sumber.kategori_sah:
        kategori = proses.kategori_usulan or proses.kategori
    tingkat_model = str(hasil["tingkat_mendesak"])
    tingkat = lantai_urgensi(tingkat_model, proses.jumlah_pelapor)
    alasan = alat.teks_aman(hasil.get("alasan_mendesak"), PANJANG_ALASAN) or "Tanpa alasan dari model."
    if tingkat != tingkat_model:
        alasan = alat.teks_aman(f"{alasan} Dilaporkan {proses.jumlah_pelapor} warga.", PANJANG_ALASAN)
    if not judul:
        return None
    return {"judul_usulan": judul, "kategori_usulan": kategori, "tingkat_mendesak": tingkat, "alasan_mendesak": alasan}


def catat_jejak_usulan(proses: alat.Proses, usulan: dict[str, Any] | None, lama_ms: int, sebab: str = "") -> None:
    if usulan:
        alat.catat_jejak(
            proses, "usulkan_kategori", "Menyusun judul usulan", f"Kategori kasus: {proses.kategori}",
            f"{usulan['judul_usulan']} ({usulan['kategori_usulan']})", "Untuk paket Lontara+.", lama_ms,
        )
        kerusakan = proses.aduan.get("tingkat_kerusakan") or "tidak diketahui"
        alat.catat_jejak(
            proses, "nilai_urgensi", "Menilai tingkat mendesak",
            f"{proses.jumlah_pelapor} pelapor, kerusakan {kerusakan}",
            f"Tingkat {usulan['tingkat_mendesak']} (perkiraan AI)", usulan["alasan_mendesak"], lama_ms,
        )
        return
    alasan = "Agen gagal atau melewati batas waktu; petugas menilai sendiri."
    if sebab:
        alasan = f"{alasan} ({sebab})"
    alat.catat_jejak(
        proses, "nilai_urgensi", "Menilai tingkat mendesak", f"{proses.jumlah_pelapor} pelapor",
        "Saran agen tidak tersedia", alasan, lama_ms,
    )


# ---------------------------------------------------------------------------
# Agen pengatur
# ---------------------------------------------------------------------------


async def _kumpulkan(peristiwa_agen: AsyncIterator[Event]) -> list[Event]:
    return [ev async for ev in peristiwa_agen]


def _keluaran(daftar: list[Event], kunci: str) -> dict[str, Any] | None:
    for ev in reversed(daftar):
        nilai = (ev.actions.state_delta or {}).get(kunci) if ev.actions else None
        if isinstance(nilai, dict):
            return nilai
    return None


class PengolahAduan(BaseAgent):
    """Mengatur enam langkah untuk satu aduan. Dibuat baru untuk tiap aduan."""

    model_config = ConfigDict(arbitrary_types_allowed=True)

    proses: Any = None
    sumber: Any = None
    agen_kategori: LlmAgent
    agen_usulan: LlmAgent

    async def _langkah_model(self, agen: LlmAgent, ctx: InvocationContext, kunci: str) -> tuple[list[Event], Any, str]:
        """Menjalankan satu LlmAgent dengan batas waktu. Galat tidak dilempar; dikembalikan sebagai nama."""
        try:
            daftar = await asyncio.wait_for(
                _kumpulkan(agen.run_async(ctx)), timeout=BATAS_WAKTU_LANGKAH_MODEL_DETIK
            )
        except Exception as exc:
            return [], None, type(exc).__name__
        hasil = _keluaran(daftar, kunci)
        return daftar, hasil, "" if hasil is not None else "KeluaranKosong"

    async def _run_async_impl(self, ctx: InvocationContext) -> AsyncGenerator[Event, None]:
        proses: alat.Proses = self.proses
        sumber: Sumber = self.sumber

        mulai = time.monotonic()
        daftar, hasil, sebab = await self._langkah_model(self.agen_kategori, ctx, KUNCI_KATEGORI)
        if sebab:
            proses.catatan_langkah["periksa_kategori"] = sebab
        for ev in daftar:
            yield ev
        terapkan_kategori(proses, hasil, sumber, alat.lama_ms_sejak(mulai))

        alat.tentukan_wilayah(proses)
        await alat.cari_kasus_serupa(proses)
        await alat.gabung_ke_kasus(proses)

        mulai = time.monotonic()
        daftar, hasil, sebab = await self._langkah_model(self.agen_usulan, ctx, KUNCI_USULAN)
        for ev in daftar:
            yield ev
        usulan = bersihkan_usulan(proses, hasil, sumber)
        if usulan is None:
            proses.catatan_langkah["usulkan_dan_nilai"] = sebab or "KeluaranTidakSah"
        catat_jejak_usulan(proses, usulan, alat.lama_ms_sejak(mulai), "" if usulan else "model tidak menjawab")
        await alat.simpan_saran(proses, usulan)


def buat_pengolah(proses: alat.Proses, sumber: Sumber, model: Any) -> PengolahAduan:
    agen_kategori = buat_agen_kategori(sumber, model)
    agen_usulan = buat_agen_usulan(sumber, model, proses)
    return PengolahAduan(
        name="pengolah_aduan",
        description="Mengolah satu aduan menjadi kasus dengan jejak.",
        proses=proses,
        sumber=sumber,
        agen_kategori=agen_kategori,
        agen_usulan=agen_usulan,
        sub_agents=[agen_kategori, agen_usulan],
    )


async def _jalankan_adk(proses: alat.Proses, sumber: Sumber, model: Any) -> None:
    pengolah = buat_pengolah(proses, sumber, model)
    runner = Runner(
        app_name=NAMA_APLIKASI,
        agent=pengolah,
        session_service=InMemorySessionService(),
        auto_create_session=True,
    )
    pesan = types.Content(role="user", parts=[types.Part(text=susun_data_aduan(proses.aduan))])
    try:
        async for _ in runner.run_async(user_id="agen", session_id=proses.id_aduan, new_message=pesan):
            pass
    finally:
        await runner.close()


# ---------------------------------------------------------------------------
# Pemulihan dan aduan yang langsung mendukung kasus
# ---------------------------------------------------------------------------


async def _pulihkan(proses: alat.Proses) -> None:
    """Memastikan aduan punya kasus dan kasusnya bertanda tanpa_saran_agen bila saran belum tersimpan.
    Tanpa model dan tanpa embedding: kategori warga, gabung ke kasus terdekat berkategori sama."""
    if not proses.id_kasus:
        if not proses.kategori:
            proses.kategori = proses.kategori_usulan = str(proses.aduan.get("kategori", ""))
        if not proses.wilayah:
            alat.tentukan_wilayah(proses)
        if proses.kasus_tujuan is None:
            lokasi = proses.aduan["lokasi"]
            kandidat = await alat.cari_kandidat(float(lokasi["lintang"]), float(lokasi["bujur"]), {proses.kategori})
            proses.kasus_tujuan = kandidat[0][0]["id_kasus"] if kandidat else None
        await alat.gabung_ke_kasus(proses)
    if not proses.akhir_ditulis:
        if not any(j["alat"] == "nilai_urgensi" for j in proses.jejak):
            catat_jejak_usulan(proses, None, 0)
        await alat.simpan_saran(proses, None)


async def _olah_dukungan(proses: alat.Proses) -> None:
    """Aduan yang dikirim dengan dukung_id_kasus sudah digabung saat disimpan. Agen hanya mencatat
    jejak, menaikkan tingkat mendesak sesuai jumlah pelapor, dan mengisi ringkasan lacak."""
    db = klien.firestore()
    id_kasus = str(proses.aduan["id_kasus"])
    snap = await db.collection(simpan.KOLEKSI_KASUS).document(id_kasus).get()
    kasus = snap.to_dict() if snap.exists else None
    if not kasus:
        proses.saran_tersimpan = proses.akhir_ditulis = True
        return
    daftar = [str(i) for i in kasus.get("id_aduan") or []]
    proses.id_kasus = id_kasus
    proses.indeks_aduan = daftar.index(proses.id_aduan) if proses.id_aduan in daftar else len(daftar)
    proses.kategori = str(kasus.get("kategori", proses.aduan.get("kategori", "")))
    proses.jumlah_pelapor = int(kasus.get("jumlah_pelapor") or len(daftar) or 1)
    proses.wilayah = {k: str(kasus.get(k) or "") for k in ("nama_jalan", "kelurahan", "kecamatan")}
    alat.catat_jejak(
        proses, "gabung_ke_kasus", "Menggabung atau membuat kasus", "Warga memilih mendukung kasus ini",
        f"Mendukung {id_kasus}, {proses.jumlah_pelapor} pelapor", "Warga sendiri memilih kasus yang sama.",
    )
    tingkat_lama = kasus.get("tingkat_mendesak")
    usulan = None
    if tingkat_lama in TINGKAT:
        tingkat = lantai_urgensi(str(tingkat_lama), proses.jumlah_pelapor)
        alasan = str(kasus.get("alasan_mendesak") or "")
        if tingkat != tingkat_lama:
            alasan = alat.teks_aman(f"{alasan} Dilaporkan {proses.jumlah_pelapor} warga.".strip(), PANJANG_ALASAN)
        usulan = {"tingkat_mendesak": tingkat, "alasan_mendesak": alasan}
    await alat.simpan_saran(proses, usulan, tandai_tanpa_saran=False)


# ---------------------------------------------------------------------------
# Pintu masuk
# ---------------------------------------------------------------------------


async def olah(id_aduan: str, model: Any | None = None) -> None:
    """Mengolah satu aduan. Tidak melempar galat kecuali dibatalkan pemanggil."""
    mulai = time.monotonic()
    if not re.fullmatch(POLA_ID_ADUAN, id_aduan):
        peristiwa("agen_id_tidak_sah", logging.WARNING)
        return
    try:
        aduan = await alat.baca_aduan(id_aduan)
    except Exception as exc:
        peristiwa("agen_gagal", logging.WARNING, id_aduan=id_aduan, langkah="baca_aduan", sebab=type(exc).__name__)
        return
    if not aduan:
        peristiwa("agen_aduan_tidak_ada", logging.WARNING, id_aduan=id_aduan)
        return
    proses = alat.Proses(id_aduan=id_aduan, aduan=aduan)
    sebab = ""
    try:
        if aduan.get("id_kasus"):
            await _olah_dukungan(proses)
        else:
            await asyncio.wait_for(
                _jalankan_adk(proses, sumber_aktif(), model or _model()), timeout=BATAS_WAKTU_AGEN_DETIK
            )
    except asyncio.CancelledError:
        await asyncio.shield(_pulihkan_aman(proses, "Dibatalkan"))
        raise
    except Exception as exc:
        sebab = type(exc).__name__
    if sebab or not proses.akhir_ditulis:
        await _pulihkan_aman(proses, sebab or "TanpaPenulisanAkhir")
    peristiwa(
        "agen_selesai",
        id_aduan=id_aduan,
        id_kasus=proses.id_kasus or "",
        kasus_baru=proses.kasus_baru,
        jumlah_pelapor=proses.jumlah_pelapor,
        tanpa_saran=not proses.saran_tersimpan,
        lama_ms=alat.lama_ms_sejak(mulai),
        **{f"gagal_{k}": v for k, v in proses.catatan_langkah.items()},
    )


async def _pulihkan_aman(proses: alat.Proses, sebab: str) -> None:
    proses.catatan_langkah.setdefault("agen", sebab)
    try:
        await _pulihkan(proses)
    except Exception as exc:
        peristiwa("agen_pemulihan_gagal", logging.ERROR, id_aduan=proses.id_aduan, sebab=type(exc).__name__)
