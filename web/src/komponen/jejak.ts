import { el } from '../alat/elemen';
import { ikon } from './ikon';
import type { NamaIkon } from './ikon';

/** Daftar "Yang sudah dikerjakan Tabe'": ringkasan jejak agen dalam bahasa biasa, tanpa data pribadi. */

const IKON_BARIS: ReadonlyArray<readonly [RegExp, NamaIkon]> = [
  [/kategori/i, 'label'],
  [/lokasi|kel\.|kec\.|wilayah/i, 'pin'],
  [/laporan|gabung|serupa/i, 'warga'],
  [/urgensi|nilai/i, 'peringatan'],
];

const ikonUntuk = (baris: string): NamaIkon => IKON_BARIS.find(([pola]) => pola.test(baris))?.[1] ?? 'centang';

export function barisJejak(teks: string, kapan: string): HTMLElement {
  return el('li', { class: 'tl-jejak__baris' }, el('span', { class: 'tl-jejak__titik' }, ikon(ikonUntuk(teks), 16)), el('span', { class: 'tl-jejak__teks' }, teks), el('span', { class: 'tl-jejak__kapan' }, kapan));
}

export function barisNanti(teks: string): HTMLElement {
  return el('li', { class: 'tl-jejak__baris', 'data-nanti': true }, el('span', { class: 'tl-jejak__titik' }, ikon('jam', 16)), el('span', { class: 'tl-jejak__teks' }, teks), el('span', { class: 'tl-jejak__kapan' }, 'nanti'));
}
