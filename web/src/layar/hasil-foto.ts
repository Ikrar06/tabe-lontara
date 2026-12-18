import type { KartuAduan, KasusSekitar, NilaiFoto, Tingkat } from '@kontrak/tipe';
import maskot from '../maskot/maskot.svg';
import { kasusSekitar, nilaiFoto } from '../api';
import { el, isi } from '../alat/elemen';
import { kompresBerkas } from '../alat/foto';
import { ringkasTempat } from '../alat/lokasi';
import { ikon } from '../komponen/ikon';
import { labelPerkiraan, tombolIkon } from '../komponen/label';
import { bukaPilihKategori } from '../komponen/pilih-kategori';
import { ambilKartu, hapusFoto, kanalSekarang, pantauKartu, perluLayarDarurat, tambahFoto, terapkanIsian } from '../keadaan/kartu';
import { gantiAlamat } from '../router';

/**
 * Hasil foto (acuan docs/layar/w05-hasil-foto.png, butir B2): apa yang Tabe' baca dari foto,
 * sebelum warga memeriksa aduannya. Taksiran foto hanya pelengkap: bila gagal, warga tetap lanjut.
 */

const TINGKAT: readonly Tingkat[] = ['rendah', 'sedang', 'tinggi'];
const NAMA_TINGKAT: Record<Tingkat, string> = { rendah: 'Ringan', sedang: 'Sedang', tinggi: 'Berat' };
const SUMBER_LOKASI: Record<string, string> = { gps: 'Lokasi dari GPS HP', disebut_warga: 'Lokasi dari cerita Anda', foto: 'Lokasi dari foto' };

type Taksiran = { keadaan: 'memuat' } | { keadaan: 'ada'; nilai: NilaiFoto } | { keadaan: 'gagal' };

function batangKerusakan(tingkat: Tingkat): HTMLElement {
  const urutan = TINGKAT.indexOf(tingkat);
  return el(
    'div',
    { class: 'tl-kerusakan' },
    el('div', { class: 'tl-kerusakan__kepala' }, el('span', { class: 'tl-redup' }, 'Tingkat kerusakan'), el('span', { class: 'tl-kerusakan__nilai' }, NAMA_TINGKAT[tingkat])),
    el('div', { class: 'tl-kerusakan__batang', 'aria-hidden': 'true' }, ...TINGKAT.map((_, i) => el('span', { class: i <= urutan ? 'tl-kerusakan__ruas tl-kerusakan__ruas--isi' : 'tl-kerusakan__ruas' }))),
    el('div', { class: 'tl-kerusakan__skala', 'aria-hidden': 'true' }, ...TINGKAT.map((t) => el('span', { class: t === tingkat ? 'tl-kerusakan__aktif' : '' }, NAMA_TINGKAT[t]))),
  );
}

function kartuBaca(kartu: KartuAduan, taksiran: Taksiran, ubahKategori: () => void): HTMLElement {
  const kategori = kartu.kategori ?? (taksiran.keadaan === 'ada' ? taksiran.nilai.kategori : undefined);
  const dariFoto = taksiran.keadaan === 'ada' && kategori === taksiran.nilai.kategori;
  const isiTaksiran =
    taksiran.keadaan === 'memuat'
      ? [el('div', { class: 'tl-kerangka tl-kerangka--baris', role: 'status', 'aria-label': "Tabe' sedang membaca foto" }), el('div', { class: 'tl-kerangka tl-kerangka--baris tl-kerangka--pendek' })]
      : taksiran.keadaan === 'gagal'
        ? [el('p', { class: 'tl-redup' }, "Foto belum terbaca. Aduan tetap bisa dikirim.")]
        : [batangKerusakan(taksiran.nilai.tingkat_kerusakan), el('p', { class: 'tl-redup' }, taksiran.nilai.alasan)];
  return el(
    'section',
    { class: 'tl-kartu tl-hasil-foto__baca', 'aria-label': "Yang Tabe' baca dari foto" },
    el('div', { class: 'tl-kartu__kepala' }, el('div', { class: 'tl-kartu__kepala-kiri' }, el('img', { class: 'tl-maskot--kecil', src: maskot, alt: '' }), el('span', { class: 'tl-teks-isi-tebal' }, "Tabe' membaca foto ini")), taksiran.keadaan === 'gagal' ? null : labelPerkiraan()),
    el(
      'div',
      { class: 'tl-hasil-foto__baris' },
      el('div', {}, el('div', { class: 'tl-redup' }, dariFoto || !kategori ? 'Kategori' : 'Kategori, dipilih Anda'), el('div', { class: 'tl-teks-judul-3' }, kategori ?? 'Belum diketahui')),
      el('button', { type: 'button', class: 'tl-tombol tl-tombol--sedang tl-tombol--kedua', onclick: ubahKategori }, ikon('pensil', 16), 'Ubah'),
    ),
    el('div', { class: 'tl-hasil-foto__garis' }),
    ...isiTaksiran,
  );
}

function kartuLokasi(kartu: KartuAduan): HTMLElement | null {
  if (!kartu.lokasi) return null;
  return el(
    'section',
    { class: 'tl-kartu tl-butir tl-hasil-foto__lokasi', 'aria-label': 'Lokasi aduan' },
    el('span', { class: 'tl-butir__ikon tl-butir__ikon--hijau' }, ikon('pin', 24)),
    el('span', {}, el('span', { class: 'tl-hasil-foto__sumber' }, ikon('centang', 16), SUMBER_LOKASI[kartu.lokasi.sumber] ?? 'Lokasi tercatat'), el('span', { class: 'tl-butir__judul' }, ringkasTempat(kartu.lokasi) || 'Titik di peta')),
  );
}

function kartuSerupa(kasus: KasusSekitar): HTMLElement {
  return el(
    'section',
    { class: 'tl-kartu tl-hasil-foto__serupa', 'aria-label': 'Sudah dilaporkan warga lain' },
    el('div', { class: 'tl-hasil-foto__jumlah' }, el('span', { class: 'tl-teks-angka-besar' }, kasus.jumlah_pelapor), el('span', {}, 'warga')),
    el('div', {}, el('div', { class: 'tl-teks-isi-tebal' }, 'Sudah dilaporkan warga lain'), el('p', { class: 'tl-hero__redup' }, `${Math.round(kasus.jarak_m)} m dari Anda. Bisa digabung di langkah berikutnya.`)),
  );
}

export function tampil(akar: HTMLElement): () => void {
  let aktif = true;
  let taksiran: Taksiran = { keadaan: 'memuat' };
  let serupa: KasusSekitar | undefined;
  let kategoriDicek: string | undefined;
  const pilihFoto = el('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true, 'aria-hidden': 'true', tabindex: '-1' });
  const kembali = kanalSekarang() === 'ketik' ? '#/ketik' : '#/lapor';

  const nilai = (foto: string): void => {
    taksiran = { keadaan: 'memuat' };
    gambar();
    nilaiFoto(foto)
      .then((hasil) => {
        if (!aktif || ambilKartu().foto[0] !== foto) return;
        // Kategori dari foto hanya dipakai bila warga belum punya kategori.
        terapkanIsian(ambilKartu().kategori ? { nilai_foto: hasil } : { nilai_foto: hasil, kategori: hasil.kategori });
        taksiran = { keadaan: 'ada', nilai: hasil };
        gambar();
      })
      .catch(() => {
        if (!aktif || ambilKartu().foto[0] !== foto) return;
        taksiran = { keadaan: 'gagal' };
        gambar();
      });
  };

  const cekSerupa = (kartu: KartuAduan): void => {
    if (!kartu.lokasi || !kartu.kategori || kartu.kategori === kategoriDicek) return;
    kategoriDicek = kartu.kategori;
    const dicek = kartu.kategori;
    serupa = undefined;
    kasusSekitar({ lintang: kartu.lokasi.lintang, bujur: kartu.lokasi.bujur }, kartu.kategori)
      .then((daftar) => {
        if (!aktif || kategoriDicek !== dicek) return;
        serupa = daftar[0];
        gambar();
      })
      .catch(() => undefined);
  };

  const ubahKategori = (): void => {
    bukaPilihKategori({
      sekarang: ambilKartu().kategori,
      padaPilih: (kategori) => {
        terapkanIsian({ kategori });
        if (perluLayarDarurat(ambilKartu())) {
          gantiAlamat('/darurat');
          return;
        }
        // Layar digambar ulang setelah kategori berubah; kembalikan fokus ke tombol Ubah yang baru.
        akar.querySelector<HTMLElement>('.tl-hasil-foto__baris .tl-tombol')?.focus();
      },
    });
  };

  pilihFoto.addEventListener('change', () => {
    const berkas = pilihFoto.files?.[0];
    pilihFoto.value = '';
    if (!berkas) return;
    void kompresBerkas(berkas).then((dataUrl) => {
      if (!aktif || !dataUrl) return;
      hapusFoto(0);
      if (tambahFoto(dataUrl)) nilai(dataUrl);
    });
  });

  function gambar(): void {
    const kartu = ambilKartu();
    const foto = kartu.foto[0];
    isi(
      akar,
      el(
        'main',
        { class: 'tl-layar tl-hasil-foto' },
        el(
          'div',
          { class: 'tl-kepala' },
          el('a', { class: 'tl-tombol-ikon', href: kembali, 'aria-label': 'Kembali' }, ikon('kiri', 20)),
          el('div', { class: 'tl-kepala__judul' }, 'Hasil foto'),
          el('div', { class: 'tl-kepala__kanan' }, tombolIkon('ulang', 'Ganti foto', '', () => pilihFoto.click())),
        ),
        foto ? el('img', { class: 'tl-hasil-foto__gambar', src: foto, alt: 'Foto aduan Anda' }) : null,
        kartuBaca(kartu, taksiran, ubahKategori),
        kartuLokasi(kartu),
        serupa ? kartuSerupa(serupa) : null,
        el('div', { class: 'tl-kaki tl-hasil-foto__kaki' }, el('a', { class: 'tl-tombol tl-tombol--penuh', href: '#/periksa' }, 'Lanjut periksa', ikon('kanan', 20))),
        pilihFoto,
      ),
    );
  }

  const awal = ambilKartu();
  const fotoAwal = awal.foto[0];
  if (!fotoAwal) {
    // Tanpa foto, layar ini tidak punya isi: langsung ke Periksa.
    gantiAlamat('/periksa');
    return () => undefined;
  }
  if (awal.nilai_foto) {
    taksiran = { keadaan: 'ada', nilai: awal.nilai_foto };
    gambar();
  } else {
    nilai(fotoAwal);
  }
  cekSerupa(awal);
  const lepas = pantauKartu((terkini) => {
    cekSerupa(terkini);
    gambar();
  });

  return () => {
    aktif = false;
    lepas();
  };
}
