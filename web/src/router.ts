import { el, isi } from './alat/elemen';
import { buatDok } from './komponen/dok';
import type { IsiDok } from './komponen/dok';
import { keadaan } from './komponen/label';

/**
 * Penjelajah layar berbasis hash. Satu pengecualian: alamat biasa /bukti/<kode>
 * langsung menampilkan halaman kirim bukti di web/src/bukti/ (jalur J7).
 * Tiap layar mengekspor tampil(akar, ...param) dan boleh mengembalikan fungsi pembersih.
 */

type Pembersih = (() => void) | void;

interface ModulLayar {
  tampil(akar: HTMLElement, ...param: string[]): Pembersih;
}

interface Rute {
  pola: RegExp;
  muat: () => Promise<ModulLayar>;
  dok?: IsiDok;
}

const RUTE: readonly Rute[] = [
  { pola: /^\/$/, muat: () => import('./layar/beranda'), dok: 'beranda' },
  { pola: /^\/lapor$/, muat: () => import('./layar/bicara') },
  { pola: /^\/ketik$/, muat: () => import('./layar/ketik') },
  { pola: /^\/periksa$/, muat: () => import('./layar/periksa') },
  { pola: /^\/hasil-foto$/, muat: () => import('./layar/hasil-foto') },
  { pola: /^\/terkirim\/(TL-\d{4,6})$/, muat: () => import('./layar/terkirim') },
  { pola: /^\/aduan$/, muat: () => import('./layar/aduan-saya'), dok: 'aduan' },
  { pola: /^\/aduan\/(TL-\d{4,6})$/, muat: () => import('./layar/detail'), dok: 'aduan' },
  { pola: /^\/darurat$/, muat: () => import('./layar/darurat') },
  { pola: /^\/setelan$/, muat: () => import('./layar/setelan') },
  { pola: /^\/tanya$/, muat: () => import('./layar/tanya') },
  { pola: /^\/sekitar$/, muat: () => import('./layar/sekitar') },
];

const POLA_BUKTI = /^\/bukti\/([A-Za-z0-9_-]{6,64})\/?$/;
const modulBukti = import.meta.glob<ModulLayar>('./bukti/halaman.ts');

let pembersih: Pembersih;
let urutanMuat = 0;

export function pindah(alamat: string): void {
  const tujuan = `#${alamat}`;
  if (location.hash === tujuan) return;
  location.hash = tujuan;
}

/** Mengganti alamat tanpa menambah riwayat, supaya tombol kembali tidak masuk lagi ke alur yang sudah selesai. */
export function gantiAlamat(alamat: string): void {
  location.replace(`#${alamat}`);
}

function bersihkan(): void {
  try {
    pembersih?.();
  } finally {
    pembersih = undefined;
  }
}

function tampilGagal(wadah: HTMLElement, judul: string, pesan: string, alamatBeranda = '#/'): void {
  bersihkan();
  isi(wadah, el('main', { class: 'tl-layar tl-layar--tengah' }, keadaan('peringatan', judul, pesan, el('a', { class: 'tl-tombol', href: alamatBeranda }, 'Ke Beranda'))));
}

async function tampilkan(wadah: HTMLElement, muat: () => Promise<ModulLayar>, param: string[], dok?: IsiDok): Promise<void> {
  const giliran = ++urutanMuat;
  bersihkan();
  try {
    const modul = await muat();
    if (giliran !== urutanMuat) return;
    const layar = el('div', { class: 'tl-bingkai__layar' });
    isi(wadah, layar, dok ? buatDok(dok) : null);
    wadah.dataset.dok = dok ? 'ya' : 'tidak';
    pembersih = modul.tampil(layar, ...param);
    window.scrollTo(0, 0);
  } catch {
    if (giliran === urutanMuat) tampilGagal(wadah, 'Halaman belum bisa dibuka', 'Periksa internet Anda, lalu coba lagi.');
  }
}

function jalurHash(): string {
  const jalur = location.hash.replace(/^#/, '');
  return jalur === '' ? '/' : jalur;
}

function arahkan(wadah: HTMLElement): void {
  const bukti = POLA_BUKTI.exec(location.pathname);
  if (bukti?.[1]) {
    const muat = modulBukti['./bukti/halaman.ts'];
    if (muat) void tampilkan(wadah, muat, [bukti[1]]);
    else tampilGagal(wadah, 'Halaman kirim bukti belum tersedia', 'Hubungi petugas yang memberi tautan ini.', '/');
    return;
  }
  if (/^\/bukti(\/|$)/.test(location.pathname)) {
    tampilGagal(wadah, 'Tautan tidak ditemukan', 'Periksa lagi tautannya. Salin seluruh alamat, jangan terpotong.', '/');
    return;
  }
  const jalur = jalurHash();
  for (const rute of RUTE) {
    const cocok = rute.pola.exec(jalur);
    if (cocok) {
      void tampilkan(wadah, rute.muat, cocok.slice(1), rute.dok);
      return;
    }
  }
  gantiAlamat('/');
}

export function mulaiRouter(wadah: HTMLElement): void {
  window.addEventListener('hashchange', () => arahkan(wadah));
  arahkan(wadah);
}
