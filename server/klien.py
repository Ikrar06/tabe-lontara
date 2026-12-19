"""Klien layanan luar, dibuat sekali per proses (aturan server: tidak dibuat di tiap rute).

buat_app() memanggil pasang(setelan). Klien baru dibuat saat pertama dipakai, sehingga server
tetap bisa menyala dan diuji tanpa kredensial. Bila pembuatan gagal (misalnya kunci kosong),
galat dilempar ke pemanggil dan dicoba lagi pada pemakaian berikutnya.

- Firebase Admin memakai kredensial bawaan: akun layanan tabe-server di Cloud Run, atau
  `gcloud auth application-default login` di laptop. Tidak ada berkas kunci akun layanan.
- Kunci Gemini dibaca dari GEMINI_API_KEY saat klien dibuat dan tidak disimpan di tempat lain.
"""

import functools
import os

import firebase_admin
from firebase_admin import firestore_async, storage
from google import genai
from google.cloud.firestore import AsyncClient
from google.cloud.storage import Bucket
from google.genai import types

from setelan import Setelan

# Nama aplikasi Firebase Admin milik server, terpisah dari aplikasi bawaan.
NAMA_APLIKASI = "tabe"

_setelan: Setelan | None = None


class KlienBelumSiap(Exception):
    """Setelan atau kunci yang dibutuhkan klien belum ada. Pesannya tidak memuat nilai kunci."""


def pasang(setelan: Setelan) -> None:
    global _setelan
    _setelan = setelan


def _setelan_terpasang() -> Setelan:
    if _setelan is None:
        raise KlienBelumSiap("klien.pasang(setelan) belum dipanggil")
    return _setelan


def setelan() -> Setelan:
    """Setelan yang dipasang buat_app(), untuk modul yang tidak memegang request (agen)."""
    return _setelan_terpasang()


@functools.cache
def firebase() -> firebase_admin.App:
    """Aplikasi Firebase Admin untuk Firestore, Storage, Authentication, dan App Check."""
    setelan = _setelan_terpasang()
    opsi: dict[str, str] = {}
    if setelan.project:
        opsi["projectId"] = setelan.project
    if setelan.bucket_foto:
        opsi["storageBucket"] = setelan.bucket_foto
    return firebase_admin.initialize_app(options=opsi, name=NAMA_APLIKASI)


@functools.cache
def firestore() -> AsyncClient:
    return firestore_async.client(firebase())


@functools.cache
def gudang() -> Bucket:
    """Bucket foto (BUCKET_FOTO)."""
    if not _setelan_terpasang().bucket_foto:
        raise KlienBelumSiap("BUCKET_FOTO belum diisi")
    return storage.bucket(app=firebase())


def _kunci_gemini() -> str:
    kunci = os.environ.get("GEMINI_API_KEY", "").strip()
    if not kunci:
        raise KlienBelumSiap("GEMINI_API_KEY belum diisi")
    return kunci


@functools.cache
def gemini() -> genai.Client:
    """Klien Gemini API untuk Flash dan embedding."""
    return genai.Client(api_key=_kunci_gemini())


@functools.cache
def gemini_token() -> genai.Client:
    """Klien Gemini API untuk membuat token sementara sesi Live (hanya ada di v1alpha)."""
    return genai.Client(api_key=_kunci_gemini(), http_options=types.HttpOptions(api_version="v1alpha"))
