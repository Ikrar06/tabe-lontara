import type { Kasus, Status, Tingkat } from '@kontrak/tipe';
import { nilaiWaktu } from '../utilitas/waktu';
import type { Urutan } from './DaftarKasus';

const BOBOT: Record<Tingkat, number> = { tinggi: 3, sedang: 2, rendah: 1 };

/** Kata cari sudah dirapikan (huruf kecil, tanpa spasi tepi). Kata kosong cocok dengan semua kasus. */
export function cocokKata(kasus: Kasus, kata: string): boolean {
  if (kata === '') return true;
  const bahan = [kasus.id_kasus, kasus.judul_usulan, kasus.nama_jalan, kasus.kelurahan, kasus.kecamatan, kasus.kategori];
  return bahan.some((teks) => teks.toLowerCase().includes(kata));
}

const terbaru = (a: Kasus, b: Kasus): number => nilaiWaktu(b.waktu_diubah) - nilaiWaktu(a.waktu_diubah);

const PEMBANDING: Record<Urutan, (a: Kasus, b: Kasus) => number> = {
  terbaru,
  mendesak: (a, b) =>
    (b.tingkat_mendesak ? BOBOT[b.tingkat_mendesak] : 0) - (a.tingkat_mendesak ? BOBOT[a.tingkat_mendesak] : 0) ||
    b.jumlah_pelapor - a.jumlah_pelapor ||
    terbaru(a, b),
  berfoto: (a, b) => Math.sign(b.foto.length) - Math.sign(a.foto.length) || terbaru(a, b),
};

/** Kasus pada satu tab status, disaring kata cari, diurutkan. Tidak mengubah daftar asal. */
export function saringKasus(semua: Kasus[], status: Status, cari: string, urutan: Urutan): Kasus[] {
  const kata = cari.trim().toLowerCase();
  return semua.filter((k) => k.status === status && cocokKata(k, kata)).sort(PEMBANDING[urutan]);
}

export function hitungPerStatus(semua: Kasus[]): Record<Status, number> {
  return semua.reduce<Record<Status, number>>(
    (hasil, k) => ({ ...hasil, [k.status]: hasil[k.status] + 1 }),
    { diterima: 0, diperiksa: 0, diteruskan: 0, selesai: 0 },
  );
}
