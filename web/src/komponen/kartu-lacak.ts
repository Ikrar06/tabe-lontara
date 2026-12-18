import type { AduanSaya, Lacak } from '@kontrak/tipe';
import { el } from '../alat/elemen';
import { jarakWaktu } from '../alat/waktu';
import { alamatFotoAman } from '../lacak';
import { ikon } from './ikon';
import { chipPelapor, chipStatus } from './label';
import { buatProgres } from './progres-tahap';

/** Kartu satu aduan di Beranda dan Aduan saya (acuan w01-kartu-aduan-tahapan.png). */

export function kartuLacakMemuat(kode: string): HTMLElement {
  return el(
    'div',
    { class: 'tl-kartu tl-lacak', 'aria-busy': 'true' },
    el('div', { class: 'tl-lacak__atas' }, el('div', { class: 'tl-kerangka tl-lacak__foto' }), el('div', { class: 'tl-lacak__isi' }, el('div', { class: 'tl-lacak__kode' }, kode), el('div', { class: 'tl-kerangka tl-kerangka--baris' }), el('div', { class: 'tl-kerangka tl-kerangka--baris tl-kerangka--pendek' }))),
  );
}

export function kartuLacakTidakAda(kode: string, pesan: string): HTMLElement {
  return el('div', { class: 'tl-kartu tl-lacak' }, el('div', { class: 'tl-lacak__kode' }, kode), el('div', { class: 'tl-lacak__redup' }, pesan));
}

/**
 * `ringkas` untuk Beranda (w01): chip kanan memuat jumlah warga lain, tanpa baris bawah,
 * karena tahap sudah tampil di garis progres. Bentuk lengkap untuk Aduan saya (w08).
 */
export function kartuLacak(lacak: Lacak, entri?: AduanSaya, ringkas = false): HTMLElement {
  const foto = alamatFotoAman(lacak.foto_sebelum);
  const gambar = foto
    ? el('img', { class: 'tl-lacak__foto', src: foto, alt: 'Foto aduan', loading: 'lazy', referrerpolicy: 'no-referrer' })
    : el('div', { class: 'tl-lacak__foto tl-lacak__foto--kosong' }, ikon('gambar', 24));
  return el(
    'a',
    { class: 'tl-kartu tl-lacak', href: `#/aduan/${lacak.kode_lacak}`, 'aria-label': `Lihat aduan ${lacak.kode_lacak}: ${lacak.judul}` },
    el(
      'div',
      { class: 'tl-lacak__atas' },
      gambar,
      el('div', { class: 'tl-lacak__isi' }, el('div', { class: 'tl-lacak__baris' }, el('span', { class: 'tl-lacak__kode' }, lacak.kode_lacak), ringkas ? chipPelapor(lacak.jumlah_pelapor) : chipStatus(lacak.status)), el('div', { class: 'tl-lacak__judul' }, lacak.judul || lacak.kategori)),
    ),
    buatProgres(lacak.status),
    ringkas
      ? null
      : el(
          'div',
          { class: 'tl-lacak__bawah' },
          el('span', { class: 'tl-lacak__redup' }, ikon('jam', 16), entri ? jarakWaktu(entri.waktu) : lacak.nama_jalan),
          chipPelapor(lacak.jumlah_pelapor),
          el('span', { class: 'tl-lacak__lihat' }, 'Lihat', ikon('kanan', 16)),
        ),
  );
}
