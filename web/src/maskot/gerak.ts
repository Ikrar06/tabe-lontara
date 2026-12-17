/**
 * Fungsi pose maskot. Semuanya murni: pose adalah fungsi waktu, bukan timbunan keadaan,
 * sehingga gerak tetap sama pada 30 maupun 60 bingkai per detik.
 * Satuan panjang adalah satuan viewBox SVG (835 x 786). Angka "px" di rancangan dihitung
 * pada maskot selebar 220 px, lalu ikut mengecil di ukuran yang lebih kecil.
 */

export type KeadaanMaskot = 'diam' | 'mendengar' | 'bicara' | 'berpikir' | 'senang';

export const LEBAR_VIEWBOX = 835;
export const TINGGI_VIEWBOX = 786;
const SATUAN_PER_PX = LEBAR_VIEWBOX / 220;

export const GERAK = {
  /** Lama pindah antar keadaan: tetapan waktu 65 ms mencapai 95 persen dalam sekitar 200 ms. */
  tetapanPindahMs: 65,
  napasSkala: 0.012,
  napasDetik: 4,
  denyutDetik: 1.4,
  denyutDasar: 0.004,
  denyutSuara: 0.008,
  miringDerajat: 2.5,
  mataMendengar: 1.06,
  lirikX: -14,
  lirikY: -12,
  anggukSatuan: 4 * SATUAN_PER_PX,
  ayunDerajat: 1.4,
  ayunMs: 2400,
  kedipMs: 120,
  kedipLambatMs: 300,
  lompatMs: 900,
  lompatSatuan: 18 * SATUAN_PER_PX,
  popMulutMs: 120,
} as const;

/** Bobot tiap gerak pada satu keadaan. Nilai di antaranya dicapai dengan pendekatan halus. */
export interface Bobot {
  readonly napas: number;
  readonly denyut: number;
  readonly miring: number;
  readonly mata: number;
  readonly lirikX: number;
  readonly lirikY: number;
  readonly ayun: number;
}

export const BOBOT: Readonly<Record<KeadaanMaskot, Bobot>> = {
  diam: { napas: 1, denyut: 0, miring: 0, mata: 1, lirikX: 0, lirikY: 0, ayun: 1 },
  mendengar: { napas: 0.4, denyut: 1, miring: GERAK.miringDerajat, mata: GERAK.mataMendengar, lirikX: 0, lirikY: 0, ayun: 0 },
  bicara: { napas: 0.5, denyut: 0, miring: 0, mata: 1, lirikX: 0, lirikY: 0, ayun: 0 },
  berpikir: { napas: 0.7, denyut: 0, miring: 0, mata: 1, lirikX: GERAK.lirikX, lirikY: GERAK.lirikY, ayun: 0 },
  senang: { napas: 1, denyut: 0, miring: 0, mata: 1, lirikX: 0, lirikY: 0, ayun: 1 },
};

const easeOut = (u: number): number => 1 - (1 - u) ** 3;
const easeIn = (u: number): number => u ** 2;
const antara = (a: number, b: number, u: number): number => a + (b - a) * u;

/** Mendekati sasaran secara eksponensial, tidak bergantung pada laju bingkai. */
export function dekati(kini: number, sasaran: number, selangMs: number, tetapanMs: number = GERAK.tetapanPindahMs): number {
  return kini + (sasaran - kini) * (1 - Math.exp(-selangMs / tetapanMs));
}

export function dekatiBobot(kini: Bobot, sasaran: Bobot, selangMs: number): Bobot {
  return {
    napas: dekati(kini.napas, sasaran.napas, selangMs),
    denyut: dekati(kini.denyut, sasaran.denyut, selangMs),
    miring: dekati(kini.miring, sasaran.miring, selangMs),
    mata: dekati(kini.mata, sasaran.mata, selangMs),
    lirikX: dekati(kini.lirikX, sasaran.lirikX, selangMs),
    lirikY: dekati(kini.lirikY, sasaran.lirikY, selangMs),
    ayun: dekati(kini.ayun, sasaran.ayun, selangMs),
  };
}

/** Napas: skala 1 sampai 1.012, satu tarikan tiap 4 detik. */
export function skalaNapas(detik: number): number {
  return 1 + GERAK.napasSkala * (0.5 - 0.5 * Math.cos((2 * Math.PI * detik) / GERAK.napasDetik));
}

/** Denyut saat mendengar; makin besar suara masuk, makin terasa. `tingkat` 0 sampai 4. */
export function skalaDenyut(detik: number, tingkat: number): number {
  const kuat = GERAK.denyutDasar + GERAK.denyutSuara * (Math.min(4, Math.max(0, tingkat)) / 4);
  return 1 + kuat * Math.sin((2 * Math.PI * detik) / GERAK.denyutDetik);
}

/** Skala Y mata selama satu kedip; `u` 0 sampai 1. */
export function skalaKedip(u: number): number {
  if (u <= 0 || u >= 1) return 1;
  return 1 - 0.92 * Math.sin(Math.PI * u);
}

/** Sudut ayunan passapu selama satu ayunan; mengembang lalu mereda. `u` 0 sampai 1. */
export function sudutAyun(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  return GERAK.ayunDerajat * Math.sin(2 * Math.PI * 2 * u) * Math.sin(Math.PI * u);
}

export interface PoseLompat {
  /** Geser tegak dalam satuan viewBox; negatif berarti naik. */
  readonly y: number;
  readonly skalaX: number;
  readonly skalaY: number;
}

const POSE_TENANG: PoseLompat = { y: 0, skalaX: 1, skalaY: 1 };

/** Lompatan senang: jongkok, lompat sambil meregang, mendarat memipih, lalu tenang seperti pegas. */
export function poseLompat(u: number): PoseLompat {
  if (u <= 0 || u >= 1) return POSE_TENANG;
  const jongkok = 0.16;
  const puncak = 0.42;
  const darat = 0.62;
  if (u < jongkok) {
    const s = easeOut(u / jongkok);
    return { y: 0, skalaX: antara(1, 1.05, s), skalaY: antara(1, 0.94, s) };
  }
  if (u < puncak) {
    const s = easeOut((u - jongkok) / (puncak - jongkok));
    return { y: -GERAK.lompatSatuan * s, skalaX: antara(1.05, 0.96, s), skalaY: antara(0.94, 1.06, s) };
  }
  if (u < darat) {
    const s = easeIn((u - puncak) / (darat - puncak));
    return { y: -GERAK.lompatSatuan * (1 - s), skalaX: antara(0.96, 1.07, s), skalaY: antara(1.06, 0.92, s) };
  }
  const w = (u - darat) / (1 - darat);
  const sisa = Math.exp(-5 * w) * Math.cos(2 * Math.PI * 1.6 * w) * (1 - w);
  return { y: 0, skalaX: 1 + 0.07 * sisa, skalaY: 1 - 0.08 * sisa };
}

export interface Pegas {
  readonly posisi: number;
  readonly laju: number;
}

/** Satu langkah pegas teredam (kekakuan 180, redaman 14): passapu menyusul kepala lalu berayun sebentar. */
export function langkahPegas(pegas: Pegas, sasaran: number, selangMs: number): Pegas {
  const dt = Math.min(50, Math.max(0, selangMs)) / 1000;
  const percepatan = -180 * (pegas.posisi - sasaran) - 14 * pegas.laju;
  const laju = pegas.laju + percepatan * dt;
  return { posisi: pegas.posisi + laju * dt, laju };
}
