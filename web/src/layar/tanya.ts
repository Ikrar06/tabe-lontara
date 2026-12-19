import maskot from '../maskot/maskot.svg';
import { el, isi } from '../alat/elemen';
import { dikteTersedia, mulaiDikte } from '../alat/dikte';
import type { GalatDikte } from '../alat/dikte';
import { cocokkan, labelSumber, periksaDaftar } from '../alat/layanan';
import type { Layanan } from '../alat/layanan';
import { BISA_MEMBACA, buatPembaca } from '../alat/pembaca';
import { naskahBacaan } from '../alat/ucapan';
import { ikon } from '../komponen/ikon';
import { maskotLayar } from '../komponen/maskot';
import { samarkan } from '../keadaan/samarkan';
import { pindah } from '../router';
import { ambilSetelan } from '../simpan/setelan';

/**
 * Tanya layanan (Lapis C1, acuan docs/layar/w09-tanya-layanan.png).
 * Jawaban hanya dari data/layanan.json yang disusun tim dari sumber resmi; tidak ada model yang mengarang.
 * Pertanyaan tidak dikirim ke mana pun dan tidak disimpan. Berkas yang belum ada membuat daftar kosong,
 * dan layar mengatakannya terus terang.
 */

const berkas = import.meta.glob<unknown>('@data/layanan.json', { eager: true, import: 'default' });
const DAFTAR: readonly Layanan[] = periksaDaftar(Object.values(berkas)[0]);
const SARAN_PALING_BANYAK = 4;
const PANJANG_TANYA = 200;

const SALAM = "Tabe'. Saya menjawab dari daftar layanan Pemkot yang sudah dicek sumbernya.";
const SALAM_KOSONG = "Tabe'. Daftar layanan Pemkot masih disusun tim, jadi saya belum bisa menjawab soal layanan. Untuk masalah di jalan atau lingkungan, laporkan saja.";
const BELUM_ADA = 'Daftar layanannya belum tersedia, jadi pertanyaan ini belum bisa saya jawab.';
const TIDAK_ADA = 'Maaf, keterangan itu belum ada di daftar layanan Pemkot. Coba kata lain, atau pilih salah satu di bawah.';

const PESAN_DIKTE: Readonly<Record<GalatDikte, string>> = {
  izin: 'Mikrofon belum diizinkan. Ketik saja pertanyaannya.',
  sunyi: 'Tidak terdengar suara. Tekan mikrofon lalu sebut pertanyaannya.',
  internet: 'Bertanya dengan suara butuh internet. Ketik saja pertanyaannya.',
  lain: 'Suara belum bisa dikenali di HP ini. Ketik saja pertanyaannya.',
};

export function tampil(akar: HTMLElement): () => void {
  let berhentiDikte: (() => void) | null = null;
  let bacakan = BISA_MEMBACA && ambilSetelan().bacakan_jawaban;
  const pembaca = BISA_MEMBACA ? buatPembaca(() => undefined) : undefined;

  const obrolan = el('div', { class: 'tl-obrolan', role: 'log', 'aria-live': 'polite' });
  const kotak = el('textarea', { class: 'tl-masukan__teks', rows: '1', maxlength: String(PANJANG_TANYA), placeholder: 'Tulis pertanyaan', 'aria-label': 'Tulis pertanyaan' });
  const tombolMik = el('button', { type: 'button', class: 'tl-tombol-ikon', 'aria-label': 'Tanya dengan suara' }, ikon('mikrofon', 20));

  const gulir = (): void => {
    obrolan.scrollTop = obrolan.scrollHeight;
  };
  const tabeBilang = (teks: string, ...tambahan: HTMLElement[]): void => {
    const gelembung = el('div', { class: 'tl-gelembung tl-gelembung--tabe tl-gelembung--jawab' }, el('p', {}, teks), ...tambahan);
    obrolan.append(el('div', { class: 'tl-obrolan__tabe' }, el('img', { class: 'tl-maskot--kecil', src: maskot, alt: '' }), gelembung));
    gulir();
    if (bacakan) pembaca?.mulai(naskahBacaan({ detail: teks }));
  };

  const jawab = (layanan: Layanan): void => {
    tabeBilang(
      layanan.uraian,
      el('span', { class: 'tl-chip tl-chip--hijau tl-jawab__sumber' }, ikon('centang', 16), labelSumber(layanan)),
      el('a', { class: 'tl-tombol tl-tombol--sedang tl-jawab__buka', href: layanan.tautan_sumber, target: '_blank', rel: 'noopener noreferrer' }, `Buka ${layanan.nama}`, ikon('kanan', 16)),
    );
  };

  const tanya = (mentah: string): void => {
    const teks = samarkan(mentah.trim().slice(0, PANJANG_TANYA)).teks;
    if (!teks) return;
    obrolan.append(el('div', { class: 'tl-gelembung tl-gelembung--warga' }, teks));
    const hasil = cocokkan(teks, DAFTAR);
    if (hasil) jawab(hasil);
    else tabeBilang(DAFTAR.length === 0 ? BELUM_ADA : TIDAK_ADA);
  };

  const kirim = (): void => {
    const teks = kotak.value;
    kotak.value = '';
    tanya(teks);
  };

  const dengar = (): void => {
    if (berhentiDikte) {
      berhentiDikte();
      return;
    }
    pembaca?.henti();
    tombolMik.classList.add('tl-tombol-ikon--dengar');
    tombolMik.setAttribute('aria-label', 'Berhenti mendengar');
    berhentiDikte = mulaiDikte({
      padaTeks: (teks, akhir) => {
        kotak.value = teks;
        if (akhir) berhentiDikte?.();
      },
      padaGalat: (jenis) => tabeBilang(PESAN_DIKTE[jenis]),
      padaSelesai: () => {
        berhentiDikte = null;
        tombolMik.classList.remove('tl-tombol-ikon--dengar');
        tombolMik.setAttribute('aria-label', 'Tanya dengan suara');
        if (kotak.value.trim()) kirim();
      },
    });
  };

  const tombolBaca = el('button', { type: 'button', class: 'tl-tombol tl-tombol--sedang tl-tombol--kedua', 'aria-pressed': String(bacakan) }, ikon('pengeras', 20), el('span', { class: 'tl-tombol__label' }, 'Bacakan'));
  tombolBaca.addEventListener('click', () => {
    bacakan = !bacakan;
    tombolBaca.setAttribute('aria-pressed', String(bacakan));
    if (!bacakan) pembaca?.henti();
  });

  const saran = DAFTAR.slice(0, SARAN_PALING_BANYAK).map((layanan) => el('button', { type: 'button', class: 'tl-chip tl-chip--opsional tl-saran', onclick: () => tanya(layanan.nama) }, layanan.nama));
  const lapor = el('a', { class: 'tl-tombol tl-tombol--sedang', href: '#/lapor' }, ikon('mikrofon', 20), 'Laporkan masalah');

  tombolMik.addEventListener('click', dengar);
  kotak.addEventListener('keydown', (kejadian) => {
    if (kejadian.key === 'Enter' && !kejadian.shiftKey && !kejadian.isComposing) {
      kejadian.preventDefault();
      kirim();
    }
  });

  isi(
    akar,
    el(
      'main',
      { class: 'tl-ketik' },
      el(
        'div',
        { class: 'tl-kepala' },
        el('button', { type: 'button', class: 'tl-tombol-ikon', 'aria-label': 'Kembali ke Beranda', onclick: () => pindah('/') }, ikon('kiri', 20)),
        el('div', { class: 'tl-ketik__nama' }, maskotLayar('diam', 'tl-maskot--kecil').elemen, 'Tanya layanan'),
        el('div', { class: 'tl-kepala__kanan' }, BISA_MEMBACA ? tombolBaca : null),
      ),
      obrolan,
      saran.length > 0 ? el('div', { class: 'tl-pilihan tl-pilihan--geser', 'aria-label': 'Contoh pertanyaan' }, ...saran) : el('div', { class: 'tl-pilihan' }, lapor),
      el(
        'form',
        {
          class: 'tl-masukan',
          onsubmit: (kejadian: Event) => {
            kejadian.preventDefault();
            kirim();
          },
        },
        dikteTersedia() ? tombolMik : el('span', {}),
        kotak,
        el('button', { type: 'submit', class: 'tl-tombol-ikon tl-tombol-ikon--hitam', 'aria-label': 'Kirim pertanyaan' }, ikon('kirim', 20)),
      ),
    ),
  );
  tabeBilang(DAFTAR.length === 0 ? SALAM_KOSONG : SALAM);

  return () => {
    berhentiDikte?.();
    pembaca?.henti();
  };
}
