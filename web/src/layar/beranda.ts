import wordmark from '../maskot/wordmark-gelap.svg';
import type { AduanSaya } from '@kontrak/tipe';
import { el, isi } from '../alat/elemen';
import { sapaan } from '../alat/waktu';
import { ikon } from '../komponen/ikon';
import { kartuLacak, kartuLacakMemuat, kartuLacakTidakAda } from '../komponen/kartu-lacak';
import { keadaan } from '../komponen/label';
import { maskotLayar } from '../komponen/maskot';
import { daftarAduanSaya } from '../simpan/aduan-saya';
import { pantauDaftar, sedangDiproses } from './pantau-daftar';

/** Beranda (acuan docs/layar/w01-beranda.png). */

const JUMLAH_TERAKHIR = 3;

function kartuUntuk(entri: AduanSaya, daftar: ReturnType<typeof pantauDaftar>): HTMLElement {
  const hasil = daftar.hasil(entri.kode_lacak);
  if (!hasil) return kartuLacakMemuat(entri.kode_lacak);
  if (hasil.jenis === 'ada') return kartuLacak(hasil.lacak, entri, true);
  return kartuLacakTidakAda(entri.kode_lacak, hasil.jenis === 'tidak_ada' ? 'Aduan ini belum bisa ditampilkan.' : 'Belum bisa memuat. Periksa internet Anda.');
}

export function tampil(akar: HTMLElement): () => void {
  const entri = daftarAduanSaya();
  const terakhir = entri.slice(0, JUMLAH_TERAKHIR);
  const angkaProses = el('div', { class: 'tl-teks-angka-besar' }, '0');
  const angkaSelesai = el('div', { class: 'tl-teks-angka-besar' }, '0');
  const wadahDaftar = el('div', { class: 'tl-daftar' });

  const hero = el(
    'header',
    { class: 'tl-hero' },
    el('div', { class: 'tl-hero__baris' }, el('img', { class: 'tl-hero__logo', src: wordmark, alt: "Tabe'", width: '296', height: '79' }), el('a', { class: 'tl-tombol-ikon tl-tombol-ikon--kaca', href: '#/setelan', 'aria-label': 'Setelan' }, ikon('setelan', 24))),
    el('div', { class: 'tl-hero__baris' }, el('h1', { class: 'tl-teks-judul-1 tl-hero__sapa' }, `${sapaan()}, ada yang bisa dibantu?`), maskotLayar('diam').elemen),
    el(
      'section',
      { class: 'tl-kartu tl-kartu--kaca', 'aria-label': 'Laporan Anda' },
      el('div', { class: 'tl-angka__kepala' }, el('span', { class: 'tl-teks-isi-besar-tebal' }, 'Laporan Anda'), el('a', { class: 'tl-angka__tautan', href: '#/aduan' }, 'Lihat semua', ikon('kanan', 16))),
      el(
        'div',
        { class: 'tl-angka' },
        el('div', {}, angkaProses, el('div', { class: 'tl-hero__redup' }, 'Sedang diproses')),
        el('div', { class: 'tl-angka__garis' }),
        el('div', {}, angkaSelesai, el('div', { class: 'tl-hero__redup' }, 'Selesai')),
      ),
    ),
  );

  const ajak = el(
    'a',
    { class: 'tl-ajak', href: '#/lapor' },
    el('span', { class: 'tl-ajak__mik' }, ikon('mikrofon', 24)),
    el('span', {}, el('span', { class: 'tl-teks-judul-2' }, 'Laporkan masalah'), el('br', {}), el('span', { class: 'tl-hero__redup' }, "Ceritakan, Tabe' yang catat")),
    el('span', { class: 'tl-ajak__panah' }, ikon('kanan', 20)),
  );

  const daftar = pantauDaftar(entri, () => {
    const semua = daftar.semua();
    angkaProses.textContent = String(semua.filter(sedangDiproses).length);
    angkaSelesai.textContent = String(semua.length - semua.filter(sedangDiproses).length);
    isi(wadahDaftar, ...terakhir.map((satu) => kartuUntuk(satu, daftar)));
  });

  if (terakhir.length === 0) {
    isi(wadahDaftar, keadaan('daftar', 'Belum ada aduan', "Aduan dari HP ini akan muncul di sini."));
  } else {
    isi(wadahDaftar, ...terakhir.map((satu) => kartuLacakMemuat(satu.kode_lacak)));
  }

  // Acuan w01 (Figma): kartu Tanya layanan ada di bawah daftar, di luar layar pertama.
  const kartuTanya = el(
    'a',
    { class: 'tl-kartu-tanya', href: '#/tanya' },
    el('span', { class: 'tl-kartu-tanya__ikon' }, ikon('cari', 20)),
    el('span', { class: 'tl-kartu-tanya__teks' }, el('span', { class: 'tl-teks-isi-besar-tebal' }, 'Tanya layanan'), el('span', { class: 'tl-kartu-tanya__sub' }, 'Cara mengurus layanan Pemkot')),
    ikon('kanan', 20),
  );

  const kartuSekitar = el(
    'a',
    { class: 'tl-kartu-tanya', href: '#/sekitar' },
    el('span', { class: 'tl-kartu-tanya__ikon' }, ikon('pin', 20)),
    el('span', { class: 'tl-kartu-tanya__teks' }, el('span', { class: 'tl-teks-isi-besar-tebal' }, 'Masalah di sekitar'), el('span', { class: 'tl-kartu-tanya__sub' }, 'Yang sudah dilaporkan warga dalam 1 km')),
    ikon('kanan', 20),
  );

  isi(akar, hero, el('main', { class: 'tl-isi' }, ajak, el('h2', { class: 'tl-teks-judul-3' }, 'Terakhir diperbarui'), wadahDaftar, kartuSekitar, kartuTanya));
  return () => daftar.henti();
}
