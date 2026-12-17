import { URUTAN_STATUS } from '@kontrak/tipe';
import type { Lacak, Status, Waktu } from '@kontrak/tipe';
import { firebaseTersedia } from './firebase';

/**
 * Berlangganan satu dokumen lacak/{kode_lacak} (ARCHITECTURE.md Alur 4).
 * Hanya `get` per kode yang diizinkan aturan Firestore; tidak ada daftar, tidak ada tulis.
 */

export type HasilLacak =
  | { jenis: 'ada'; lacak: Lacak }
  | { jenis: 'tidak_ada' }
  | { jenis: 'galat'; pesan: string };

export type PenanganLacak = (hasil: HasilLacak) => void;

const TIRUAN = import.meta.env.VITE_API_TIRUAN === '1';
const PESAN_BELUM_TERSAMBUNG = 'Status belum bisa dimuat. Periksa internet Anda, lalu coba lagi.';
const BARIS_JEJAK_PALING_BANYAK = 5;

const teks = (masukan: unknown, batas: number): string => (typeof masukan === 'string' ? masukan.slice(0, batas) : '');

function bacaWaktuStatus(masukan: unknown): Partial<Record<Status, Waktu>> {
  if (typeof masukan !== 'object' || masukan === null) return {};
  const mentah = masukan as Record<string, unknown>;
  return URUTAN_STATUS.reduce<Partial<Record<Status, Waktu>>>((hasil, status) => {
    const waktu = mentah[status];
    return typeof waktu === 'string' ? { ...hasil, [status]: waktu } : hasil;
  }, {});
}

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
    ...(typeof mentah.foto_sebelum === 'string' ? { foto_sebelum: mentah.foto_sebelum } : {}),
    ...(kabar && typeof kabar.pesan === 'string' && typeof kabar.waktu === 'string'
      ? {
          kabar_selesai: {
            pesan: kabar.pesan.slice(0, 500),
            waktu: kabar.waktu,
            ...(typeof kabar.foto_sesudah === 'string' ? { foto_sesudah: kabar.foto_sesudah } : {}),
          },
        }
      : {}),
  };
}

/** Mengembalikan fungsi untuk berhenti berlangganan. Aman dipanggil lebih dari sekali. */
export function pantauLacak(kode: string, penangan: PenanganLacak): () => void {
  let berhenti: (() => void) | undefined;
  let dibatalkan = false;
  const sumber = TIRUAN
    ? import('./tiruan/lacak-tiruan').then((m) => m.pantauLacakTiruan)
    : firebaseTersedia()
      ? import('./lacak-firestore').then((m) => m.pantauLacakFirestore)
      : Promise.reject(new Error('firebase belum disetel'));
  sumber
    .then((pantau) => {
      if (dibatalkan) return;
      berhenti = pantau(kode, penangan);
    })
    .catch(() => {
      if (!dibatalkan) penangan({ jenis: 'galat', pesan: PESAN_BELUM_TERSAMBUNG });
    });
  return () => {
    dibatalkan = true;
    berhenti?.();
    berhenti = undefined;
  };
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
