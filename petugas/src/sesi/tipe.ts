export interface Pengguna {
  nama: string;
  email: string;
}

export type KeadaanSesi =
  | { tahap: 'memeriksa' }
  | { tahap: 'keluar'; pesan?: string }
  | { tahap: 'masuk'; pengguna: Pengguna };

/** Galat masuk yang pesannya boleh ditampilkan di layar. */
export class GalatMasuk extends Error {
  constructor(pesan: string) {
    super(pesan);
    this.name = 'GalatMasuk';
  }
}

export interface PenyediaSesi {
  /** Memberi tahu setiap keadaan sesi berubah. Mengembalikan fungsi berhenti. */
  pantau(padaUbah: (keadaan: KeadaanSesi) => void): () => void;
  /** Melempar `GalatMasuk` bila gagal. */
  masuk(email: string, kataSandi: string): Promise<void>;
  keluar(): Promise<void>;
}

export const PESAN_TANPA_HAK =
  'Akun ini belum diberi hak petugas, jadi Anda dikeluarkan lagi. Minta pengelola Tabe\' menambahkan hak petugas ke akun Anda.';
export const PESAN_GAGAL_PERIKSA = 'Hak petugas tidak bisa diperiksa, jadi Anda dikeluarkan. Coba masuk lagi.';
