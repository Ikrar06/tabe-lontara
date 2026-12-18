import { el, isi } from '../alat/elemen';
import { DAFTAR_KATEGORI } from '../keadaan/kategori';
import { ikon } from './ikon';

/**
 * Lembar pilih kategori Lontara+ dengan kotak cari. Dibuat sendiri, bukan <select> bawaan,
 * supaya rapi di HP dan bisa dicari. Esc atau ketuk di luar lembar untuk menutup;
 * fokus kembali ke tombol yang membukanya.
 */

const KELUAR_MS = 160;

interface PropPilihKategori {
  sekarang: string | undefined;
  padaPilih(kategori: string): void;
}

export function bukaPilihKategori({ sekarang, padaPilih }: PropPilihKategori): void {
  const asal = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const daftar = el('div', { class: 'tl-lembar__daftar', role: 'list' });
  const cari = el('input', { type: 'text', class: 'tl-lembar__cari', placeholder: 'Cari kategori', 'aria-label': 'Cari kategori', autocomplete: 'off', maxlength: '40' });
  const lembar = el(
    'section',
    { class: 'tl-lembar', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Pilih kategori' },
    el('div', { class: 'tl-lembar__kepala' }, el('h2', { class: 'tl-teks-judul-3' }, 'Pilih kategori'), el('button', { type: 'button', class: 'tl-tombol-ikon', 'aria-label': 'Tutup', onclick: () => tutup() }, ikon('tutup', 20))),
    el('label', { class: 'tl-lembar__kotak-cari' }, ikon('cari', 20), cari),
    daftar,
  );
  const tirai = el('div', { class: 'tl-tirai' }, lembar);

  const gambar = (): void => {
    const kata = cari.value.trim().toLowerCase();
    const cocok = DAFTAR_KATEGORI.filter((nama) => nama.toLowerCase().includes(kata));
    if (cocok.length === 0) {
      isi(daftar, el('p', { class: 'tl-lembar__kosong', role: 'status' }, `Tidak ada kategori dengan kata "${cari.value.trim()}".`));
      return;
    }
    isi(
      daftar,
      ...cocok.map((nama) =>
        el(
          'button',
          { type: 'button', role: 'listitem', class: 'tl-lembar__butir', 'aria-current': nama === sekarang ? 'true' : 'false', onclick: () => pilih(nama) },
          el('span', {}, nama),
          nama === sekarang ? ikon('centang', 20) : null,
        ),
      ),
    );
  };

  const tekanTombol = (kejadian: KeyboardEvent): void => {
    if (kejadian.key === 'Escape') {
      kejadian.preventDefault();
      tutup();
    }
  };

  let tertutup = false;
  function tutup(): void {
    if (tertutup) return;
    tertutup = true;
    document.removeEventListener('keydown', tekanTombol);
    tirai.classList.add('tl-tirai--keluar');
    window.setTimeout(() => tirai.remove(), KELUAR_MS);
    asal?.focus();
  }

  function pilih(nama: string): void {
    tutup();
    padaPilih(nama);
  }

  tirai.addEventListener('click', (kejadian) => {
    if (kejadian.target === tirai) tutup();
  });
  cari.addEventListener('input', gambar);
  document.addEventListener('keydown', tekanTombol);
  gambar();
  document.body.append(tirai);
  cari.focus();
  daftar.querySelector<HTMLElement>('[aria-current="true"]')?.scrollIntoView({ block: 'center' });
}
