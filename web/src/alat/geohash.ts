/** Geohash kecil untuk peta sekitar (C3). Sama dengan geofire-common di server, tanpa pustaka tambahan. */

const HURUF = '0123456789bcdefghjkmnpqrstuvwxyz';

export interface Kotak {
  readonly lintang: number;
  readonly bujur: number;
  readonly selatan: number;
  readonly utara: number;
  readonly barat: number;
  readonly timur: number;
}

export function kodeGeohash(lintang: number, bujur: number, presisi: number): string {
  let [lMin, lMax, bMin, bMax] = [-90, 90, -180, 180];
  let hasil = '';
  let bit = 0;
  let nilai = 0;
  let giliranBujur = true;
  while (hasil.length < presisi) {
    if (giliranBujur) {
      const tengah = (bMin + bMax) / 2;
      if (bujur >= tengah) { nilai = nilai * 2 + 1; bMin = tengah; } else { nilai *= 2; bMax = tengah; }
    } else {
      const tengah = (lMin + lMax) / 2;
      if (lintang >= tengah) { nilai = nilai * 2 + 1; lMin = tengah; } else { nilai *= 2; lMax = tengah; }
    }
    giliranBujur = !giliranBujur;
    if (++bit === 5) { hasil += HURUF[nilai]; bit = 0; nilai = 0; }
  }
  return hasil;
}

/** Kotak dan titik tengah sebuah geohash; null bila ada huruf yang tidak sah. */
export function kotakGeohash(kode: string): Kotak | null {
  let [lMin, lMax, bMin, bMax] = [-90, 90, -180, 180];
  let giliranBujur = true;
  for (const huruf of kode) {
    const nilai = HURUF.indexOf(huruf);
    if (nilai < 0) return null;
    for (let i = 4; i >= 0; i--) {
      const satu = (nilai >> i) & 1;
      if (giliranBujur) { const t = (bMin + bMax) / 2; if (satu) bMin = t; else bMax = t; }
      else { const t = (lMin + lMax) / 2; if (satu) lMin = t; else lMax = t; }
      giliranBujur = !giliranBujur;
    }
  }
  if (kode.length === 0) return null;
  return { lintang: (lMin + lMax) / 2, bujur: (bMin + bMax) / 2, selatan: lMin, utara: lMax, barat: bMin, timur: bMax };
}

/** Jarak dua titik dalam meter (haversine). */
export function jarakMeter(a: { lintang: number; bujur: number }, b: { lintang: number; bujur: number }): number {
  const rad = Math.PI / 180;
  const dl = (b.lintang - a.lintang) * rad;
  const db = (b.bujur - a.bujur) * rad;
  const h = Math.sin(dl / 2) ** 2 + Math.cos(a.lintang * rad) * Math.cos(b.lintang * rad) * Math.sin(db / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** Awalan geohash yang menutup kotak sekitar ±jarak derajat di sekeliling titik, tanpa duplikat. */
export function awalanSekitar(lintang: number, bujur: number, presisi: number, selisih: number): string[] {
  const hasil = new Set<string>();
  for (const dl of [-selisih, 0, selisih]) for (const db of [-selisih, 0, selisih]) hasil.add(kodeGeohash(lintang + dl, bujur + db, presisi));
  return [...hasil];
}
