import type { Lacak } from '@kontrak/tipe';
import { firebaseTersedia } from './firebase';

export { alamatFotoAman, bacaLacak, fotoMasihBerlaku } from './lacak-baca';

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
