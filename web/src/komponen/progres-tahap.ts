import { LABEL_STATUS, URUTAN_STATUS } from '@kontrak/tipe';
import type { Status, Waktu } from '@kontrak/tipe';
import { el } from '../alat/elemen';
import { tanggalJam } from '../alat/waktu';
import { ikon } from './ikon';

/**
 * Progres empat tahap: Diterima, Diperiksa, Diteruskan, Selesai.
 * Selalu disertai teks tahap, tidak hanya warna (DESIGN.md).
 */

export function buatProgres(status: Status, waktu: Partial<Record<Status, Waktu>> = {}, denganWaktu = false): HTMLElement {
  const posisi = URUTAN_STATUS.indexOf(status);
  const butir = URUTAN_STATUS.map((tahap, i) => {
    const keadaan = i < posisi ? 'lewat' : i === posisi ? 'kini' : 'nanti';
    const kapan = waktu[tahap];
    return el(
      'li',
      { class: 'tl-progres__tahap', 'data-keadaan': keadaan, ...(tahap === 'selesai' ? { 'data-akhir': true } : {}), ...(keadaan === 'kini' ? { 'aria-current': 'step' } : {}) },
      el('span', { class: 'tl-progres__titik' }, keadaan === 'lewat' ? ikon('centang', 16) : null),
      el('span', { class: 'tl-progres__nama' }, LABEL_STATUS[tahap]),
      denganWaktu && kapan ? el('span', { class: 'tl-progres__waktu' }, tanggalJam(kapan)) : null,
    );
  });
  return el('ol', { class: 'tl-progres', 'aria-label': `Tahap aduan: ${LABEL_STATUS[status]}` }, ...butir);
}
