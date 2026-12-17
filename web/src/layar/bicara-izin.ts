import { el, isi } from '../alat/elemen';
import { ikon } from '../komponen/ikon';
import type { NamaIkon } from '../komponen/ikon';
import { maskotLayar } from '../komponen/maskot';

/** Layar izin sebelum percakapan suara dan layar penjelas saat izin ditolak, tanpa internet, atau sambungan lemah (w11, w12, w19, w20). */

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

interface Lembar {
  gambar: NamaIkon;
  judul: string;
  pesan: string;
  judulDaftar: string;
  daftar: readonly HTMLElement[];
  tombol: readonly HTMLElement[];
}

/** Bagian atas oranye dengan penjelasan, lembar putih di bawah dengan langkah atau pilihan (acuan warga-keadaan-sulit). */
function tampilLembar(akar: HTMLElement, lembar: Lembar): void {
  isi(
    akar,
    el(
      'main',
      { class: 'tl-izin' },
      el('div', { class: 'tl-kepala tl-kepala--lembar' }, el('a', { class: 'tl-tombol-ikon tl-tombol-ikon--kaca', href: '#/', 'aria-label': 'Tutup' }, ikon('tutup', 20))),
      el('div', { class: 'tl-izin__atas' }, el('span', { class: 'tl-lingkar-kaca' }, ikon(lembar.gambar, 28)), el('h1', { class: 'tl-teks-judul-2' }, lembar.judul), el('p', { class: 'tl-hero__redup' }, lembar.pesan)),
      el('div', { class: 'tl-izin__lembar' }, el('h2', { class: 'tl-bagian' }, lembar.judulDaftar), ...lembar.daftar, el('div', { class: 'tl-kaki tl-kaki--susun' }, ...lembar.tombol)),
    ),
  );
}

function tombolCobaLagi(jalankan: () => void): HTMLButtonElement {
  return el('button', { type: 'button', class: 'tl-tombol tl-tombol--penuh', onclick: jalankan }, ikon('ulang', 20), 'Coba lagi');
}

const LANGKAH_MIKROFON = [
  ['Ketuk ikon gembok atau setelan', 'Di samping alamat situs, bagian atas layar'],
  ['Pilih Izin, lalu Mikrofon', 'Ubah menjadi Izinkan'],
  ['Kembali ke sini', 'Lalu ketuk Coba lagi'],
] as const;

/** W20: mikrofon ditolak. Warga diberi langkah menyalakan, atau lanjut mengetik. */
export function tampilMikrofonDitolak(akar: HTMLElement, ulang: () => void): void {
  tampilLembar(akar, {
    gambar: 'mikrofon',
    judul: 'Mikrofon belum diizinkan',
    pesan: "Tabe' belum bisa mendengar Anda. Nyalakan izinnya, atau lanjut dengan mengetik.",
    judulDaftar: 'Cara menyalakan',
    daftar: [
      el(
        'ol',
        { class: 'tl-langkah' },
        ...LANGKAH_MIKROFON.map(([judul, penjelasan], i) =>
          el('li', { class: 'tl-kartu tl-langkah__butir' }, el('span', { class: 'tl-langkah__nomor', 'aria-hidden': 'true' }, String(i + 1)), el('span', {}, el('span', { class: 'tl-butir__judul' }, judul), el('br', {}), el('span', { class: 'tl-butir__isi' }, penjelasan))),
        ),
      ),
    ],
    tombol: [tombolCobaLagi(ulang), el('a', { class: 'tl-tombol tl-tombol--kedua tl-tombol--penuh', href: '#/ketik' }, ikon('papanKetik', 20), 'Lanjut dengan mengetik')],
  });
}

function pilihanTautan(gambar: NamaIkon, judul: string, penjelasan: string, alamat: string, kelasIkon = 'tl-butir__ikon--abu'): HTMLElement {
  return el('a', { class: 'tl-kartu tl-butir', href: alamat }, el('span', { class: `tl-butir__ikon ${kelasIkon}` }, ikon(gambar, 24)), el('span', {}, el('span', { class: 'tl-butir__judul' }, judul), el('br', {}), el('span', { class: 'tl-butir__isi' }, penjelasan)), ikon('kanan', 20));
}

/** W19: tidak ada internet saat Lapor ditekan. Yang tersimpan di HP dan 112 tetap bisa dipakai. */
export function tampilTanpaInternet(akar: HTMLElement, ulang: () => void): void {
  tampilLembar(akar, {
    gambar: 'tanpaSinyal',
    judul: 'Tidak ada sambungan internet',
    pesan: "Tabe' butuh internet untuk mendengar cerita dan mengirim aduan Anda.",
    judulDaftar: 'Yang masih bisa dilakukan',
    daftar: [
      pilihanTautan('daftar', 'Lihat aduan tersimpan', 'Kabar terakhir yang sudah ada di HP ini', '#/aduan'),
      pilihanTautan('telepon', 'Telepon 112', 'Untuk keadaan darurat, tanpa internet', 'tel:112', 'tl-butir__ikon--darurat'),
    ],
    tombol: [tombolCobaLagi(ulang)],
  });
}
