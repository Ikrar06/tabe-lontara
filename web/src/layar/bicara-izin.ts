import { el, isi } from '../alat/elemen';
import { ikon } from '../komponen/ikon';
import type { NamaIkon } from '../komponen/ikon';
import { maskotLayar } from '../komponen/maskot';

/** Layar izin sebelum percakapan suara dan layar penjelas saat izin ditolak atau sambungan lemah (w11, w12). */

function butir(gambar: NamaIkon, judul: string, penjelasan: string): HTMLElement {
  return el('div', { class: 'tl-kartu tl-butir' }, el('span', { class: 'tl-butir__ikon' }, ikon(gambar, 24)), el('div', {}, el('div', { class: 'tl-butir__judul' }, judul), el('div', { class: 'tl-butir__isi' }, penjelasan)));
}

export function tampilIzin(akar: HTMLElement, izinkan: () => void): void {
  const tombol = el('button', { type: 'button', class: 'tl-tombol tl-tombol--penuh' }, 'Izinkan');
  tombol.addEventListener('click', () => {
    tombol.disabled = true;
    tombol.textContent = 'Menyiapkan...';
    izinkan();
  });
  isi(
    akar,
    el(
      'main',
      { class: 'tl-izin' },
      el('div', { class: 'tl-izin__atas' }, maskotLayar('senang', 'tl-maskot--besar').elemen, el('h1', { class: 'tl-teks-judul-1' }, "Tabe', saya siap membantu"), el('p', { class: 'tl-hero__redup' }, 'Ceritakan masalah di sekitar Anda. Saya yang menyusun aduannya.')),
      el(
        'div',
        { class: 'tl-izin__lembar' },
        el('h2', { class: 'tl-teks-judul-3' }, "Boleh Tabe' memakai mikrofon dan lokasi?"),
        butir('mikrofon', 'Mikrofon', 'Untuk mendengar cerita Anda. Rekaman hanya dipakai menyusun aduan.'),
        butir('pin', 'Lokasi', "Untuk mengisi kelurahan dan titik aduan. Kalau ditolak, Tabe' menanyakan nama jalannya."),
        el('div', { class: 'tl-kaki tl-kaki--susun' }, tombol, el('a', { class: 'tl-tombol tl-tombol--kedua tl-tombol--penuh', href: '#/ketik' }, ikon('papanKetik', 20), 'Tolak, ketik saja')),
      ),
    ),
  );
}

export interface PilihanKendala {
  gambar: NamaIkon;
  judul: string;
  penjelasan: string;
  jalankan?: () => void;
  alamat?: string;
}

/** Satu layar untuk: mikrofon ditolak, suara belum tersedia, dan sambungan kurang stabil. */
export function tampilKendala(akar: HTMLElement, gambar: NamaIkon, judul: string, pesan: string, pilihan: readonly PilihanKendala[], tersimpan?: string): void {
  const baris = pilihan.map((p) => {
    const isiBaris = [el('span', { class: 'tl-butir__ikon tl-butir__ikon--abu' }, ikon(p.gambar, 24)), el('span', {}, el('span', { class: 'tl-butir__judul' }, p.judul), el('br', {}), el('span', { class: 'tl-butir__isi' }, p.penjelasan)), ikon('kanan', 20)];
    return p.alamat ? el('a', { class: 'tl-kartu tl-butir', href: p.alamat }, ...isiBaris) : el('button', { type: 'button', class: 'tl-kartu tl-butir', onclick: () => p.jalankan?.() }, ...isiBaris);
  });
  isi(
    akar,
    el(
      'main',
      { class: 'tl-bicara' },
      el('div', { class: 'tl-kepala' }, el('a', { class: 'tl-tombol-ikon tl-tombol-ikon--kaca', href: '#/', 'aria-label': 'Tutup' }, ikon('tutup', 20)), el('div', {}), el('div', { class: 'tl-kepala__kanan' })),
      el('div', { class: 'tl-izin__atas' }, el('span', { class: 'tl-lingkar-kaca' }, ikon(gambar, 28)), el('h1', { class: 'tl-teks-judul-2' }, judul), el('p', { class: 'tl-hero__redup' }, pesan)),
      el('div', { class: 'tl-daftar' }, ...baris),
      tersimpan ? el('div', { class: 'tl-kartu tl-kartu--kaca tl-kaki--bawah' }, el('div', { class: 'tl-teks-isi-tebal' }, 'Aduan tersimpan'), el('div', { class: 'tl-hero__redup tl-teks-label-reguler' }, tersimpan)) : null,
    ),
  );
}
