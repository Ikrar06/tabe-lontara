import '../gaya/tabe-token.css';
import '../gaya/tabe-komponen.css';
import '../gaya/tabe-layar.css';
import '../gaya/tabe-maskot-uji.css';
import { el, isi } from '../alat/elemen';
import { buatMaskot } from './maskot';
import type { KeadaanMaskot, Maskot } from './maskot';

/**
 * Halaman coba maskot, khusus pengembangan: buka /maskot-uji.html saat `npm run dev`.
 * Tidak dirujuk dari index.html, jadi tidak ikut build produksi.
 */

const KEADAAN: readonly KeadaanMaskot[] = ['diam', 'mendengar', 'bicara', 'berpikir', 'senang'];
const UKURAN = [48, 96, 220] as const;
/** Tingkat suara contoh, satu angka tiap 50 ms: dua kalimat pendek dengan jeda napas di tengah. */
const UCAPAN_CONTOH = '0123432101342310002344321023410000001234321234210134320012343210000';
const LANGKAH_UCAPAN_MS = 50;

const akar = document.getElementById('akar');
if (!akar) throw new Error('Elemen #akar tidak ada');

let maskot: Maskot[] = [];
let keadaan: KeadaanMaskot = 'diam';
let tingkat = 0;
let dikurangi = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let pewaktuUcapan: ReturnType<typeof setInterval> | undefined;

const panggung = el('div', { class: 'tl-uji__panggung' });
const jauh = el('div', { class: 'tl-uji__jauh' });
const angkaTingkat = el('span', { class: 'tl-uji__angka' }, '0');
const penggeser = el('input', { type: 'range', min: '0', max: '4', step: '1', value: '0', id: 'tingkat' });
const barisKeadaan = el('div', { class: 'tl-uji__baris', role: 'group', 'aria-label': 'Keadaan maskot' });

function terapkan(): void {
  maskot.forEach((satu) => {
    satu.setelKeadaan(keadaan);
    satu.setelTingkatSuara(tingkat);
  });
  angkaTingkat.textContent = String(tingkat);
  penggeser.value = String(tingkat);
  isi(
    barisKeadaan,
    ...KEADAAN.map((nama) =>
      el(
        'button',
        {
          type: 'button',
          class: nama === keadaan ? 'tl-tombol tl-tombol--sedang' : 'tl-tombol tl-tombol--sedang tl-tombol--kedua',
          'aria-pressed': String(nama === keadaan),
          onclick: () => {
            hentikanUcapan();
            keadaan = nama;
            terapkan();
          },
        },
        nama,
      ),
    ),
  );
}

function bangun(): void {
  maskot.forEach((satu) => satu.hancurkan());
  const wadah = UKURAN.map((ukuran) => el('div', { class: `tl-maskot tl-maskot--${ukuran}` }));
  const wadahJauh = el('div', { class: 'tl-maskot tl-maskot--96' });
  isi(panggung, ...wadah.map((satu, i) => el('div', { class: 'tl-uji__contoh' }, satu, `${UKURAN[i] ?? ''} px`)));
  isi(jauh, wadahJauh);
  maskot = [...wadah, wadahJauh].map((satu) => buatMaskot(satu, { gerakDikurangi: dikurangi }));
  terapkan();
}

function hentikanUcapan(): void {
  if (pewaktuUcapan !== undefined) clearInterval(pewaktuUcapan);
  pewaktuUcapan = undefined;
}

function putarUcapan(): void {
  hentikanUcapan();
  keadaan = 'bicara';
  let langkah = 0;
  terapkan();
  pewaktuUcapan = setInterval(() => {
    tingkat = Number(UCAPAN_CONTOH[langkah] ?? 0);
    langkah += 1;
    if (langkah > UCAPAN_CONTOH.length) {
      hentikanUcapan();
      tingkat = 0;
      keadaan = 'mendengar';
    }
    terapkan();
  }, LANGKAH_UCAPAN_MS);
}

penggeser.addEventListener('input', () => {
  hentikanUcapan();
  tingkat = Number(penggeser.value);
  terapkan();
});

const sakelarGerak = el('input', { type: 'checkbox', id: 'gerak' });
sakelarGerak.checked = dikurangi;
sakelarGerak.addEventListener('change', () => {
  dikurangi = sakelarGerak.checked;
  bangun();
});

const sakelarLatar = el('input', { type: 'checkbox', id: 'latar' });
sakelarLatar.addEventListener('change', () => {
  panggung.dataset.latar = sakelarLatar.checked ? 'terang' : 'gelap';
});

isi(
  akar,
  el(
    'main',
    { class: 'tl-uji' },
    el('div', {}, el('h1', { class: 'tl-teks-judul-2' }, "Coba maskot Tabe'"), el('p', { class: 'tl-redup' }, 'Halaman pengembangan. Tiga ukuran memakai keadaan yang sama.')),
    panggung,
    el('section', { class: 'tl-kartu' }, el('h2', { class: 'tl-teks-isi-tebal' }, 'Keadaan'), barisKeadaan),
    el(
      'section',
      { class: 'tl-kartu' },
      el('h2', { class: 'tl-teks-isi-tebal' }, 'Suara'),
      el('div', { class: 'tl-uji__geser' }, el('label', { for: 'tingkat' }, 'Tingkat suara'), penggeser, angkaTingkat),
      el('div', { class: 'tl-uji__baris' }, el('button', { type: 'button', class: 'tl-tombol tl-tombol--sedang', onclick: putarUcapan }, 'Putar ucapan contoh')),
      el('p', { class: 'tl-redup tl-teks-label-reguler' }, 'Penggeser menggerakkan mulut saat keadaan bicara dan menguatkan denyut saat mendengar.'),
    ),
    el(
      'section',
      { class: 'tl-kartu' },
      el('h2', { class: 'tl-teks-isi-tebal' }, 'Tampilan'),
      el('label', { class: 'tl-uji__pilih', for: 'gerak' }, sakelarGerak, 'Gerak dikurangi'),
      el('label', { class: 'tl-uji__pilih', for: 'latar' }, sakelarLatar, 'Latar terang'),
    ),
    el('p', { class: 'tl-redup tl-teks-label-reguler' }, 'Gulir ke bawah: maskot keempat ada di luar layar dan baru bergerak saat terlihat.'),
    jauh,
  ),
);
bangun();
