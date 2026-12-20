/**
 * Jembatan ke ekstensi Chrome "Teruskan ke Lontara+" (adaptor/ekstensi/). Bila ekstensi terpasang,
 * dasbor mengirim paket dan ekstensi mengisi form Lontara+ di jendela petugas sampai Simpan Draft.
 * Bila tidak, dialog memakai alur lama (salin perintah, salin paket).
 *
 * Dasbor tetap tidak menyentuh tab Lontara+ dan tidak memanggil API Lontara+; semua itu di ekstensi
 * yang dipasang sendiri oleh petugas.
 */
import type { PaketLontara } from '@kontrak/tipe';

/** ID ekstensi dari `key` di adaptor/ekstensi/manifest.json. Bukan rahasia. */
export const ID_EKSTENSI_BAWAAN = 'gbknbehkeegkocjedonfimhhhpccfpaj';
const BATAS_PING_MS = 700;
/** Sedikit di atas batas 90 detik di ekstensi, supaya jawaban gagal dari ekstensi sempat sampai. */
const BATAS_TERUSKAN_MS = 95_000;
const PANJANG_PESAN_MAKS = 600;

export interface HasilEkstensi {
  berhasil: boolean;
  langkah: string;
  pesan: string;
}

export interface RuntimeEkstensi {
  sendMessage(id: string, pesan: unknown, balas: (jawaban: unknown) => void): void;
  readonly lastError?: { message?: string };
}

const TIDAK_MENJAWAB: HasilEkstensi = {
  berhasil: false,
  langkah: 'persiapan',
  pesan: 'Ekstensi Lontara+ tidak menjawab. Periksa daftar draf di Lontara+, lalu pakai Salin paket bila draf belum ada.',
};

/** chrome.runtime ada di halaman biasa hanya bila ada ekstensi yang membuka asal ini. */
export function runtimeChrome(): RuntimeEkstensi | null {
  const chrome = (globalThis as { chrome?: { runtime?: Partial<RuntimeEkstensi> } }).chrome;
  const runtime = chrome?.runtime;
  return runtime && typeof runtime.sendMessage === 'function' ? (runtime as RuntimeEkstensi) : null;
}

function idEkstensi(): string {
  const env = (import.meta as { env?: { VITE_ID_EKSTENSI?: string } }).env;
  return env?.VITE_ID_EKSTENSI?.trim() || ID_EKSTENSI_BAWAAN;
}

function kirim(runtime: RuntimeEkstensi, pesan: unknown, batasMs: number): Promise<unknown> {
  return new Promise((selesai) => {
    const pewaktu = setTimeout(() => selesai(null), batasMs);
    try {
      runtime.sendMessage(idEkstensi(), pesan, (jawaban) => {
        clearTimeout(pewaktu);
        // Membaca lastError mencegah peringatan "Unchecked runtime.lastError" saat ekstensi tidak ada.
        void runtime.lastError;
        selesai(jawaban ?? null);
      });
    } catch {
      clearTimeout(pewaktu);
      selesai(null);
    }
  });
}

/** Jawaban ekstensi diperiksa bentuknya; teks dipotong supaya dialog tetap terbaca. */
export function bacaHasil(jawaban: unknown): HasilEkstensi | null {
  if (!jawaban || typeof jawaban !== 'object') return null;
  const { berhasil, langkah, pesan } = jawaban as Record<string, unknown>;
  if (typeof berhasil !== 'boolean' || typeof pesan !== 'string') return null;
  return { berhasil, langkah: typeof langkah === 'string' ? langkah : '', pesan: pesan.slice(0, PANJANG_PESAN_MAKS) };
}

export async function ekstensiTerpasang(runtime: RuntimeEkstensi | null = runtimeChrome(), batasMs = BATAS_PING_MS): Promise<boolean> {
  if (!runtime) return false;
  const jawaban = await kirim(runtime, { jenis: 'ping' }, batasMs);
  return Boolean(jawaban && typeof jawaban === 'object' && (jawaban as { ada?: unknown }).ada === true);
}

export async function teruskanLewatEkstensi(
  paket: PaketLontara,
  runtime: RuntimeEkstensi | null = runtimeChrome(),
  batasMs = BATAS_TERUSKAN_MS,
): Promise<HasilEkstensi> {
  if (!runtime) return TIDAK_MENJAWAB;
  return bacaHasil(await kirim(runtime, { jenis: 'teruskan', paket }, batasMs)) ?? TIDAK_MENJAWAB;
}

/** Adaptor menandai lokasi yang perlu dicek bila saran alamat paket tidak ada di Lontara+. */
export function perluPeriksaLokasi(hasil: HasilEkstensi): boolean {
  return hasil.berhasil && hasil.pesan.includes('PERIKSA LOKASI');
}
