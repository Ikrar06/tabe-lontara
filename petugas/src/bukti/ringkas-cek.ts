import type { Bukti } from '@kontrak/tipe';

export interface RingkasCek {
  lulusSemua: boolean;
  teks: string;
}

/** Kalimat pendek untuk chip di daftar bukti. `kemiripan` null berarti cek itu belum ada, bukan gagal. */
export function ringkasCek(cek: Bukti['cek']): RingkasCek {
  const daftar = [cek.lokasi, cek.waktu, ...(cek.kemiripan ? [cek.kemiripan] : [])];
  const lulus = daftar.filter((c) => c.lulus).length;
  if (!cek.lokasi.lulus) return { lulusSemua: false, teks: `Lokasi berbeda ${Math.round(cek.lokasi.jarak_m)} m` };
  if (lulus === daftar.length) return { lulusSemua: true, teks: `${lulus} cek cocok` };
  return { lulusSemua: false, teks: `${lulus} dari ${daftar.length} cek cocok` };
}
