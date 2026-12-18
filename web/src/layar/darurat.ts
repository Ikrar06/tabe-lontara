import { el, isi } from '../alat/elemen';
import { ikon } from '../komponen/ikon';
import { ambilKartu, kanalSekarang, kelengkapan, kosongkanKartu, lewatiDarurat } from '../keadaan/kartu';
import { gantiAlamat } from '../router';

/** Darurat (acuan docs/layar/w10-darurat.png). Satu-satunya layar yang memakai merah penuh. */

const LAYANAN: ReadonlyArray<readonly [nama: string, kategori: string]> = [
  ['Ambulans', 'Ambulans'],
  ['Kebakaran', 'Kebakaran'],
  ['Kecelakaan', 'Kecelakaan'],
  ['Kriminalitas', 'Kriminalitas'],
  ['KDRT', 'KDRT'],
  ['Bencana alam', 'Bencana'],
];
const LANGKAH = ['Jauhi sumber bahaya, ajak orang lain menjauh.', 'Sebutkan alamat dan patokan dengan jelas.', 'Jangan tutup telepon sebelum petugas selesai.'];

export function tampil(akar: HTMLElement): void {
  const kategori = ambilKartu().kategori;
  const sebut = kategori ? `Anda menyebut ${kategori.toLowerCase()}. ` : '';

  const tutup = (): void => {
    kosongkanKartu();
    gantiAlamat('/');
  };
  const lanjut = (): void => {
    lewatiDarurat();
    if (kelengkapan().kurang.length === 0) gantiAlamat('/periksa');
    else gantiAlamat(kanalSekarang() === 'ketik' ? '/ketik' : '/lapor');
  };

  const hero = el(
    'header',
    { class: 'tl-hero tl-hero--darurat' },
    el(
      'div',
      { class: 'tl-hero__baris' },
      el('button', { type: 'button', class: 'tl-tombol-ikon tl-tombol-ikon--kaca', 'aria-label': 'Tutup', onclick: tutup }, ikon('tutup', 20)),
      el('span', { class: 'tl-chip tl-chip--putih tl-chip--darurat' }, ikon('peringatan', 16), 'Darurat'),
    ),
    el('div', {}, el('h1', { class: 'tl-teks-judul-1' }, 'Ini terdengar darurat'), el('p', { class: 'tl-hero__redup' }, `${sebut}Jangan menunggu antrean aduan, telepon sekarang.`)),
    el('a', { class: 'tl-telepon', href: 'tel:112', 'aria-label': 'Telepon 112 sekarang' }, el('span', { class: 'tl-telepon__ikon' }, ikon('telepon', 28)), el('span', { class: 'tl-teks-angka-besar' }, '112'), ikon('kanan', 24)),
  );

  const layanan = el(
    'section',
    { class: 'tl-kartu' },
    el('h2', { class: 'tl-teks-isi-sedang-tebal' }, '112 melayani keadaan ini'),
    el('div', { class: 'tl-pilihan tl-pilihan--kisi' }, ...LAYANAN.map(([nama, cocok]) => el('span', { class: kategori && kategori.toLowerCase().includes(cocok.toLowerCase()) ? 'tl-chip tl-chip--merah' : 'tl-chip tl-chip--abu' }, nama))),
  );
  const langkah = el(
    'section',
    { class: 'tl-kartu' },
    el('h2', { class: 'tl-teks-isi-sedang-tebal' }, 'Sambil menunggu bantuan'),
    el('ol', { class: 'tl-nomor' }, ...LANGKAH.map((teks, i) => el('li', {}, el('span', { class: 'tl-nomor__angka', 'aria-hidden': 'true' }, i + 1), el('span', {}, teks)))),
  );

  isi(
    akar,
    el(
      'main',
      { class: 'tl-layar tl-layar--darurat' },
      hero,
      el('div', { class: 'tl-isi' }, layanan, langkah),
      el('div', { class: 'tl-kaki tl-isi' }, el('button', { type: 'button', class: 'tl-tombol tl-tombol--kedua tl-tombol--penuh', onclick: lanjut }, 'Bukan darurat, lanjut melapor')),
    ),
  );
}
