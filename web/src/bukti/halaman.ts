import { BATAS } from '@kontrak/tipe';
import type { AcuanBukti } from '@kontrak/tipe';
import { acuanBukti, GalatApi, kirimBukti, pesanGalat } from '../api';
import { el, isi } from '../alat/elemen';
import { kompresBingkai } from '../alat/foto';
import { isoWita, jamMenit, tanggalLengkap } from '../alat/waktu';
import { ikon } from '../komponen/ikon';
import type { NamaIkon } from '../komponen/ikon';
import { pitaGalat } from '../komponen/label';
import { alamatFotoAman } from '../lacak';
import { tampilanTautan, tampilanTerkirim } from './hasil';
import { buatKamera, titikPerangkat } from './kamera';
import type { TitikPerangkat } from './kamera';

/**
 * Kirim bukti penanganan (acuan docs/layar/l01-kirim-bukti.png), dibuka petugas lapangan dari tautan
 * /bukti/<kode> tanpa login. Foto hanya dari kamera langsung; lokasi dan waktu dicatat otomatis.
 */

interface Tangkapan {
  foto: string;
  waktu: string;
}

type KeadaanLokasi = { jenis: 'belum' } | { jenis: 'mencari' } | { jenis: 'ada'; titik: TitikPerangkat } | { jenis: 'gagal' };

function barisCatat(gambar: NamaIkon, judul: string, keterangan: string, beres: boolean): HTMLElement {
  return el('div', { class: 'tl-catat__baris' }, el('span', { class: 'tl-butir__ikon tl-butir__ikon--abu' }, ikon(gambar, 24)), el('div', {}, el('div', { class: 'tl-butir__judul' }, judul), el('div', { class: 'tl-butir__isi' }, keterangan)), beres ? el('span', { class: 'tl-catat__tanda' }, ikon('centangBulat', 20)) : null);
}

function kartuAcuan(acuan: AcuanBukti): HTMLElement {
  const foto = alamatFotoAman(acuan.foto_acuan[0]);
  return el(
    'section',
    { class: 'tl-kartu tl-acuan', 'aria-label': 'Aduan yang ditangani' },
    foto ? el('img', { class: 'tl-lacak__foto', src: foto, alt: 'Foto dari warga', referrerpolicy: 'no-referrer' }) : el('div', { class: 'tl-lacak__foto tl-lacak__foto--kosong' }, ikon('gambar', 24)),
    el('div', { class: 'tl-lacak__isi' }, el('div', { class: 'tl-lacak__judul' }, acuan.judul.slice(0, 120)), el('div', { class: 'tl-lacak__redup' }, ikon('pin', 16), acuan.nama_jalan.slice(0, 120) || acuan.kategori)),
  );
}

/** Kalimat layar untuk tiap sebab kamera gagal; izin ditolak bukan satu-satunya sebab. */
function pesanKamera(sebab: unknown): string {
  const nama = sebab instanceof DOMException ? sebab.name : '';
  if (nama === 'NotFoundError' || nama === 'OverconstrainedError') return 'Kamera tidak ditemukan di HP ini. Coba buka tautan di HP lain.';
  if (nama === 'NotReadableError') return 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu, lalu coba lagi.';
  return 'Kamera belum diizinkan. Izinkan lewat ikon gembok di alamat situs, lalu coba lagi.';
}

export function tampil(akar: HTMLElement, kode: string): () => void {
  let aktif = true;
  let acuan: AcuanBukti | undefined;
  let tangkapan: Tangkapan | undefined;
  let lokasi: KeadaanLokasi = { jenis: 'belum' };
  let kameraNyala = false;
  let mengirim = false;
  let galat: string | undefined;
  const kamera = buatKamera();
  const video = el('video', { class: 'tl-bukti-kamera__gambar', playsinline: true, muted: true, 'aria-label': 'Tampilan kamera' });
  // Dibuat sekali di luar gambar(), supaya isinya tidak hilang saat layar digambar ulang.
  const catatan = el('input', {
    id: 'catatan-pekerjaan',
    class: 'tl-bukti-catatan__isian',
    type: 'text',
    maxlength: String(BATAS.catatan_pekerjaan),
    placeholder: 'Misalnya: lampu diganti baru',
    autocomplete: 'off',
    enterkeyhint: 'done',
  });

  const cariLokasi = (): void => {
    lokasi = { jenis: 'mencari' };
    titikPerangkat()
      .then((titik) => {
        lokasi = { jenis: 'ada', titik };
      })
      .catch(() => {
        lokasi = { jenis: 'gagal' };
      })
      .finally(() => {
        if (aktif) gambar();
      });
  };

  const bukaKamera = async (): Promise<void> => {
    galat = undefined;
    tangkapan = undefined;
    if (lokasi.jenis !== 'ada') cariLokasi();
    try {
      await kamera.nyalakan(video);
      kameraNyala = true;
    } catch (sebab) {
      kameraNyala = false;
      if (sebab instanceof DOMException && sebab.name === 'AbortError') return;
      galat = pesanKamera(sebab);
    }
    if (aktif) gambar();
  };

  const potret = (): void => {
    const foto = kompresBingkai(video);
    if (!foto) {
      galat = 'Foto belum terambil. Coba sekali lagi.';
    } else {
      tangkapan = { foto, waktu: isoWita() };
      kamera.matikan();
      kameraNyala = false;
      galat = undefined;
    }
    gambar();
  };

  const kirim = async (): Promise<void> => {
    if (!tangkapan || lokasi.jenis !== 'ada' || mengirim) return;
    mengirim = true;
    galat = undefined;
    gambar();
    try {
      const teksCatatan = catatan.value.trim().slice(0, BATAS.catatan_pekerjaan);
      const bukti = await kirimBukti(kode, {
        foto: tangkapan.foto,
        lintang: lokasi.titik.lintang,
        bujur: lokasi.titik.bujur,
        ketepatan_m: lokasi.titik.ketepatan_m,
        waktu_perangkat: tangkapan.waktu,
        ...(teksCatatan ? { catatan_pekerjaan: teksCatatan } : {}),
      });
      if (aktif) isi(akar, tampilanTerkirim(bukti));
    } catch (sebab) {
      mengirim = false;
      if (!aktif) return;
      if (sebab instanceof GalatApi && sebab.status === 410) isi(akar, tampilanTautan('sudah_dipakai'));
      else {
        galat = `${pesanGalat(sebab)} Foto Anda masih ada di layar ini.`;
        gambar();
      }
    }
  };

  const areaKamera = (): HTMLElement => {
    if (tangkapan) {
      return el(
        'div',
        { class: 'tl-bukti-kamera' },
        el('img', { class: 'tl-bukti-kamera__gambar', src: tangkapan.foto, alt: 'Foto bukti yang baru diambil' }),
        el('span', { class: 'tl-bukti__tanda tl-bukti__tanda--sesudah' }, 'SESUDAH'),
        el('button', { type: 'button', class: 'tl-tombol-ikon tl-bukti-kamera__ulang', 'aria-label': 'Ambil ulang foto', onclick: () => void bukaKamera() }, ikon('ulang', 20)),
        el('span', { class: 'tl-chip tl-bukti-kamera__waktu' }, ikon('kamera', 16), `Diambil ${jamMenit(tangkapan.waktu)}`),
      );
    }
    if (kameraNyala) {
      return el('div', { class: 'tl-bukti-kamera' }, video, el('button', { type: 'button', class: 'tl-tombol tl-bukti-kamera__potret', onclick: potret }, ikon('kamera', 20), 'Ambil foto'));
    }
    return el('div', { class: 'tl-bukti-kamera tl-bukti-kamera--kosong' }, el('button', { type: 'button', class: 'tl-tombol', onclick: () => void bukaKamera() }, ikon('kamera', 20), 'Buka kamera'), el('p', { class: 'tl-redup tl-teks-label-reguler' }, 'Kamera dan lokasi HP dipakai untuk bukti ini.'));
  };

  const teksLokasi = (): string => {
    if (lokasi.jenis === 'ada') return `Terbaca, ketepatan sekitar ${lokasi.titik.ketepatan_m} m`;
    if (lokasi.jenis === 'mencari') return 'Sedang membaca lokasi HP...';
    if (lokasi.jenis === 'gagal') return 'Lokasi belum terbaca. Izinkan lokasi, lalu tekan Coba lagi.';
    return 'Dibaca saat kamera dibuka';
  };

  function gambar(): void {
    if (!acuan) return;
    const siap = Boolean(tangkapan) && lokasi.jenis === 'ada';
    const tombol = el('button', { type: 'button', class: 'tl-tombol tl-tombol--penuh', onclick: () => void kirim() }, mengirim ? 'Mengirim...' : 'Kirim bukti', mengirim ? null : ikon('kirim', 20));
    tombol.disabled = !siap || mengirim;
    isi(
      akar,
      el(
        'main',
        { class: 'tl-layar' },
        el('div', { class: 'tl-kartu__kepala-kiri' }, el('img', { class: 'tl-bukti__logo', src: `${import.meta.env.BASE_URL}ikon/icon-192.png`, alt: '', width: '40', height: '40' }), el('div', {}, el('h1', { class: 'tl-teks-judul-4' }, 'Bukti penanganan'), el('div', { class: 'tl-redup tl-teks-label-reguler' }, acuan.kategori))),
        kartuAcuan(acuan),
        areaKamera(),
        el(
          'section',
          { class: 'tl-kartu tl-catat' },
          el('div', { class: 'tl-kartu__kepala' }, el('h2', { class: 'tl-teks-isi-tebal' }, 'Dicatat otomatis'), el('span', { class: 'tl-redup tl-teks-label-reguler' }, 'Tidak bisa diubah')),
          barisCatat('pin', 'Lokasi', teksLokasi(), lokasi.jenis === 'ada'),
          lokasi.jenis === 'gagal' ? el('button', { type: 'button', class: 'tl-tombol tl-tombol--sedang tl-tombol--kedua', onclick: () => { cariLokasi(); gambar(); } }, 'Coba lagi baca lokasi') : null,
          barisCatat('jam', 'Waktu', tangkapan ? tanggalLengkap(tangkapan.waktu) : 'Dicatat saat foto diambil', Boolean(tangkapan)),
          barisCatat('kamera', 'Sumber foto', 'Langsung dari kamera, bukan galeri', Boolean(tangkapan)),
        ),
        el(
          'div',
          { class: 'tl-bukti-catatan' },
          el('label', { class: 'tl-teks-label-tebal tl-redup', for: 'catatan-pekerjaan' }, 'Catatan pekerjaan'),
          el('div', { class: 'tl-bukti-catatan__kotak' }, ikon('pensil', 20), catatan, el('span', { class: 'tl-redup tl-teks-label-reguler' }, 'Opsional')),
        ),
        galat ? pitaGalat('Belum berhasil', galat) : null,
        el('div', { class: 'tl-kaki' }, tombol),
      ),
    );
  }

  isi(akar, tampilanTautan('memuat'));
  acuanBukti(kode)
    .then((hasil) => {
      if (!aktif) return;
      if (hasil.status_tautan !== 'aktif') {
        isi(akar, tampilanTautan(hasil.status_tautan));
        return;
      }
      acuan = hasil;
      gambar();
    })
    .catch((sebab: unknown) => {
      if (!aktif) return;
      const status = sebab instanceof GalatApi ? sebab.status : 0;
      isi(akar, status === 404 ? tampilanTautan('tidak_ada') : status === 410 ? tampilanTautan('sudah_dipakai') : tampilanTautan('gagal', pesanGalat(sebab)));
    });

  return () => {
    aktif = false;
    kamera.matikan();
  };
}
