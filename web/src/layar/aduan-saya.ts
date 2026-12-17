import type { AduanSaya, Lacak } from '@kontrak/tipe';
import { el, isi } from '../alat/elemen';
import { ikon } from '../komponen/ikon';
import { kartuLacak, kartuLacakMemuat, kartuLacakTidakAda } from '../komponen/kartu-lacak';
import { keadaan } from '../komponen/label';
import { pindah } from '../router';
import { daftarAduanSaya, rapikanKode } from '../simpan/aduan-saya';
import { pantauDaftar, sedangDiproses } from './pantau-daftar';

/** Aduan saya (acuan docs/layar/w08-aduan-saya.png). Daftar hanya berisi kode yang tersimpan di HP ini. */

type Saringan = 'semua' | 'diproses' | 'selesai';

const NAMA_SARINGAN: Record<Saringan, string> = { semua: 'Semua', diproses: 'Diproses', selesai: 'Selesai' };

const lolos = (lacak: Lacak | undefined, saringan: Saringan): boolean => {
  if (saringan === 'semua') return true;
  if (!lacak) return false;
  return saringan === 'diproses' ? sedangDiproses(lacak) : !sedangDiproses(lacak);
};

export function tampil(akar: HTMLElement): () => void {
  const entri = daftarAduanSaya();
  let saringan: Saringan = 'semua';
  const wadahSaring = el('div', { class: 'tl-saring', role: 'group', 'aria-label': 'Saring aduan' });
  const wadahDaftar = el('div', { class: 'tl-daftar' });
  const pesanCari = el('div', { class: 'tl-cari__pesan', role: 'status' });
  const isianCari = el('input', { type: 'text', inputmode: 'text', autocomplete: 'off', autocapitalize: 'characters', maxlength: '12', placeholder: 'Cari nomor aduan dari HP lain', 'aria-label': 'Nomor aduan, contoh TL-0418' });

  const lacakDari = (satu: AduanSaya): Lacak | undefined => {
    const hasil = daftar.hasil(satu.kode_lacak);
    return hasil?.jenis === 'ada' ? hasil.lacak : undefined;
  };

  const kartu = (satu: AduanSaya): HTMLElement => {
    const hasil = daftar.hasil(satu.kode_lacak);
    if (!hasil) return kartuLacakMemuat(satu.kode_lacak);
    if (hasil.jenis === 'ada') return kartuLacak(hasil.lacak, satu);
    return kartuLacakTidakAda(satu.kode_lacak, hasil.jenis === 'tidak_ada' ? 'Aduan ini belum bisa ditampilkan.' : 'Belum bisa memuat. Periksa internet Anda.');
  };

  const gambar = (): void => {
    const semua = daftar.semua();
    const jumlah: Record<Saringan, number> = { semua: entri.length, diproses: semua.filter(sedangDiproses).length, selesai: semua.filter((l) => !sedangDiproses(l)).length };
    isi(
      wadahSaring,
      ...(Object.keys(NAMA_SARINGAN) as Saringan[]).map((nama) =>
        el(
          'button',
          {
            type: 'button',
            class: 'tl-saring__butir',
            'aria-pressed': String(nama === saringan),
            onclick: () => {
              saringan = nama;
              gambar();
            },
          },
          el('span', { class: 'tl-saring__angka' }, jumlah[nama]),
          NAMA_SARINGAN[nama],
        ),
      ),
    );
    const tampilkan = entri.filter((satu) => lolos(lacakDari(satu), saringan));
    if (entri.length === 0) {
      isi(wadahDaftar, keadaan('daftar', 'Belum ada aduan', 'Aduan yang Anda kirim dari HP ini muncul di sini.', el('a', { class: 'tl-tombol', href: '#/lapor' }, 'Laporkan masalah')));
    } else if (tampilkan.length === 0) {
      isi(wadahDaftar, keadaan('cari', 'Tidak ada di sini', `Belum ada aduan dengan tahap ${NAMA_SARINGAN[saringan].toLowerCase()}.`));
    } else {
      isi(wadahDaftar, el('div', { class: 'tl-bagian' }, 'Terbaru'), ...tampilkan.map(kartu));
    }
  };

  const cari = (kejadian: Event): void => {
    kejadian.preventDefault();
    const kode = rapikanKode(isianCari.value);
    if (!kode) {
      pesanCari.textContent = 'Nomor aduan berbentuk TL- diikuti angka, contoh TL-0418.';
      return;
    }
    pindah(`/aduan/${kode}`);
  };

  const daftar = pantauDaftar(entri, gambar);
  const hero = el(
    'header',
    { class: 'tl-hero' },
    el('h1', { class: 'tl-teks-judul-1' }, 'Aduan saya'),
    wadahSaring,
    el('form', { class: 'tl-cari', role: 'search', onsubmit: cari }, ikon('cari', 20), isianCari, el('button', { type: 'submit', class: 'tl-tombol-ikon', 'aria-label': 'Cari nomor aduan' }, ikon('kanan', 20))),
    pesanCari,
  );
  gambar();
  isi(akar, hero, el('main', { class: 'tl-isi' }, wadahDaftar));
  return () => daftar.henti();
}
