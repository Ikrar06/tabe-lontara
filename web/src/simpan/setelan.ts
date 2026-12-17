import { uraiSetelan } from './setelan-urai';
import type { Setelan } from './setelan-urai';

/**
 * Setelan tampilan di HP ini (kunci "tabe.setelan"): ukuran huruf dan bacakan jawaban.
 * Tidak memuat data aduan atau data pribadi.
 */

const KUNCI = 'tabe.setelan';

export function ambilSetelan(): Setelan {
  try {
    return uraiSetelan(localStorage.getItem(KUNCI));
  } catch {
    return uraiSetelan(null);
  }
}

/** Ukuran huruf dipasang di <html data-huruf>, gaya membesarkan seluruh layar dari sana. */
export function terapkanTampilan(setelan: Setelan = ambilSetelan()): void {
  document.documentElement.dataset.huruf = setelan.ukuran_huruf;
}

/** false bila browser menolak menyimpan; setelan tetap berlaku sampai halaman ditutup. */
export function ubahSetelan(perubahan: Partial<Setelan>): boolean {
  const baru = { ...ambilSetelan(), ...perubahan };
  terapkanTampilan(baru);
  try {
    localStorage.setItem(KUNCI, JSON.stringify(baru));
    return true;
  } catch {
    return false;
  }
}
