import type { KartuAduan } from '@kontrak/tipe';
import { el, isi } from '../alat/elemen';
import { ikon } from '../komponen/ikon';
import { hapusFoto, kelengkapan } from '../keadaan/kartu';

/** Kartu ringkas "Aduan sedang disusun" di layar Ketik, dengan tombol Periksa saat sudah lengkap. */

export interface Ringkasan {
  elemen: HTMLElement;
  perbarui(kartu: KartuAduan): void;
}

function chip(nama: string, nilai: string | undefined): HTMLElement {
  return nilai ? el('span', { class: 'tl-chip tl-chip--hijau' }, ikon('centang', 16), nilai) : el('span', { class: 'tl-chip tl-chip--abu' }, nama);
}

export function buatRingkasan(awal: KartuAduan): Ringkasan {
  const elemen = el('section', { class: 'tl-kartu tl-susun', 'aria-live': 'polite', 'aria-label': 'Aduan sedang disusun' });

  const perbarui = (kartu: KartuAduan): void => {
    const lengkap = kelengkapan(kartu);
    const lingkar = el('div', { class: 'tl-susun__lingkar' }, `${lengkap.terisi}/${lengkap.dari}`);
    lingkar.style.setProperty('--tl-bagian', String(lengkap.terisi / lengkap.dari));
    const foto =
      kartu.foto.length > 0
        ? el(
            'div',
            { class: 'tl-foto-kecil' },
            ...kartu.foto.map((sumber, i) => el('div', { class: 'tl-foto-kecil__butir' }, el('img', { src: sumber, alt: `Foto ${i + 1}` }), el('button', { type: 'button', class: 'tl-foto-kecil__hapus', 'aria-label': `Hapus foto ${i + 1}`, onclick: () => hapusFoto(i) }, ikon('tutup', 16)))),
          )
        : null;
    isi(
      elemen,
      el(
        'div',
        { class: 'tl-susun__kepala' },
        lingkar,
        el(
          'div',
          {},
          el('div', { class: 'tl-teks-isi-tebal' }, lengkap.kurang.length === 0 ? 'Aduan siap diperiksa' : 'Aduan sedang disusun'),
          el('div', { class: 'tl-pilihan' }, chip('Jenis masalah', kartu.kategori), chip('Cerita', kartu.judul ?? (kartu.detail ? 'Cerita' : undefined)), chip('Lokasi', kartu.lokasi?.nama_jalan ?? (kartu.lokasi ? 'Lokasi' : undefined))),
        ),
      ),
      foto,
      lengkap.kurang.length === 0 ? el('a', { class: 'tl-tombol tl-tombol--penuh', href: '#/periksa' }, 'Periksa aduan', ikon('kanan', 20)) : null,
    );
  };

  perbarui(awal);
  return { elemen, perbarui };
}
