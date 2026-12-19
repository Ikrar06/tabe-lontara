"""Log terstruktur (docs/KEAMANAN.md bagian "Log dan pemantauan").

Di staging dan produksi tiap baris log berupa JSON satu baris, yang dibaca Cloud Logging sebagai
log terstruktur (severity, message, dan isian lain). Baris dari permintaan yang sama membawa
`logging.googleapis.com/trace`, jadi bisa dicocokkan dengan log permintaan Cloud Run.

Yang boleh masuk `peristiwa(...)`: nama rute, id aduan atau kasus, kode lacak, jenis galat
(nama kelas), jumlah. Tidak pernah: isi aduan, kontak_pelapor, transkrip, foto, token, kepala
Authorization, kode bukti utuh, atau pesan asli pustaka (bisa memuat masukan).
"""

import json
import logging
import sys
from contextvars import ContextVar

log = logging.getLogger("tabe")

# Diisi Pagar di main.py dari kepala X-Cloud-Trace-Context untuk tiap permintaan.
jejak_permintaan: ContextVar[str | None] = ContextVar("jejak_permintaan", default=None)

_ISIAN_JEJAK = "logging.googleapis.com/trace"


class FormatJson(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        isi: dict[str, object] = {"severity": record.levelname, "message": record.getMessage()}
        data = getattr(record, "data", None)
        if isinstance(data, dict):
            isi.update(data)
        jejak = jejak_permintaan.get()
        if jejak:
            isi[_ISIAN_JEJAK] = jejak
        return json.dumps(isi, ensure_ascii=False, default=str)


class FormatTeks(logging.Formatter):
    """Untuk laptop: satu baris yang mudah dibaca."""

    def format(self, record: logging.LogRecord) -> str:
        data = getattr(record, "data", None)
        tambahan = " " + " ".join(f"{k}={v}" for k, v in data.items()) if isinstance(data, dict) else ""
        teks = f"{record.levelname} {record.getMessage()}{tambahan}"
        if record.exc_info:
            teks += "\n" + self.formatException(record.exc_info)
        return teks


class _KeStdout(logging.StreamHandler):
    """Menulis ke sys.stdout yang berlaku saat menulis, bukan yang dipegang saat dipasang, supaya
    log tetap keluar bila sys.stdout diganti (misalnya oleh penangkap keluaran pytest)."""

    @property
    def stream(self):  # type: ignore[override]
        return sys.stdout

    @stream.setter
    def stream(self, _nilai: object) -> None:
        pass


def pasang_log(json_satu_baris: bool) -> None:
    """Memasang keluaran logger "tabe" ke stdout. Dipanggil sekali saat aplikasi dibuat."""
    for lama in list(log.handlers):
        log.removeHandler(lama)
    keluaran = _KeStdout()
    keluaran.setFormatter(FormatJson() if json_satu_baris else FormatTeks())
    log.addHandler(keluaran)
    log.setLevel(logging.INFO)
    log.propagate = False


def jejak_dari_kepala(nilai: str | None, project: str) -> str | None:
    """`X-Cloud-Trace-Context: TRACE_ID/SPAN_ID;o=1` menjadi isian jejak Cloud Logging."""
    if not nilai or not project:
        return None
    id_jejak = nilai.split("/", 1)[0].strip()
    if not id_jejak or len(id_jejak) > 64 or not id_jejak.isalnum():
        return None
    return f"projects/{project}/traces/{id_jejak}"


def peristiwa(nama: str, tingkat: int = logging.INFO, **data: object) -> None:
    """Mencatat satu peristiwa bernama dengan isian aman (lihat docstring berkas)."""
    log.log(tingkat, nama, extra={"data": data})
