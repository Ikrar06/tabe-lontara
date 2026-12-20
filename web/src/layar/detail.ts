import { LABEL_STATUS } from '@kontrak/tipe';
import type { CekBukti, Lacak } from '@kontrak/tipe';
import { fotoLacak } from '../api';
import { el, isi } from '../alat/elemen';
import { naskahBacaan } from '../alat/ucapan';
import { isoWita, lamaAntara, tanggalJam } from '../alat/waktu';
import { ikon } from '../komponen/ikon';
import { barisJejak } from '../komponen/jejak';
import { keadaan, labelPerkiraan } from '../komponen/label';
import { maskotLayar } from '../komponen/maskot';
import { buatTombolBacakan } from '../komponen/tombol-bacakan';
import { buatProgres } from '../komponen/progres-tahap';
import { alamatFotoAman, fotoMasihBerlaku, pantauLacak } from '../lacak';
import type { HasilLacak } from '../lacak';
import { adaDiAduanSaya, simpanAduanSaya } from '../simpan/aduan-saya';

/**
 * Detail aduan (acuan docs/layar/w13-detail-aduan.png). Hanya memuat isi dokumen lacak:
 * tanpa cerita, nama, nomor HP, atau koordinat. Saat Selesai, kabar dan foto sesudah muncul sendiri.
 * Foto warga tidak pernah tampil di sini (kode lacak bisa ditebak); foto sesudah adalah foto petugas
 * yang diminta lewat GET /api/lacak/{kode}/foto dan diminta lagi bila alamatnya habis.
 */

/** Kode yang maskot senangnya sudah tampil di halaman ini, supaya hanya sekali (B7). */
const sudahSenang = new Set<string>();

/** Acuan w13: bilangan besar diikuti satuan kecil, misalnya "2" lalu "hari 5 jam". Teks tanpa bilangan di depan tampil utuh. */
function angkaBesar(teks: string): HTMLElement {
  const cocok = /^(\d+)\s+(.+)$/.exec(teks);
  if (!cocok?.[1] || !cocok[2]) return el('div', { class: 'tl-teks-judul-2' }, teks);
  return el('div', { class: 'tl-angka__nilai' }, el('span', { class: 'tl-teks-angka-besar' }, cocok[1]), el('span', { class: 'tl-teks-judul-4' }, cocok[2]));
}

function kepala(judul: string, kanan?: HTMLElement): HTMLElement {
  return el('div', { class: 'tl-kepala' }, el('a', { class: 'tl-tombol-ikon tl-tombol-ikon--kaca', href: '#/aduan', 'aria-label': 'Kembali ke Aduan saya' }, ikon('kiri', 20)), el('div', { class: 'tl-kepala__judul' }, judul), el('div', { class: 'tl-kepala__kanan' }, kanan ?? null));
}

function naskahLacak(lacak: Lacak): string[] {
  const tahap = `Tahap aduan: ${LABEL_STATUS[lacak.status]}`;
  return naskahBacaan({ judul: lacak.judul, kategori: lacak.kategori, detail: [tahap, lacak.kabar_selesai?.pesan].filter(Boolean).join('. '), tempat: lacak.nama_jalan });
}

function gambarBukti(alamat: string | undefined, tanda: string, kelasTanda: string, keterangan: string): HTMLElement {
  const aman = alamatFotoAman(alamat);
  return el(
    'figure',
    { class: 'tl-bukti__butir' },
    el(
      'div',
      { class: 'tl-bukti__bingkai' },
      aman ? el('img', { src: aman, alt: keterangan, loading: 'lazy', referrerpolicy: 'no-referrer' }) : el('div', { class: 'tl-bukti__kosong' }, ikon('gambar', 24)),
      el('span', { class: `tl-bukti__tanda ${kelasTanda}`.trim() }, tanda),
    ),
    el('figcaption', {}, keterangan),
  );
}

function barisCek(judul: string, cek: { lulus: boolean; keterangan: string }): HTMLElement {
  return el('li', { class: 'tl-cek' }, ikon(cek.lulus ? 'centang' : 'peringatan', 16), el('span', {}, `${judul}: ${cek.keterangan}`));
}

function kartuCek(cek: CekBukti): HTMLElement {
  return el(
    'div',
    { class: 'tl-cek-bukti' },
    el('div', { class: 'tl-teks-isi-tebal' }, "Diperiksa Tabe'"),
    el('ul', { class: 'tl-cek-daftar' }, barisCek('Lokasi', cek.lokasi), barisCek('Waktu', cek.waktu), cek.kemiripan ? barisCek('Kemiripan', cek.kemiripan) : null),
    el('div', { class: 'tl-redup tl-teks-label-reguler' }, labelPerkiraan(), ' Disetujui petugas.'),
  );
}

function kartuBukti(lacak: Lacak, fotoSesudah: string | undefined, gagalMuat: () => void): HTMLElement | null {
  const kabar = lacak.kabar_selesai;
  if (!kabar) return null;
  const senang = !sudahSenang.has(lacak.kode_lacak);
  sudahSenang.add(lacak.kode_lacak);
  const gambar = kabar.ada_foto_sesudah ? gambarBukti(fotoSesudah, 'SESUDAH', 'tl-bukti__tanda--sesudah', `Foto petugas, ${tanggalJam(kabar.waktu)}`) : null;
  gambar?.querySelector('img')?.addEventListener('error', gagalMuat, { once: true });
  return el(
    'section',
    { class: 'tl-kartu' },
    el(
      'div',
      { class: 'tl-kartu__kepala' },
      el('div', { class: 'tl-kartu__kepala-kiri' }, maskotLayar(senang ? 'senang' : 'diam', 'tl-maskot--kecil').elemen, el('h2', { class: 'tl-teks-judul-4' }, 'Bukti penanganan')),
      el('span', { class: 'tl-chip tl-chip--selesai' }, ikon('centang', 16), 'Selesai'),
    ),
    el('p', { class: 'tl-teks-isi' }, kabar.pesan),
    gambar ? el('div', { class: 'tl-bukti tl-bukti--satu' }, gambar) : null,
    kabar.cek_bukti ? kartuCek(kabar.cek_bukti) : null,
  );
}

function hero(lacak: Lacak, bacakan?: HTMLElement): HTMLElement {
  const selesai = lacak.status === 'selesai';
  const diterima = lacak.waktu_status.diterima;
  const akhir = lacak.waktu_status.selesai ?? isoWita();
  return el(
    'header',
    { class: selesai ? 'tl-hero tl-hero--selesai' : 'tl-hero' },
    kepala('Detail aduan', bacakan),
    el('div', {}, selesai ? el('span', { class: 'tl-chip tl-chip--putih' }, ikon('centangBulat', 16), 'Selesai ditangani') : el('span', { class: 'tl-chip tl-chip--kaca' }, el('span', { class: 'tl-chip__titik' }), LABEL_STATUS[lacak.status])),
    el('h1', { class: 'tl-teks-judul-1' }, lacak.judul || lacak.kategori),
    el('div', { class: 'tl-pilihan' }, el('span', { class: 'tl-chip tl-chip--kaca' }, ikon('daftar', 16), lacak.kode_lacak), el('span', { class: 'tl-chip tl-chip--kaca' }, ikon('label', 16), lacak.kategori)),
    el(
      'div',
      { class: 'tl-kartu tl-kartu--kaca' },
      el(
        'div',
        { class: 'tl-angka tl-angka--kiri' },
        el('div', {}, angkaBesar(diterima ? lamaAntara(diterima, akhir) : 'Baru saja'), el('div', { class: 'tl-hero__redup' }, selesai ? 'Lama penanganan' : 'Sejak dikirim')),
        el('div', { class: 'tl-angka__garis' }),
        el('div', {}, angkaBesar(`${lacak.jumlah_pelapor} warga`), el('div', { class: 'tl-hero__redup' }, selesai ? 'Dikabari otomatis' : 'Melaporkan hal ini')),
      ),
    ),
  );
}

function badan(lacak: Lacak, simpan: () => void, fotoSesudah: string | undefined, gagalMuat: () => void): HTMLElement {
  const jejak =
    lacak.ringkasan_jejak.length > 0
      ? el(
          'section',
          { class: 'tl-kartu' },
          el('div', { class: 'tl-kartu__kepala-kiri' }, maskotLayar('diam', 'tl-maskot--kecil').elemen, el('h2', { class: 'tl-teks-judul-4' }, "Yang dikerjakan Tabe'")),
          el('ol', { class: 'tl-jejak' }, ...lacak.ringkasan_jejak.map((baris) => barisJejak(baris, ''))),
          el('div', { class: 'tl-redup tl-teks-label-reguler' }, labelPerkiraan(), ' Dicek ulang petugas.'),
        )
      : null;
  const tahap = el('section', { class: 'tl-kartu' }, el('h2', { class: 'tl-teks-judul-4' }, 'Tahap aduan'), buatProgres(lacak.status, lacak.waktu_status, true));
  const tombolSimpan = adaDiAduanSaya(lacak.kode_lacak) ? null : el('button', { type: 'button', class: 'tl-tombol tl-tombol--kedua tl-tombol--penuh', onclick: simpan }, 'Simpan ke Aduan saya di HP ini');
  return el('main', { class: 'tl-isi' }, kartuBukti(lacak, fotoSesudah, gagalMuat), tahap, jejak, tombolSimpan);
}

function tampilTanpaData(akar: HTMLElement, hasil: Exclude<HasilLacak, { jenis: 'ada' }> | undefined, kode: string): void {
  const isiTengah = !hasil
    ? keadaan('jam', 'Memuat aduan', `Mengambil kabar terbaru untuk ${kode}.`)
    : hasil.jenis === 'tidak_ada'
      ? keadaan('cari', 'Nomor aduan tidak ditemukan', `Periksa lagi nomor ${kode}. Bentuknya TL- diikuti angka.`, el('a', { class: 'tl-tombol', href: '#/aduan' }, 'Kembali ke Aduan saya'))
      : keadaan('tanpaSinyal', 'Belum bisa memuat', 'Periksa internet. Halaman ini memuat ulang sendiri.', el('a', { class: 'tl-tombol', href: '#/aduan' }, 'Kembali ke Aduan saya'));
  isi(akar, el('main', { class: 'tl-layar tl-layar--tengah' }, isiTengah));
}

export function tampil(akar: HTMLElement, kode: string): () => void {
  let terakhir: Lacak | undefined;
  let aktif = true;
  let foto: { alamat: string; berlaku: string } | undefined;
  let meminta = false;

  /** Alamat foto sesudah diminta hanya bila ada dan belum punya alamat yang masih berlaku. */
  const pastikanFoto = (): void => {
    if (!terakhir?.kabar_selesai?.ada_foto_sesudah || meminta || (foto && fotoMasihBerlaku(foto.berlaku))) return;
    meminta = true;
    fotoLacak(kode)
      .then((hasil) => {
        foto = hasil.foto_sesudah && hasil.berlaku_sampai ? { alamat: hasil.foto_sesudah, berlaku: hasil.berlaku_sampai } : undefined;
        if (aktif && foto) gambar();
      })
      .catch(() => undefined)
      .finally(() => {
        meminta = false;
      });
  };
  const fotoGagalMuat = (): void => {
    foto = undefined;
    pastikanFoto();
  };
  const bacaan = buatTombolBacakan(() => (terakhir ? naskahLacak(terakhir) : []), 'ikon');
  const gambar = (): void => {
    if (!terakhir) return;
    const lacak = terakhir;
    const simpan = (): void => {
      simpanAduanSaya({ kode_lacak: lacak.kode_lacak, waktu: lacak.waktu_status.diterima ?? isoWita() });
      gambar();
    };
    isi(akar, hero(lacak, bacaan?.tombol), badan(lacak, simpan, foto?.alamat, fotoGagalMuat));
    pastikanFoto();
  };
  tampilTanpaData(akar, undefined, kode);
  const hentiPantau = pantauLacak(kode, (hasil) => {
    if (hasil.jenis === 'ada') {
      terakhir = hasil.lacak;
      gambar();
    } else if (!terakhir) {
      tampilTanpaData(akar, hasil, kode);
    }
  });
  return () => {
    aktif = false;
    bacaan?.henti();
    hentiPantau();
  };
}
