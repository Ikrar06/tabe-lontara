import type { KartuAduan } from '@kontrak/tipe';
import { el, isi } from '../alat/elemen';
import { ringkasTempat } from '../alat/lokasi';
import { kelengkapan } from '../keadaan/kartu';
import type { NamaIsian } from '../keadaan/kartu';
import { ikon } from './ikon';
import type { NamaIkon } from './ikon';
import { labelPerkiraan } from './label';

/**
 * Kartu "Aduan sedang disusun" di layar Bicara dan Ketik. Isian yang belum ada tampil
 * sebagai baris kerangka; isian baru tersorot sebentar supaya warga melihat Tabe' mencatat.
 */

export interface KartuSusun {
  elemen: HTMLElement;
  perbarui(kartu: KartuAduan, berubah?: ReadonlySet<NamaIsian>): void;
}

interface Petak {
  isian: NamaIsian;
  judul: string;
  gambar: NamaIkon;
  nilai: (kartu: KartuAduan) => string | undefined;
  perkiraan?: boolean;
  pilihan?: boolean;
}

const PETAK: readonly Petak[] = [
  { isian: 'kategori', judul: 'Kategori', gambar: 'label', nilai: (k) => k.kategori, perkiraan: true },
  { isian: 'lokasi', judul: 'Lokasi', gambar: 'pin', nilai: (k) => (k.lokasi ? k.lokasi.nama_jalan || ringkasTempat(k.lokasi) || 'Titik sudah dicatat' : undefined) },
  { isian: 'cerita', judul: 'Cerita', gambar: 'daftar', nilai: (k) => k.judul ?? k.detail },
  { isian: 'foto', judul: 'Foto', gambar: 'gambar', nilai: (k) => (k.foto.length > 0 ? `${k.foto.length} foto` : undefined), pilihan: true },
];

const LAMA_SOROT_MS = 1000;

function buatPetak(petak: Petak, kartu: KartuAduan, sorot: boolean): HTMLElement {
  const nilai = petak.nilai(kartu);
  const kepala = el(
    'div',
    { class: 'tl-petak__kepala' },
    ikon(petak.gambar, 16),
    el('span', {}, petak.judul),
    nilai ? el('span', { class: 'tl-petak__centang' }, ikon('centang', 16)) : null,
  );
  const badan = nilai
    ? el('div', { class: 'tl-petak__baris' }, el('span', { class: 'tl-petak__nilai' }, nilai), petak.perkiraan ? labelPerkiraan() : null)
    : petak.pilihan
      ? el('div', { class: 'tl-petak__nilai tl-petak__nilai--redup' }, 'Boleh tanpa foto')
      : el('div', { class: 'tl-kerangka tl-petak__kerangka', 'aria-label': 'Belum terisi' });
  const elemen = el('div', { class: 'tl-petak', 'data-terisi': nilai ? 'ya' : 'belum', ...(petak.pilihan && !nilai ? { 'data-pilihan': true } : {}) }, kepala, badan);
  if (sorot && nilai) {
    elemen.classList.add('tl-petak--baru');
    setTimeout(() => elemen.classList.remove('tl-petak--baru'), LAMA_SOROT_MS);
  }
  return elemen;
}

export function buatKartuSusun(awal: KartuAduan): KartuSusun {
  const hitung = el('span', { class: 'tl-susun__hitung', 'aria-hidden': 'true' });
  const lingkar = el('div', { class: 'tl-susun__lingkar' }, hitung);
  const kisi = el('div', { class: 'tl-susun__kisi' });
  const keterangan = el('div', { class: 'tl-susun__keterangan' });
  const elemen = el(
    'section',
    { class: 'tl-kartu tl-susun', 'aria-live': 'polite', 'aria-label': 'Aduan sedang disusun' },
    el('div', { class: 'tl-susun__kepala' }, lingkar, el('div', {}, el('div', { class: 'tl-teks-judul-4' }, 'Aduan sedang disusun'), keterangan)),
    kisi,
  );

  const perbarui = (kartu: KartuAduan, berubah: ReadonlySet<NamaIsian> = new Set()): void => {
    const lengkap = kelengkapan(kartu);
    hitung.textContent = `${lengkap.terisi}/${lengkap.dari}`;
    lingkar.style.setProperty('--tl-bagian', String(lengkap.terisi / lengkap.dari));
    keterangan.textContent = lengkap.terisi === lengkap.dari ? 'Sudah lengkap, silakan periksa' : "Diisi Tabe' dari percakapan";
    const sorotCerita = berubah.has('cerita') || berubah.has('judul');
    isi(kisi, ...PETAK.map((petak) => buatPetak(petak, kartu, petak.isian === 'cerita' ? sorotCerita : berubah.has(petak.isian))));
  };

  perbarui(awal);
  return { elemen, perbarui };
}
