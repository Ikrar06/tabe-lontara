import type { AduanSaya, Lacak } from '@kontrak/tipe';
import { pantauLacak } from '../lacak';
import type { HasilLacak } from '../lacak';

/**
 * Memantau dokumen lacak untuk beberapa kode sekaligus (Beranda dan Aduan saya).
 * Memanggil `berubah` tiap ada kabar baru; mengembalikan pembersih semua langganan.
 */

export interface DaftarLacak {
  hasil(kode: string): HasilLacak | undefined;
  semua(): Lacak[];
  henti(): void;
}

export function pantauDaftar(entri: readonly AduanSaya[], berubah: () => void): DaftarLacak {
  const hasil = new Map<string, HasilLacak>();
  const henti = entri.map((satu) =>
    pantauLacak(satu.kode_lacak, (kabar) => {
      hasil.set(satu.kode_lacak, kabar);
      berubah();
    }),
  );
  return {
    hasil: (kode) => hasil.get(kode),
    semua: () => [...hasil.values()].flatMap((h) => (h.jenis === 'ada' ? [h.lacak] : [])),
    henti: () => henti.forEach((h) => h()),
  };
}

export const sedangDiproses = (lacak: Lacak): boolean => lacak.status !== 'selesai';
