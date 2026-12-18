"""Alamat 16: GET /api/sehat untuk uji asap dan deploy.

Tanpa App Check dan tanpa batas laju (docs/KEAMANAN.md). Tidak menyentuh Firestore atau model,
dan tidak menyebut nama model, project, atau versi pustaka.
"""

from fastapi import APIRouter, Request

from model import Sehat
from setelan import Setelan

router = APIRouter()


@router.get("/api/sehat", response_model=Sehat)
async def sehat(request: Request) -> Sehat:
    setelan: Setelan = request.app.state.setelan
    return Sehat(sehat=True, versi=setelan.versi, lingkungan=setelan.lingkungan)
