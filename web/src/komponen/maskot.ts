import { el } from '../alat/elemen';
import { buatMaskot } from '../maskot/maskot';
import type { KeadaanMaskot, Maskot } from '../maskot/maskot';

/**
 * Maskot siap tempel untuk layar: membuat wadah berukuran (.tl-maskot dan variannya), lalu mengisinya
 * dengan maskot bergerak dari web/src/maskot/maskot.ts. Maskot berhenti sendiri saat wadahnya lepas dari halaman.
 */

export type { KeadaanMaskot } from '../maskot/maskot';

export interface MaskotLayar extends Maskot {
  elemen: HTMLElement;
}

export function maskotLayar(awal: KeadaanMaskot = 'diam', kelas = ''): MaskotLayar {
  const elemen = el('div', { class: `tl-maskot ${kelas}`.trim() });
  const maskot = buatMaskot(elemen);
  maskot.setelKeadaan(awal);
  return { elemen, ...maskot };
}
