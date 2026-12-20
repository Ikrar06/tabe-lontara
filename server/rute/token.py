"""Alamat 1: POST /api/token-live (A1, docs/KEAMANAN.md bagian "Token Live").

Token sementara Gemini Live sekali pakai: dipakai membuka sesi dalam 1 menit, berlaku 10 menit.
Model, instruksi sistem, deklarasi fungsi, suara, dan tingkat berpikir dikunci di dalam token
(lock_additional_fields tidak diisi berarti seluruh setelan terkunci), jadi pemegang token tidak
bisa mengganti model, instruksi, atau alat. Kunci API tidak pernah keluar dari server.

App Check diperiksa tanpa consume sampai web memakai getLimitedUseToken() (catatan/j1.md).
"""

import asyncio
import logging
from datetime import timedelta

from fastapi import APIRouter, Depends, Request
from google.genai import types

import klien
from catat import peristiwa
from galat import GalatApi
from model import BadanKosong, TokenLive
from penjaga import batas_laju_app_check
from setelan import Setelan
from sumber import Sumber
from waktu import format_wita, sekarang

router = APIRouter()

# Per alamat IP per 10 menit. Warga yang keluar lalu memulai lagi memakai token baru, dan HP di satu
# wifi berbagi alamat, jadi permintaan dengan App Check sah diberi batas longgar. Tanpa App Check
# sah tetap ketat (T35), dan hitungannya terpisah supaya tidak menghabiskan jatah HP yang sah.
BATAS_TOKEN_SAH_PER_IP = 60
BATAS_TOKEN_GAGAL_PER_IP = 6
BERLAKU = timedelta(minutes=10)
MULAI_SESI_DALAM = timedelta(minutes=1)
BATAS_WAKTU_GEMINI_DETIK = 10.0


def konfigurasi_live(sumber: Sumber, setelan: Setelan) -> types.LiveConnectConfig:
    """Setelan sesi yang dikunci di token. Dibuat sekali saat server menyala (main.buat_app),
    supaya deklarasi fungsi yang tidak sah membuat server menolak menyala."""
    suara = None
    if setelan.suara_live:
        suara = types.SpeechConfig(
            voice_config=types.VoiceConfig(prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=setelan.suara_live))
        )
    return types.LiveConnectConfig(
        response_modalities=[types.Modality.AUDIO],
        speech_config=suara,
        thinking_config=types.ThinkingConfig(thinking_level=types.ThinkingLevel.MINIMAL),
        system_instruction=sumber.instruksi_live,
        tools=[
            types.Tool(
                function_declarations=[types.FunctionDeclaration.model_validate(d) for d in sumber.deklarasi_fungsi]
            )
        ],
        # Transkrip hanya untuk teks di layar warga. Tidak disimpan dan tidak dicatat.
        input_audio_transcription=types.AudioTranscriptionConfig(),
        output_audio_transcription=types.AudioTranscriptionConfig(),
        # Tanpa pemadatan, sesi dengan kamera berhenti setelah sekitar 2 menit.
        context_window_compression=types.ContextWindowCompressionConfig(sliding_window=types.SlidingWindow()),
    )


async def _buat_token(model: str, konfigurasi: types.LiveConnectConfig) -> tuple[str, str]:
    """Mengembalikan (token, berlaku_sampai). Galat apa pun diteruskan ke pemanggil."""
    waktu = sekarang()
    berlaku_sampai = waktu + BERLAKU
    token = await asyncio.wait_for(
        klien.gemini_token().aio.auth_tokens.create(
            config=types.CreateAuthTokenConfig(
                uses=1,
                expire_time=berlaku_sampai,
                new_session_expire_time=waktu + MULAI_SESI_DALAM,
                live_connect_constraints=types.LiveConnectConstraints(model=model, config=konfigurasi),
            )
        ),
        timeout=BATAS_WAKTU_GEMINI_DETIK,
    )
    if not token.name:
        raise ValueError("token kosong")
    return token.name, format_wita(berlaku_sampai)


@router.post(
    "/api/token-live",
    response_model=TokenLive,
    dependencies=[
        Depends(
            batas_laju_app_check(
                "token_live",
                BATAS_TOKEN_SAH_PER_IP,
                BATAS_TOKEN_GAGAL_PER_IP,
                tanpa_batas_sah=lambda setelan: setelan.token_live_tanpa_batas,
            )
        )
    ],
)
async def token_live(badan: BadanKosong, request: Request) -> TokenLive:
    setelan: Setelan = request.app.state.setelan
    konfigurasi: types.LiveConnectConfig = request.app.state.konfigurasi_live
    # Di laptop MODEL_LIVE boleh kosong; tanpa model, jawabannya 502 seperti saat Gemini gagal.
    daftar_model = [m for m in (setelan.model_live, setelan.model_live_cadangan) if m]
    for model in daftar_model:
        try:
            token, berlaku_sampai = await _buat_token(model, konfigurasi)
        except Exception as exc:
            # Nama jenis galat saja; pesan pustaka bisa memuat isi permintaan.
            peristiwa("token_live_gagal", logging.WARNING, model=model, sebab=type(exc).__name__)
            continue
        peristiwa("token_live_dibuat", model=model)
        return TokenLive(token=token, model=model, berlaku_sampai=berlaku_sampai)
    raise GalatApi(502, "model_gagal")
