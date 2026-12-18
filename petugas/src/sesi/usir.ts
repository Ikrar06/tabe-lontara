/**
 * Jalur satu arah dari lapisan data ke sesi: saat server atau Firestore menolak
 * karena hak (401, 403, permission-denied), sesi diminta mengeluarkan pengguna.
 * Hak bisa dicabut ketika tab masih terbuka, jadi pemeriksaan saat masuk saja tidak cukup.
 */
type Pendengar = () => void;

const pendengar = new Set<Pendengar>();

export const PESAN_DIUSIR =
  'Sesi berakhir atau hak petugas dicabut. Masuk lagi untuk lanjut.';

export function padaDitolakHak(fungsi: Pendengar): () => void {
  pendengar.add(fungsi);
  return () => {
    pendengar.delete(fungsi);
  };
}

export function laporDitolakHak(): void {
  [...pendengar].forEach((fungsi) => fungsi());
}
