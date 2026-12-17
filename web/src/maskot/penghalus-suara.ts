/**
 * Penghalus tingkat suara untuk mulut maskot. Fungsi murni: keadaan lama masuk, keadaan baru keluar.
 *
 * Aturan:
 * - Naik cepat: bentuk yang lebih terbuka tampil paling lama 60 ms setelah suara naik.
 * - Turun lebih lambat: nilai turun empat tingkat dalam sekitar 120 ms.
 * - Tiap bentuk ditahan paling sedikit 70 ms sebelum menutup, supaya mulut tidak berkedip-kedip.
 * - Jeda pendek di antara suku kata tidak menutup mulut penuh; mulut baru kembali ke bentuk 0
 *   setelah diam lebih dari 150 ms.
 */

export interface KeadaanSuara {
  /** Nilai halus 0 sampai 4, dipakai untuk anggukan kepala. */
  readonly nilai: number;
  /** Bentuk mulut yang ditampilkan, bilangan bulat 0 sampai 4. */
  readonly bentuk: number;
  /** Waktu (ms) bentuk terakhir berganti. */
  readonly sejakGanti: number;
  /** Waktu (ms) terakhir ada suara. */
  readonly terakhirBunyi: number;
  /** Waktu (ms) pemanggilan terakhir. */
  readonly waktu: number;
}

export const ATURAN_SUARA = { naikMs: 60, turunMs: 120, tahanMs: 70, diamMs: 150, puncak: 4, langkahMs: 100 } as const;

export const SUARA_AWAL: KeadaanSuara = { nilai: 0, bentuk: 0, sejakGanti: -Infinity, terakhirBunyi: -Infinity, waktu: -Infinity };

const jepit = (nilai: number, bawah: number, atas: number): number => Math.min(atas, Math.max(bawah, nilai));

export function haluskanSuara(lama: KeadaanSuara, masukan: number, kini: number): KeadaanSuara {
  const { naikMs, turunMs, tahanMs, diamMs, puncak, langkahMs } = ATURAN_SUARA;
  const tingkat = Number.isFinite(masukan) ? jepit(Math.round(masukan), 0, puncak) : 0;
  const selang = jepit(kini - lama.waktu, 0, langkahMs);
  const terakhirBunyi = tingkat > 0 ? kini : lama.terakhirBunyi;
  const jedaPendek = kini - terakhirBunyi <= diamMs;
  const sasaran = tingkat > 0 ? tingkat : jedaPendek ? Math.min(1, lama.bentuk) : 0;
  const nilai = sasaran >= lama.nilai ? sasaran : Math.max(sasaran, lama.nilai - (puncak * selang) / turunMs);
  const calon = Math.round(nilai);
  const lamaTampil = kini - lama.sejakGanti;
  const bolehGanti = calon > lama.bentuk ? lamaTampil >= naikMs : lamaTampil >= tahanMs;
  const berganti = calon !== lama.bentuk && bolehGanti;
  return {
    nilai,
    bentuk: berganti ? calon : lama.bentuk,
    sejakGanti: berganti ? kini : lama.sejakGanti,
    terakhirBunyi,
    waktu: kini,
  };
}
