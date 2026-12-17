import { LABEL_STATUS } from '@kontrak/tipe';
import type { Status } from '@kontrak/tipe';
import { el } from '../alat/elemen';
import { ikon } from './ikon';
import type { NamaIkon } from './ikon';

/** Label "perkiraan AI": wajib di samping setiap taksiran model (DESIGN.md). */
export function labelPerkiraan(): HTMLElement {
  return el('span', { class: 'tl-label-ai' }, 'perkiraan AI');
}

export function chipStatus(status: Status): HTMLElement {
  const kelas = status === 'selesai' ? 'tl-chip tl-chip--selesai' : 'tl-chip tl-chip--diproses';
  return el('span', { class: kelas }, el('span', { class: 'tl-chip__titik' }), LABEL_STATUS[status]);
}

export function chipPelapor(jumlah: number): HTMLElement | null {
  if (jumlah <= 1) return null;
  return el('span', { class: 'tl-chip' }, ikon('warga', 16), `+${jumlah - 1} warga`);
}

export function tombolIkon(nama: NamaIkon, label: string, kelas = '', padaTekan?: (kejadian: Event) => void): HTMLButtonElement {
  return el('button', { type: 'button', class: `tl-tombol-ikon ${kelas}`.trim(), 'aria-label': label, ...(padaTekan ? { onclick: padaTekan } : {}) }, ikon(nama, 20));
}

/** Pita galat yang tidak menghentikan layar, dengan satu aksi. */
export function pitaGalat(judul: string, pesan: string, aksi?: { label: string; jalankan: () => void }): HTMLElement {
  return el(
    'div',
    { class: 'tl-pita', role: 'alert' },
    el('span', { class: 'tl-pita__ikon' }, ikon('peringatan', 20)),
    el('div', { class: 'tl-pita__isi' }, el('div', { class: 'tl-pita__judul' }, judul), el('div', {}, pesan)),
    aksi ? el('button', { type: 'button', class: 'tl-tombol tl-tombol--sedang tl-tombol--kedua', onclick: aksi.jalankan }, aksi.label) : null,
  );
}

/** Keadaan kosong, galat, atau memuat di tengah layar: ikon, judul, kalimat, satu aksi. */
export function keadaan(gambar: NamaIkon, judul: string, pesan: string, aksi?: HTMLElement): HTMLElement {
  return el(
    'div',
    { class: 'tl-keadaan' },
    el('span', { class: 'tl-keadaan__ikon' }, ikon(gambar, 28)),
    el('div', { class: 'tl-keadaan__judul' }, judul),
    el('div', { class: 'tl-keadaan__isi' }, pesan),
    aksi ?? null,
  );
}
