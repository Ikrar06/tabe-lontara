import { el } from '../alat/elemen';
import { ikon } from './ikon';

/** Dok navigasi melayang: Beranda, Lapor (bulat oranye), Aduan saya. Disembunyikan selama alur lapor. */

export type IsiDok = 'beranda' | 'aduan';

export function buatDok(aktif: IsiDok): HTMLElement {
  const butir = (nama: IsiDok, alamat: string, label: string, gambar: 'rumah' | 'daftar'): HTMLElement => {
    const terpilih = nama === aktif;
    return el(
      'a',
      { class: 'tl-dok__item', href: alamat, 'aria-label': label, ...(terpilih ? { 'aria-current': 'page' } : {}) },
      ikon(gambar, 24),
      terpilih ? el('span', {}, label) : null,
    );
  };
  return el(
    'nav',
    { class: 'tl-dok', 'aria-label': 'Navigasi utama' },
    butir('beranda', '#/', 'Beranda', 'rumah'),
    el('a', { class: 'tl-dok__lapor tl-dok__lapor--tautan', href: '#/lapor', 'aria-label': 'Laporkan masalah' }, ikon('mikrofon', 28)),
    butir('aduan', '#/aduan', 'Aduan', 'daftar'),
  );
}
