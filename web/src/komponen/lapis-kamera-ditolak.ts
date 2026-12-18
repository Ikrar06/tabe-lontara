import { el } from '../alat/elemen';
import { ikon } from './ikon';
import type { NamaIkon } from './ikon';

/**
 * W21 (acuan docs/layar/warga-keadaan-sulit.png): kamera ditolak saat sesi suara berjalan.
 * Lapisan ini hanya menggantikan jendela kamera; percakapan di belakangnya tidak diputus.
 * Isi di belakang dibuat inert supaya fokus papan ketik tetap di dalam lapisan.
 */

export interface AksiKameraDitolak {
  galeri(): void;
  cobaLagi(): void;
  /** Elemen yang menerima fokus lagi setelah lapisan ditutup. */
  fokusKembali: HTMLElement;
}

const ID_JUDUL = 'tl-judul-kamera-ditolak';

function pilihan(gambar: NamaIkon, judul: string, penjelasan: string, jalankan: () => void): HTMLButtonElement {
  return el(
    'button',
    { type: 'button', class: 'tl-kartu tl-butir', onclick: jalankan },
    el('span', { class: 'tl-butir__ikon tl-butir__ikon--abu' }, ikon(gambar, 24)),
    el('span', {}, el('span', { class: 'tl-butir__judul' }, judul), el('br', {}), el('span', { class: 'tl-butir__isi' }, penjelasan)),
    ikon('kanan', 20),
  );
}

/** Membuka lapisan di dalam `induk` dan mengembalikan fungsi penutupnya. */
export function bukaKameraDitolak(induk: HTMLElement, aksi: AksiKameraDitolak): () => void {
  const dibekukan = [...induk.children].filter((anak): anak is HTMLElement => anak instanceof HTMLElement && !anak.inert);
  let terbuka = true;

  const tutup = (): void => {
    if (!terbuka) return;
    terbuka = false;
    lapis.remove();
    dibekukan.forEach((anak) => {
      anak.inert = false;
    });
    aksi.fokusKembali.focus();
  };
  const lalu = (jalankan: () => void) => (): void => {
    tutup();
    jalankan();
  };

  const galeri = pilihan('gambar', 'Pilih foto dari galeri', 'Pakai foto yang sudah ada di HP', lalu(aksi.galeri));
  const lapis = el(
    'div',
    { class: 'tl-izin tl-lapis', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': ID_JUDUL },
    el(
      'div',
      { class: 'tl-izin__atas' },
      el('span', { class: 'tl-lingkar-kaca' }, ikon('kameraMati', 28)),
      el('h2', { class: 'tl-teks-judul-2', id: ID_JUDUL }, 'Kamera belum diizinkan'),
      el('p', { class: 'tl-hero__redup' }, 'Aduan tetap bisa dikirim. Foto membantu petugas memeriksa lebih cepat.'),
    ),
    el(
      'div',
      { class: 'tl-izin__lembar' },
      el('h3', { class: 'tl-bagian' }, 'Pilihan Anda'),
      galeri,
      pilihan('gembok', 'Izinkan kamera', 'Ketuk ikon gembok di samping alamat situs, lalu pilih Kamera', lalu(aksi.cobaLagi)),
      el('div', { class: 'tl-kaki tl-kaki--susun' }, el('button', { type: 'button', class: 'tl-tombol tl-tombol--kedua tl-tombol--penuh', onclick: tutup }, 'Lanjut tanpa foto')),
    ),
  );
  lapis.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') tutup();
  });

  dibekukan.forEach((anak) => {
    anak.inert = true;
  });
  induk.append(lapis);
  galeri.focus();
  return tutup;
}
