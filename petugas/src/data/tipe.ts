import type { Aduan, Bukti, Jejak, Kasus, Ringkasan } from '@kontrak/tipe';

export type Berhenti = () => void;
export type PadaData<T> = (data: T) => void;
export type PadaGalat = (galat: unknown) => void;

/**
 * Satu antarmuka baca untuk dasbor. Dua pelaksana: Firestore sungguhan
 * (`onSnapshot`, hanya membaca) dan tiruan di ingatan. Tidak ada fungsi tulis:
 * semua perubahan lewat `petugas/src/api.ts` ke server.
 */
export interface SumberData {
  /** Semua kasus, urut `waktu_diubah` terbaru dulu. */
  pantauKasus(padaData: PadaData<Kasus[]>, padaGalat: PadaGalat): Berhenti;
  /** Jejak agen satu kasus, urut `urutan`. */
  pantauJejak(idKasus: string, padaData: PadaData<Jejak[]>, padaGalat: PadaGalat): Berhenti;
  /** Aduan di dalam satu kasus, urut waktu terbaru dulu. */
  pantauAduan(idKasus: string, padaData: PadaData<Aduan[]>, padaGalat: PadaGalat): Berhenti;
  /** Semua bukti penanganan, urut waktu terbaru dulu. */
  pantauBukti(padaData: PadaData<Bukti[]>, padaGalat: PadaGalat): Berhenti;
  /** Ringkasan dari Tabe' yang paling baru, atau null bila belum pernah disusun. */
  pantauRingkasan(padaData: PadaData<Ringkasan | null>, padaGalat: PadaGalat): Berhenti;
  /** Mengubah alamat berkas di Cloud Storage menjadi alamat yang bisa dimuat `<img>`. */
  alamatFoto(alamat: string): Promise<string>;
}

/** Daftar hanya memuat sekian dokumen terbaru; layar memberi tahu bila batas ini tercapai. */
export const BATAS_KASUS = 200;
export const BATAS_BUKTI = 100;
