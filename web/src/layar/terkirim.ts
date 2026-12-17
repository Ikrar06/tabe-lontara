import type { Lacak } from '@kontrak/tipe';
import { el, isi, salin } from '../alat/elemen';
import { jamMenit, lamaAntara, isoWita } from '../alat/waktu';
import { ikon } from '../komponen/ikon';
import { barisJejak, barisNanti } from '../komponen/jejak';
import { labelPerkiraan } from '../komponen/label';
import { maskotLayar } from '../komponen/maskot';
import { pantauLacak } from '../lacak';
import { adaDiAduanSaya } from '../simpan/aduan-saya';

/** Terkirim (acuan docs/layar/w07-terkirim.png). Jejak muncul baris demi baris saat agen bekerja. */

/** "TL-0418" tampil sebagai "TL-" putih dan "0418" peach seperti acuan w07. */
function bagiKode(kode: string): Array<string | HTMLElement> {
  const pisah = kode.indexOf('-');
  if (pisah < 0) return [kode];
  return [kode.slice(0, pisah + 1), el('span', { class: 'tl-kode__nomor' }, kode.slice(pisah + 1))];
}

export function tampil(akar: HTMLElement, kode: string): () => void {
  const tibaIso = isoWita();
  const chipWaktu = el('span', { class: 'tl-chip tl-chip--kaca' }, ikon('centangBulat', 16), `Terkirim ${jamMenit(tibaIso)}`);
  const lama = el('span', { class: 'tl-chip tl-chip--abu' });
  lama.hidden = true;
  const daftar = el('ol', { class: 'tl-jejak', 'aria-live': 'polite' }, barisNanti("Tabe' sedang mengolah aduan Anda"));
  const tombolSalin = el('button', { type: 'button', class: 'tl-tombol tl-tombol--sedang tl-tombol--di-oranye' }, ikon('salin', 20), 'Salin');
  let jumlahTampil = 0;
  const waktuBaris: string[] = [];

  tombolSalin.addEventListener('click', () => {
    void salin(kode).then((berhasil) => {
      tombolSalin.lastChild?.remove();
      tombolSalin.append(berhasil ? 'Tersalin' : 'Gagal menyalin');
    });
  });

  const perbarui = (lacak: Lacak): void => {
    const diterima = lacak.waktu_status.diterima ?? tibaIso;
    chipWaktu.lastChild?.remove();
    chipWaktu.append(`Terkirim ${jamMenit(diterima)}`);
    const baris = lacak.ringkasan_jejak;
    if (baris.length === jumlahTampil && jumlahTampil > 0) return;
    while (waktuBaris.length < baris.length) waktuBaris.push(jamMenit(isoWita()));
    jumlahTampil = baris.length;
    isi(daftar, ...baris.map((teks, i) => barisJejak(teks, waktuBaris[i] ?? '')), barisNanti(baris.length > 0 ? 'Menunggu pemeriksaan petugas' : "Tabe' sedang mengolah aduan Anda"));
    if (baris.length > 0) {
      lama.hidden = false;
      lama.textContent = lamaAntara(diterima, isoWita());
    }
  };

  const henti = pantauLacak(kode, (hasil) => {
    if (hasil.jenis === 'ada') perbarui(hasil.lacak);
  });

  const hero = el(
    'header',
    { class: 'tl-hero' },
    el('div', {}, chipWaktu),
    el('div', { class: 'tl-hero__baris' }, el('h1', { class: 'tl-teks-judul-1 tl-hero__sapa' }, 'Aduan Anda sudah kami terima'), maskotLayar('senang', 'tl-maskot--sedang').elemen),
    el(
      'div',
      { class: 'tl-kartu tl-kartu--kaca' },
      el('div', { class: 'tl-hero__redup tl-teks-label' }, 'Nomor aduan'),
      el('div', { class: 'tl-kode' }, el('span', { class: 'tl-teks-angka-besar tl-kode__angka' }, ...bagiKode(kode)), tombolSalin),
    ),
  );

  const jejak = el(
    'section',
    { class: 'tl-kartu' },
    el('div', { class: 'tl-kartu__kepala' }, el('div', { class: 'tl-kartu__kepala-kiri' }, maskotLayar('diam', 'tl-maskot--kecil').elemen, el('h2', { class: 'tl-teks-isi-sedang-tebal' }, "Yang sudah dikerjakan Tabe'")), lama),
    daftar,
    el('div', { class: 'tl-redup tl-teks-label-reguler' }, labelPerkiraan(), ' Kategori dan urgensi ditaksir otomatis, lalu diperiksa petugas.'),
  );

  isi(
    akar,
    el(
      'main',
      { class: 'tl-layar tl-layar--darurat' },
      hero,
      el('div', { class: 'tl-isi' }, jejak, adaDiAduanSaya(kode) ? el('p', { class: 'tl-redup tl-teks-label-reguler' }, 'Simpan nomor ini. Nomor aduan juga tersimpan di menu Aduan pada HP ini.') : el('p', { class: 'tl-catatan' }, 'Catat nomor ini sekarang. Nomor aduan tidak bisa disimpan di HP ini.')),
      el('div', { class: 'tl-kaki tl-isi' }, el('a', { class: 'tl-tombol', href: `#/aduan/${kode}` }, 'Lihat status aduan'), el('a', { class: 'tl-tombol-ikon tl-kaki__ikon', href: '#/', 'aria-label': 'Ke Beranda' }, ikon('rumah', 20))),
    ),
  );
  return henti;
}
