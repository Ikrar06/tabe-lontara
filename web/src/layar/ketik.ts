import maskot from '../maskot/maskot.svg';
import type { HasilLokasi, PanggilanFungsi, PesanPercakapan } from '@kontrak/tipe';
import { cariLokasi, nilaiFoto, percakapan, pesanGalat } from '../api';
import { el, isi } from '../alat/elemen';
import { kompresBerkas } from '../alat/foto';
import { lokasiHp, ringkasTempat } from '../alat/lokasi';
import { BISA_MEMBACA, buatPembaca } from '../alat/pembaca';
import { mintaSelesai } from '../alat/minta-selesai';
import { naskahBacaan } from '../alat/ucapan';
import { ikon } from '../komponen/ikon';
import { maskotLayar } from '../komponen/maskot';
import { alamatSetelahSusun, ambilKartu, keAduanBaru, kelengkapan, kosongkanKartu, pantauKartu, perluLayarDarurat, setelKanal, setelLokasi, tambahFoto, terapkanIsian, terapkanIsianModel } from '../keadaan/kartu';
import { samarkan } from '../keadaan/samarkan';
import { gantiAlamat, pindah } from '../router';
import { ambilSetelan } from '../simpan/setelan';
import { buatRingkasan } from './ketik-ringkasan';

/**
 * Jalur ketik (acuan docs/layar/w04-ketik.png). Memakai kartu dan aturan yang sama dengan jalur suara,
 * lewat POST /api/percakapan. Riwayat hanya ada di ingatan layar ini dan tidak disimpan.
 */

const RIWAYAT_PALING_BANYAK = 20;
const PANJANG_PESAN = 500;
const PILIHAN_LOKASI = 3;
/** Selisih derajat yang masih dianggap titik yang sama (sekitar 10 m), untuk titik dari model. */
const SAMA_TITIK = 1e-4;
const SALAM = "Tabe'. Ceritakan saja masalahnya dan di mana lokasinya. Saya yang menyusun aduannya.";

export function tampil(akar: HTMLElement): () => void {
  let aktif = true;
  let riwayat: PesanPercakapan[] = [];
  let menunggu = false;
  // Hasil cari_lokasi terakhir. Titik setel_lokasi dari model hanya diterima bila salah satunya,
  // supaya koordinat karangan model (tanpa nama jalan dan wilayah) tidak masuk aduan.
  let calonLokasi: readonly HasilLokasi[] = [];
  const obrolan = el('div', { class: 'tl-obrolan', role: 'log', 'aria-live': 'polite' });
  const wadahPilihan = el('div', { class: 'tl-pilihan' });
  const kotak = el('textarea', { class: 'tl-masukan__teks', rows: '1', maxlength: String(PANJANG_PESAN), placeholder: 'Tulis cerita Anda', 'aria-label': 'Tulis cerita Anda' });
  const tombolKirim = el('button', { type: 'submit', class: 'tl-tombol-ikon tl-tombol-ikon--hitam', 'aria-label': 'Kirim pesan' }, ikon('kirim', 20));
  const pilihFoto = el('input', { type: 'file', accept: 'image/*', hidden: true, 'aria-hidden': 'true', tabindex: '-1' });
  const ringkasan = buatRingkasan(ambilKartu());

  const gulir = (): void => {
    obrolan.scrollTop = obrolan.scrollHeight;
  };
  const gelembung = (peran: 'tabe' | 'warga', teks: string, kelas = ''): HTMLElement => {
    const elemen = el('div', { class: `tl-gelembung tl-gelembung--${peran} ${kelas}`.trim() }, teks);
    // Acuan w04: maskot kecil di kiri setiap gelembung Tabe'. Yang dikembalikan baris utuh, supaya remove() ikut menghapus maskotnya.
    const baris = peran === 'tabe' ? el('div', { class: 'tl-obrolan__tabe' }, el('img', { class: 'tl-maskot--kecil', src: maskot, alt: '' }), elemen) : elemen;
    obrolan.append(baris);
    gulir();
    return baris;
  };
  // Setelan "Bacakan jawaban Tabe'": jawaban dibacakan dengan suara, teksnya tetap tampil di layar.
  const pembaca = BISA_MEMBACA && ambilSetelan().bacakan_jawaban ? buatPembaca(() => undefined) : undefined;
  const tabeBilang = (teks: string): void => {
    riwayat = [...riwayat, { peran: 'tabe' as const, teks }].slice(-RIWAYAT_PALING_BANYAK);
    gelembung('tabe', teks);
    pembaca?.mulai(naskahBacaan({ detail: teks }));
  };
  const setelMenunggu = (nilai: boolean): void => {
    menunggu = nilai;
    tombolKirim.disabled = nilai;
  };

  // Tidak ada warga yang ditolak karena lokasi (keputusan 19 Des 2026): tempat di luar Makassar tetap dicatat,
  // server yang menandainya untuk petugas (kontrak/api.md), dan tanda itu tidak disebutkan kepada warga.
  const pakaiLokasi = (tempat: HasilLokasi, sumber: 'gps' | 'disebut_warga'): void => {
    isi(wadahPilihan);
    setelLokasi({ lintang: tempat.lintang, bujur: tempat.bujur, sumber, nama_jalan: tempat.nama_jalan, kelurahan: tempat.kelurahan, kecamatan: tempat.kecamatan });
    tabeBilang(`Saya catat lokasinya di ${ringkasTempat(tempat)}.`);
  };

  const lokasiSaya = async (): Promise<void> => {
    isi(wadahPilihan);
    const hasil = await lokasiHp();
    if (!aktif) return;
    if (hasil.jenis === 'ada') pakaiLokasi(hasil.lokasi, 'gps');
    else tabeBilang(hasil.jenis === 'ditolak' ? 'Lokasi HP tidak diizinkan. Sebutkan saja nama jalan atau patokannya.' : 'Lokasi HP belum terbaca. Sebutkan saja nama jalan atau patokannya.');
  };

  const tawarkanLokasi = (calon: readonly HasilLokasi[]): void => {
    const tombolHp = el('button', { type: 'button', class: 'tl-tombol tl-tombol--sedang tl-tombol--kedua', onclick: () => void lokasiSaya() }, ikon('bidik', 20), 'Pakai lokasi HP');
    isi(wadahPilihan, ...calon.slice(0, PILIHAN_LOKASI).map((tempat) => el('button', { type: 'button', class: 'tl-tombol tl-tombol--sedang', onclick: () => pakaiLokasi(tempat, 'disebut_warga') }, ikon('pin', 20), tempat.nama_jalan)), tombolHp);
    gulir();
  };

  const cariLalu = async (alamat: string): Promise<void> => {
    try {
      const calon = await cariLokasi(alamat.slice(0, 200));
      if (!aktif) return;
      calonLokasi = calon;
      if (calon.length === 0) {
        tabeBilang('Saya belum menemukan tempat itu. Bisa sebutkan nama jalan atau patokan lain?');
        tawarkanLokasi([]);
      } else if (calon.length === 1 && calon[0]) pakaiLokasi(calon[0], 'disebut_warga');
      else {
        tabeBilang('Ada beberapa tempat yang cocok. Yang mana?');
        tawarkanLokasi(calon);
      }
    } catch {
      if (!aktif) return;
      tabeBilang('Lokasinya belum ketemu. Sebutkan nama jalannya lagi, atau pakai lokasi HP.');
      tawarkanLokasi([]);
    }
  };

  // Nama jalan, kelurahan, dan kecamatan selalu dari hasil server, tidak dari model.
  const setelDariModel = (argumen: Record<string, unknown>): void => {
    const { lintang, bujur } = argumen;
    if (typeof lintang !== 'number' || typeof bujur !== 'number') return;
    const cocok = calonLokasi.find((t) => Math.abs(t.lintang - lintang) < SAMA_TITIK && Math.abs(t.bujur - bujur) < SAMA_TITIK);
    const sekarang = ambilKartu().lokasi;
    if (!cocok || (sekarang && sekarang.lintang === cocok.lintang && sekarang.bujur === cocok.bujur)) return;
    pakaiLokasi(cocok, 'disebut_warga');
  };

  // Isian kartu diterapkan lebih dulu, apa pun urutan panggilan dari model: pencarian lokasi yang gagal
  // (sinyal lemah, Geocoding belum siap) tidak boleh membuang judul, kategori, dan cerita yang sudah ada.
  const jalankan = async (panggilan: readonly PanggilanFungsi[]): Promise<void> => {
    for (const satu of panggilan) {
      if (satu.nama === 'isi_aduan') terapkanIsianModel(satu.argumen);
      else if (satu.nama === 'setel_lokasi') setelDariModel(satu.argumen);
    }
    const cari = panggilan.find((satu) => satu.nama === 'cari_lokasi' && typeof satu.argumen.alamat === 'string');
    if (cari && typeof cari.argumen.alamat === 'string') await cariLalu(cari.argumen.alamat);
  };

  const kirim = async (): Promise<void> => {
    const mentah = kotak.value.trim().slice(0, PANJANG_PESAN);
    if (!mentah || menunggu) return;
    const teks = samarkan(mentah).teks;
    kotak.value = '';
    isi(wadahPilihan);
    gelembung('warga', teks);
    // "Kirim saja" dengan kartu yang sudah cukup langsung ke layar periksa, sama seperti tombol Periksa aduan.
    if (mintaSelesai(mentah) && keAduanBaru()) {
      pindah(alamatSetelahSusun());
      return;
    }
    riwayat = [...riwayat, { peran: 'warga' as const, teks }].slice(-RIWAYAT_PALING_BANYAK);
    setelMenunggu(true);
    const tunggu = gelembung('tabe', "Tabe' sedang menulis...", 'tl-gelembung--tunggu');
    try {
      const { kontak_pelapor: _kontak, nilai_foto: _taksiran, ...kartuRingkas } = ambilKartu();
      const jawab = await percakapan({ riwayat, kartu: { ...kartuRingkas, foto: [] } });
      tunggu.remove();
      if (!aktif) return;
      tabeBilang(jawab.jawaban.slice(0, 600));
      await jalankan(jawab.panggilan.slice(0, 6));
    } catch (sebab) {
      tunggu.remove();
      riwayat = riwayat.slice(0, -1);
      if (aktif) gelembung('tabe', `${pesanGalat(sebab)} Pesan Anda belum terkirim, silakan kirim lagi.`, 'tl-gelembung--tunggu');
      kotak.value = mentah;
    } finally {
      setelMenunggu(false);
    }
  };

  const fotoDipilih = async (): Promise<void> => {
    const berkas = pilihFoto.files?.[0];
    pilihFoto.value = '';
    if (!berkas) return;
    const dataUrl = await kompresBerkas(berkas);
    if (!aktif) return;
    if (!dataUrl || !tambahFoto(dataUrl)) {
      gelembung('tabe', 'Foto itu belum bisa dipakai. Coba foto lain, paling banyak tiga foto.', 'tl-gelembung--tunggu');
      return;
    }
    tabeBilang('Fotonya sudah saya lampirkan.');
    try {
      const taksiran = await nilaiFoto(dataUrl);
      if (aktif && ambilKartu().foto.includes(dataUrl)) terapkanIsian({ nilai_foto: taksiran });
    } catch {
      /* Taksiran foto hanya pelengkap; aduan tetap bisa dikirim tanpanya. */
    }
  };

  const tutup = (): void => {
    kosongkanKartu();
    gantiAlamat('/');
  };

  pilihFoto.addEventListener('change', () => void fotoDipilih());
  kotak.addEventListener('keydown', (kejadian) => {
    if (kejadian.key === 'Enter' && !kejadian.shiftKey && !kejadian.isComposing) {
      kejadian.preventDefault();
      void kirim();
    }
  });
  const lepasKartu = pantauKartu((kartu) => {
    ringkasan.perbarui(kartu);
    if (perluLayarDarurat(kartu)) gantiAlamat('/darurat');
  });

  setelKanal('ketik');
  isi(
    akar,
    el(
      'main',
      { class: 'tl-ketik' },
      el(
        'div',
        { class: 'tl-kepala' },
        el('button', { type: 'button', class: 'tl-tombol-ikon', 'aria-label': 'Tutup dan batalkan aduan', onclick: tutup }, ikon('tutup', 20)),
        el('div', { class: 'tl-ketik__nama' }, maskotLayar('diam', 'tl-maskot--kecil').elemen, "Tabe'"),
        el('div', { class: 'tl-kepala__kanan' }, el('button', { type: 'button', class: 'tl-tombol tl-tombol--sedang tl-tombol--kedua', onclick: () => pindah('/lapor') }, ikon('mikrofon', 20), 'Bicara')),
      ),
      obrolan,
      wadahPilihan,
      ringkasan.elemen,
      el(
        'form',
        {
          class: 'tl-masukan',
          onsubmit: (kejadian: Event) => {
            kejadian.preventDefault();
            void kirim();
          },
        },
        el('button', { type: 'button', class: 'tl-tombol-ikon', 'aria-label': 'Lampirkan foto', onclick: () => pilihFoto.click() }, ikon('kamera', 20)),
        kotak,
        tombolKirim,
        pilihFoto,
      ),
    ),
  );
  gelembung('tabe', SALAM);
  if (!ambilKartu().lokasi) tawarkanLokasi([]);
  if (kelengkapan().terisi > 0) gelembung('tabe', 'Yang sudah dicatat tadi masih ada. Silakan lanjutkan.');

  return () => {
    aktif = false;
    pembaca?.henti();
    lepasKartu();
  };
}
