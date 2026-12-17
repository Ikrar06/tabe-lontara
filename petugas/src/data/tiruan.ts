/** Pelaksana tiruan: bentuk dan urutan data sama dengan pelaksana Firestore. */
import { nilaiWaktu } from '../utilitas/waktu';
import type { KeadaanTiruan } from './contoh';
import { AWALAN_TIRUAN, gambarContoh } from './gambar-contoh';
import { bacaTiruan, langganTiruan } from './simpanan-tiruan';
import type { Berhenti, PadaData, SumberData } from './tipe';

const JEDA_MUAT_MS = 450;

/** Memberi data pertama setelah jeda singkat (supaya kerangka muat terlihat), lalu tiap ada perubahan. */
function pantau<T>(pilih: (keadaan: KeadaanTiruan) => T, padaData: PadaData<T>): Berhenti {
  const pengatur = window.setTimeout(() => padaData(pilih(bacaTiruan())), JEDA_MUAT_MS);
  const henti = langganTiruan((keadaan) => padaData(pilih(keadaan)));
  return () => {
    window.clearTimeout(pengatur);
    henti();
  };
}

const terbaruDulu = <T,>(daftar: T[], waktu: (isi: T) => string): T[] =>
  [...daftar].sort((a, b) => nilaiWaktu(waktu(b)) - nilaiWaktu(waktu(a)));

export const sumberTiruan: SumberData = {
  pantauKasus: (padaData) => pantau((k) => terbaruDulu(k.kasus, (isi) => isi.waktu_diubah), padaData),
  pantauJejak: (idKasus, padaData) => pantau((k) => k.jejak[idKasus] ?? [], padaData),
  pantauAduan: (idKasus, padaData) =>
    pantau((k) => terbaruDulu(k.aduan.filter((a) => a.id_kasus === idKasus), (isi) => isi.waktu), padaData),
  pantauBukti: (padaData) => pantau((k) => terbaruDulu(k.bukti, (isi) => isi.waktu), padaData),
  pantauRingkasan: (padaData) => pantau((k) => k.ringkasan, padaData),
  alamatFoto: (alamat) => Promise.resolve(alamat.startsWith(AWALAN_TIRUAN) ? gambarContoh(alamat) : alamat),
};
