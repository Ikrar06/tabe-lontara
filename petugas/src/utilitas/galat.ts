import type { Galat, KodeGalat } from '@kontrak/tipe';

/** Galat yang pesannya boleh ditampilkan di layar. */
export class GalatApi extends Error {
  readonly kode: KodeGalat;

  constructor(galat: Galat) {
    super(galat.pesan);
    this.name = 'GalatApi';
    this.kode = galat.kode;
  }
}

export const PESAN_UMUM = 'Ada gangguan di server. Coba lagi sebentar lagi.';
export const PESAN_SAMBUNGAN = 'Sambungan terputus. Periksa internet Anda, lalu coba lagi.';

/**
 * Kalimat untuk layar. Hanya pesan dari `GalatApi` (sudah berbentuk kontrak)
 * yang diteruskan apa adanya; pesan asli pustaka tidak pernah ditampilkan.
 */
export function pesanGalat(galat: unknown, cadangan: string = PESAN_UMUM): string {
  if (galat instanceof GalatApi) return galat.message;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return PESAN_SAMBUNGAN;
  return cadangan;
}
