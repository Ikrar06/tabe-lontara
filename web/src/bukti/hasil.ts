import type { Bukti, HasilCek } from '@kontrak/tipe';
import { el } from '../alat/elemen';
import { ikon } from '../komponen/ikon';
import type { NamaIkon } from '../komponen/ikon';
import { keadaan, labelPerkiraan } from '../komponen/label';

/** Tampilan setelah bukti terkirim, dan keadaan tautan yang tidak bisa dipakai. */

function barisCek(gambar: NamaIkon, judul: string, cek: HasilCek | null): HTMLElement {
  const keterangan = cek ? cek.keterangan.slice(0, 200) : 'Belum diperiksa';
  const tanda = cek ? (cek.lulus ? el('span', { class: 'tl-catat__tanda' }, ikon('centangBulat', 20)) : el('span', { class: 'tl-catat__tanda tl-catat__tanda--kurang' }, ikon('peringatan', 20))) : null;
  return el('div', { class: 'tl-catat__baris' }, el('span', { class: 'tl-butir__ikon tl-butir__ikon--abu' }, ikon(gambar, 24)), el('div', {}, el('div', { class: 'tl-butir__judul' }, judul), el('div', { class: 'tl-butir__isi' }, keterangan)), tanda);
}

export function tampilanTerkirim(bukti: Bukti): HTMLElement {
  return el(
    'main',
    { class: 'tl-layar' },
    keadaan('centangBulat', 'Bukti sudah terkirim', 'Petugas di kantor akan memeriksa bukti ini. Tautan ini tidak bisa dipakai lagi.'),
    el(
      'section',
      { class: 'tl-kartu' },
      el('div', { class: 'tl-kartu__kepala' }, el('h2', { class: 'tl-teks-isi-sedang-tebal' }, 'Hasil pemeriksaan awal'), labelPerkiraan()),
      barisCek('pin', 'Lokasi', bukti.cek.lokasi),
      barisCek('jam', 'Waktu', bukti.cek.waktu),
      barisCek('gambar', 'Kemiripan tempat', bukti.cek.kemiripan),
      el('p', { class: 'tl-redup tl-teks-label-reguler' }, 'Pemeriksaan ini membantu petugas. Keputusan akhir tetap di tangan petugas.'),
    ),
  );
}

export function tampilanTautan(jenis: 'memuat' | 'tidak_ada' | 'sudah_dipakai' | 'ditutup' | 'gagal', pesan?: string): HTMLElement {
  const isiTengah =
    jenis === 'memuat'
      ? keadaan('jam', 'Membuka tautan bukti', 'Sebentar, mengambil data aduan.')
      : jenis === 'sudah_dipakai'
        ? keadaan('centangBulat', 'Tautan ini sudah dipakai', 'Bukti untuk aduan ini sudah dikirim. Satu tautan hanya untuk satu kali kirim.')
        : jenis === 'ditutup'
          ? keadaan('peringatan', 'Tautan ini sudah ditutup', 'Minta tautan baru ke petugas yang meneruskan aduan ini.')
          : jenis === 'tidak_ada'
            ? keadaan('cari', 'Tautan tidak ditemukan', 'Periksa lagi tautannya. Salin seluruh alamat dari catatan aduan, jangan terpotong.')
            : keadaan('tanpaSinyal', 'Belum bisa membuka tautan', pesan ?? 'Periksa internet Anda, lalu muat ulang halaman ini.');
  return el('main', { class: 'tl-layar tl-layar--tengah' }, isiTengah);
}
