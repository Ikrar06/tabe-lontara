import { URUTAN_STATUS } from '@kontrak/tipe';
import type { CekBukti, Lacak, Status, Waktu } from '@kontrak/tipe';

/**
 * Pemeriksa bentuk dokumen lacak dari Firestore, tanpa Firebase dan tanpa import.meta.env supaya
 * bisa diuji dengan node --test. Alamat foto tidak dibaca dari lacak (isian usang di kontrak 18 Des):
 * foto sesudah diminta lewat GET /api/lacak/{kode}/foto bila ada_foto_sesudah true.
 */

/** Alamat bertanda tangan dianggap habis sedikit lebih awal, supaya gambar tidak gagal di tengah jalan. */
const SISA_BERLAKU_MS = 60_000;
const PANJANG_KETERANGAN = 200;

const teks = (masukan: unknown, batas: number): string => (typeof masukan === 'string' ? masukan.slice(0, batas) : '');

function bacaWaktuStatus(masukan: unknown): Partial<Record<Status, Waktu>> {
  if (typeof masukan !== 'object' || masukan === null) return {};
  const mentah = masukan as Record<string, unknown>;
  return URUTAN_STATUS.reduce<Partial<Record<Status, Waktu>>>((hasil, status) => {
    const waktu = mentah[status];
    return typeof waktu === 'string' ? { ...hasil, [status]: waktu } : hasil;
  }, {});
}

const hasilCekSah = (h: unknown): boolean => {
  const o = h as Record<string, unknown> | null;
  return typeof o === 'object' && o !== null && typeof o.lulus === 'boolean' && typeof o.keterangan === 'string' && o.keterangan.length <= PANJANG_KETERANGAN;
};

function cekSah(masukan: unknown): masukan is CekBukti {
  if (typeof masukan !== 'object' || masukan === null) return false;
  const c = masukan as Record<string, unknown>;
  const lokasi = c.lokasi as Record<string, unknown> | undefined;
  const kemiripan = c.kemiripan as Record<string, unknown> | null | undefined;
  return (
    hasilCekSah(lokasi) &&
    typeof lokasi?.jarak_m === 'number' &&
    hasilCekSah(c.waktu) &&
    (kemiripan === null || (hasilCekSah(kemiripan) && typeof kemiripan?.skor === 'number'))
  );
}

const BARIS_JEJAK_PALING_BANYAK = 5;

/** Dokumen dari Firestore diperiksa bentuknya sebelum sampai ke layar. */
export function bacaLacak(kode: string, masukan: unknown): Lacak | undefined {
  if (typeof masukan !== 'object' || masukan === null) return undefined;
  const mentah = masukan as Record<string, unknown>;
  const status = URUTAN_STATUS.find((s) => s === mentah.status);
  if (!status) return undefined;
  const kabar = mentah.kabar_selesai as Record<string, unknown> | undefined;
  const jejak = Array.isArray(mentah.ringkasan_jejak) ? mentah.ringkasan_jejak : [];
  return {
    kode_lacak: kode,
    status,
    kategori: teks(mentah.kategori, 80),
    judul: teks(mentah.judul, 120),
    nama_jalan: teks(mentah.nama_jalan, 120),
    jumlah_pelapor: typeof mentah.jumlah_pelapor === 'number' && mentah.jumlah_pelapor > 0 ? Math.floor(mentah.jumlah_pelapor) : 1,
    waktu_status: bacaWaktuStatus(mentah.waktu_status),
    ringkasan_jejak: jejak.filter((b): b is string => typeof b === 'string').slice(0, BARIS_JEJAK_PALING_BANYAK).map((b) => b.slice(0, 200)),
    ...(kabar && typeof kabar.pesan === 'string' && typeof kabar.waktu === 'string'
      ? {
          kabar_selesai: {
            pesan: kabar.pesan.slice(0, 500),
            waktu: kabar.waktu,
            ...(kabar.ada_foto_sesudah === true ? { ada_foto_sesudah: true } : {}),
            ...(cekSah(kabar.cek_bukti) ? { cek_bukti: kabar.cek_bukti } : {}),
          },
        }
      : {}),
  };
}

/** true bila alamat foto bertanda tangan masih bisa dipakai pada saat `sekarang` (milidetik). */
export function fotoMasihBerlaku(berlakuSampai: Waktu | null | undefined, sekarang: number = Date.now()): boolean {
  if (!berlakuSampai) return false;
  const batas = Date.parse(berlakuSampai);
  return Number.isFinite(batas) && batas - SISA_BERLAKU_MS > sekarang;
}

/** Hanya foto dari penyimpanan kami atau data URL JPEG yang boleh menjadi sumber gambar. */
export function alamatFotoAman(alamat: string | undefined): string | undefined {
  if (!alamat) return undefined;
  if (alamat.startsWith('data:image/jpeg;base64,')) return alamat;
  try {
    const url = new URL(alamat);
    const inangSah = url.hostname === 'firebasestorage.googleapis.com' || url.hostname === 'storage.googleapis.com' || url.hostname.endsWith('.firebasestorage.app');
    return url.protocol === 'https:' && inangSah ? url.href : undefined;
  } catch {
    return undefined;
  }
}
