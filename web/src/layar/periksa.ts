import { BATAS } from '@kontrak/tipe';
import type { KartuAduan, KasusSekitar } from '@kontrak/tipe';
import { kasusSekitar, kirimAduan, pesanGalat } from '../api';
import { el, isi } from '../alat/elemen';
import { ringkasTempat } from '../alat/lokasi';
import { BISA_MEMBACA, buatPembaca } from '../alat/pembaca';
import { naskahBacaan } from '../alat/ucapan';
import { isoWita, tanggalLengkap } from '../alat/waktu';
import { ikon } from '../komponen/ikon';
import { keadaan, labelPerkiraan, pitaGalat } from '../komponen/label';
import { ambilKartu, kanalSekarang, keAduanBaru, kelengkapan, kosongkanKartu, perluLayarDarurat, sedangMengirim, setelMengirim, terapkanIsian } from '../keadaan/kartu';
import type { NamaIsian } from '../keadaan/kartu';
import { gantiAlamat } from '../router';
import { simpanAduanSaya } from '../simpan/aduan-saya';

/** Periksa aduan (acuan docs/layar/w06-periksa.png). Tidak ada yang terkirim sebelum warga menekan "Ya, kirim aduan". */

type IsianTeks = 'detail' | 'detail_alamat';

const NAMA_KURANG: Record<NamaIsian, string> = { lokasi: 'lokasi', cerita: 'cerita masalahnya', kategori: 'jenis masalah', judul: 'ringkasan singkat', foto: 'foto' };
const NAMA_TINGKAT = { rendah: 'Kerusakan ringan', sedang: 'Kerusakan sedang', tinggi: 'Kerusakan berat' } as const;

function bagianTeks(judul: string, isian: IsianTeks, batas: number, awalan: string, gambarUlang: () => void, mulaiUbah: () => void): HTMLElement {
  const nilai = ambilKartu()[isian] ?? '';
  const hitung = el('span', { class: 'tl-periksa__hitung' }, `${nilai.length} / ${batas}`);
  const wadah = el('div', {});
  const tampilBaca = (): void => {
    isi(wadah, el('p', { class: 'tl-periksa__teks' }, [awalan, nilai].filter(Boolean).join(', ') || 'Belum diisi'));
  };
  const tampilUbah = (): void => {
    mulaiUbah();
    const kotak = el('textarea', { class: 'tl-periksa__isian', rows: isian === 'detail' ? '5' : '2', maxlength: String(batas), 'aria-label': judul });
    kotak.value = nilai;
    kotak.addEventListener('input', () => {
      hitung.textContent = `${kotak.value.length} / ${batas}`;
    });
    const simpan = (): void => {
      if (kotak.value.trim()) terapkanIsian({ [isian]: kotak.value });
      gambarUlang();
    };
    isi(wadah, kotak, el('div', { class: 'tl-pilihan' }, el('button', { type: 'button', class: 'tl-tombol tl-tombol--sedang', onclick: simpan }, 'Simpan'), el('button', { type: 'button', class: 'tl-tombol tl-tombol--sedang tl-tombol--kedua', onclick: gambarUlang }, 'Batal')));
    kotak.focus();
  };
  tampilBaca();
  return el(
    'div',
    { class: 'tl-periksa__bagian' },
    el('div', { class: 'tl-periksa__baris' }, el('span', { class: 'tl-bagian' }, judul), el('button', { type: 'button', class: 'tl-periksa__ubah', 'aria-label': `Ubah ${judul.toLowerCase()}`, onclick: tampilUbah }, 'Ubah')),
    wadah,
    hitung,
  );
}

function kartuRingkas(kartu: KartuAduan, gambarUlang: () => void, mulaiUbah: () => void): HTMLElement {
  const foto = kartu.foto[0];
  const tempat = kartu.lokasi ? ringkasTempat(kartu.lokasi) : '';
  return el(
    'section',
    { class: 'tl-kartu tl-periksa' },
    foto ? el('img', { class: 'tl-periksa__foto', src: foto, alt: 'Foto aduan' }) : null,
    el(
      'div',
      { class: 'tl-periksa__bagian' },
      el(
        'div',
        { class: 'tl-pilihan' },
        el('span', { class: 'tl-chip' }, kartu.kategori ?? '', labelPerkiraan()),
        kartu.nilai_foto ? el('span', { class: 'tl-chip' }, NAMA_TINGKAT[kartu.nilai_foto.tingkat_kerusakan], labelPerkiraan()) : null,
      ),
      el('h2', { class: 'tl-teks-judul-4' }, kartu.judul ?? ''),
    ),
    bagianTeks('Yang terjadi', 'detail', BATAS.detail, '', gambarUlang, mulaiUbah),
    bagianTeks('Alamat', 'detail_alamat', BATAS.detail_alamat, tempat, gambarUlang, mulaiUbah),
    el('div', { class: 'tl-periksa__bagian' }, el('span', { class: 'tl-bagian' }, 'Waktu'), el('p', {}, tanggalLengkap(isoWita()))),
  );
}

function kartuSerupa(kasus: KasusSekitar, gambarUlang: () => void): HTMLElement {
  const ikut = ambilKartu().dukung_id_kasus === kasus.id_kasus;
  const pilih = (): void => {
    terapkanIsian({ dukung_id_kasus: kasus.id_kasus });
    gambarUlang();
  };
  return el(
    'section',
    { class: 'tl-kartu' },
    el('div', { class: 'tl-kartu__kepala-kiri' }, ikon('warga', 20), el('h2', { class: 'tl-teks-isi-sedang-tebal' }, 'Sudah ada laporan serupa di dekat sini')),
    el('p', { class: 'tl-redup' }, `${kasus.judul}. ${kasus.jumlah_pelapor} warga sudah melapor, sekitar ${Math.round(kasus.jarak_m)} m dari titik Anda.`),
    ikut ? el('span', { class: 'tl-chip tl-chip--hijau' }, ikon('centang', 16), 'Aduan Anda akan digabung') : el('button', { type: 'button', class: 'tl-tombol tl-tombol--sedang tl-tombol--kedua', onclick: pilih }, 'Gabungkan dengan laporan itu'),
  );
}

function naskahKartu(kartu: KartuAduan): string[] {
  return naskahBacaan({ judul: kartu.judul, kategori: kartu.kategori, detail: kartu.detail, tempat: kartu.lokasi ? ringkasTempat(kartu.lokasi) : '', detailAlamat: kartu.detail_alamat });
}

/** Satu tombol yang bertahan antar gambar ulang, supaya keadaan Bacakan/Berhenti tidak hilang. */
function tombolBacakan(): { tombol: HTMLButtonElement; henti: () => void } {
  const tombol = el('button', { type: 'button', class: 'tl-tombol tl-tombol--sedang tl-tombol--kedua' });
  let membaca = false;
  const pembaca = buatPembaca((sedang) => {
    membaca = sedang;
    isi(tombol, ikon(sedang ? 'tutup' : 'suara', 20), el('span', { class: 'tl-tombol__label' }, sedang ? 'Berhenti' : 'Bacakan'));
  });
  tombol.addEventListener('click', () => (membaca ? pembaca.henti() : pembaca.mulai(naskahKartu(ambilKartu()))));
  pembaca.henti();
  return { tombol, henti: pembaca.henti };
}

export function tampil(akar: HTMLElement): () => void {
  let aktif = true;
  let serupa: KasusSekitar | undefined;
  let mengirim = sedangMengirim();
  let sedangUbah = false;
  let galat: string | undefined;
  const alamatKembali = kanalSekarang() === 'ketik' ? '#/ketik' : '#/lapor';
  const bacaan = BISA_MEMBACA ? tombolBacakan() : undefined;

  const kirim = async (): Promise<void> => {
    const aduan = keAduanBaru();
    if (!aduan || mengirim || sedangMengirim()) return;
    mengirim = true;
    setelMengirim(true);
    galat = undefined;
    gambar();
    try {
      const diterima = await kirimAduan(aduan);
      simpanAduanSaya({ kode_lacak: diterima.kode_lacak, waktu: diterima.waktu });
      kosongkanKartu();
      setelMengirim(false);
      gantiAlamat(`/terkirim/${diterima.kode_lacak}`);
    } catch (sebab) {
      mengirim = false;
      setelMengirim(false);
      galat = pesanGalat(sebab);
      if (aktif) gambar();
    }
  };

  const kepala = (): HTMLElement =>
    el(
      'div',
      { class: 'tl-kepala' },
      el('a', { class: 'tl-tombol-ikon', href: alamatKembali, 'aria-label': 'Kembali' }, ikon('kiri', 20)),
      el('div', { class: 'tl-kepala__judul' }, 'Periksa aduan'),
      el('div', { class: 'tl-kepala__kanan' }, bacaan?.tombol ?? null),
    );

  function gambar(): void {
    const kartu = ambilKartu();
    const kurang = kelengkapan(kartu).kurang;
    if (kurang.length > 0) {
      const pesan = `Masih kurang: ${kurang.map((k) => NAMA_KURANG[k]).join(', ')}. Lanjutkan ceritanya supaya bisa dikirim.`;
      isi(akar, el('main', { class: 'tl-layar' }, kepala(), keadaan('daftar', 'Aduan belum lengkap', pesan, el('a', { class: 'tl-tombol', href: '#/ketik' }, 'Lengkapi dengan mengetik'))));
      return;
    }
    const tombol = el('button', { type: 'button', class: 'tl-tombol tl-tombol--penuh', onclick: () => void kirim() }, mengirim ? 'Mengirim...' : 'Ya, kirim aduan', mengirim ? null : ikon('kirim', 20));
    tombol.disabled = mengirim;
    isi(
      akar,
      el(
        'main',
        { class: 'tl-layar' },
        kepala(),
        el('div', {}, el('div', { class: 'tl-teks-label-kapital', 'data-aksen': true }, 'Langkah terakhir'), el('h1', { class: 'tl-teks-judul-1' }, 'Sudah benar?')),
        kartuRingkas(kartu, gambarSetelahUbah, () => {
          sedangUbah = true;
        }),
        serupa ? kartuSerupa(serupa, gambar) : null,
        galat ? pitaGalat('Aduan belum terkirim', `${galat} Isi aduan Anda masih tersimpan di layar ini.`) : null,
        el('div', { class: 'tl-kaki' }, tombol),
      ),
    );
  }

  function gambarSetelahUbah(): void {
    sedangUbah = false;
    gambar();
  }

  if (perluLayarDarurat()) {
    gantiAlamat('/darurat');
    return () => undefined;
  }
  gambar();
  const awal = ambilKartu();
  if (awal.lokasi && awal.kategori) {
    kasusSekitar({ lintang: awal.lokasi.lintang, bujur: awal.lokasi.bujur }, awal.kategori)
      .then((daftar) => {
        serupa = daftar[0];
        if (aktif && serupa && !mengirim && !sedangUbah) gambar();
      })
      .catch(() => undefined);
  }
  return () => {
    aktif = false;
    bacaan?.henti();
  };
}
