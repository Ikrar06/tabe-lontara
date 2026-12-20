/**
 * Ikon bergaris dari set Lucide (lisensi ISC), disalin sebagai data jalur supaya tanpa dependensi.
 * Satu set ikon untuk seluruh aplikasi (DESIGN.md). Dibangun dengan createElementNS, bukan HTML.
 */

type Bentuk = readonly [tag: 'path' | 'circle' | 'rect', atribut: Readonly<Record<string, string | number>>];

const p = (d: string): Bentuk => ['path', { d }];
const lingkar = (cx: number, cy: number, r: number): Bentuk => ['circle', { cx, cy, r }];
const kotak = (x: number, y: number, width: number, height: number, rx: number): Bentuk => ['rect', { x, y, width, height, rx }];

const IKON = {
  mikrofon: [p('M12 19v3'), p('M19 10v2a7 7 0 0 1-14 0v-2'), kotak(9, 2, 6, 13, 3)],
  mikrofonMati: [p('M12 19v3'), p('M15 9.34V5a3 3 0 0 0-5.68-1.33'), p('M16.95 16.95A7 7 0 0 1 5 12v-2'), p('M18.89 13.23A7.12 7.12 0 0 0 19 12v-2'), p('m2 2 20 20'), p('M9 9v3a3 3 0 0 0 5.12 2.12')],
  rumah: [p('M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8'), p('M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z')],
  daftar: [kotak(8, 2, 8, 4, 1), p('M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2'), p('M12 11h4'), p('M12 16h4'), p('M8 11h.01'), p('M8 16h.01')],
  kanan: [p('m9 18 6-6-6-6')],
  kiri: [p('m15 18-6-6 6-6')],
  tutup: [p('M18 6 6 18'), p('m6 6 12 12')],
  kamera: [p('M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z'), lingkar(12, 13, 3)],
  kameraMati: [p('M2 2l20 20'), p('M7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16'), p('M9.5 4h5L17 7h3a2 2 0 0 1 2 2v7.5'), p('M14.121 15.121A3 3 0 1 1 9.88 10.88')],
  gembok: [kotak(3, 11, 18, 11, 2), p('M7 11V7a5 5 0 0 1 10 0v4')],
  papanKetik: [kotak(2, 4, 20, 16, 2), p('M6 8h.01'), p('M10 8h.01'), p('M14 8h.01'), p('M18 8h.01'), p('M8 12h.01'), p('M12 12h.01'), p('M16 12h.01'), p('M7 16h10')],
  centang: [p('M20 6 9 17l-5-5')],
  pin: [p('M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0'), lingkar(12, 10, 3)],
  label: [p('M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z'), lingkar(7.5, 7.5, 0.5)],
  gambar: [kotak(3, 3, 18, 18, 2), lingkar(9, 9, 2), p('m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21')],
  jam: [lingkar(12, 12, 10), p('M12 6v6l4 2')],
  kirim: [p('M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z'), p('m21.854 2.147-10.94 10.939')],
  salin: [kotak(8, 8, 14, 14, 2), p('M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2')],
  warga: [p('M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2'), lingkar(9, 7, 4), p('M22 21v-2a4 4 0 0 0-3-3.87'), p('M16 3.13a4 4 0 0 1 0 7.75')],
  tanpaSinyal: [p('M12 20h.01'), p('M8.5 16.429a5 5 0 0 1 7 0'), p('M5 12.859a10 10 0 0 1 5.17-2.69'), p('M19 12.859a10 10 0 0 0-2.007-1.523'), p('M2 8.82a15 15 0 0 1 4.177-2.643'), p('M22 8.82a15 15 0 0 0-11.288-3.764'), p('m2 2 20 20')],
  pensil: [p('M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z'), p('m15 5 4 4')],
  ulang: [p('M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8'), p('M21 3v5h-5'), p('M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16'), p('M8 16H3v5')],
  telepon: [p('M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z')],
  peringatan: [p('m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3'), p('M12 9v4'), p('M12 17h.01')],
  cari: [lingkar(11, 11, 8), p('m21 21-4.3-4.3')],
  centangBulat: [lingkar(12, 12, 10), p('m9 12 2 2 4-4')],
  suara: [p('M2 10v3'), p('M6 6v11'), p('M10 3v18'), p('M14 8v7'), p('M18 5v13'), p('M22 10v3')],
  bidik: [p('M2 12h3'), p('M19 12h3'), p('M12 2v3'), p('M12 19v3'), lingkar(12, 12, 7)],
  setelan: [p('M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z'), lingkar(12, 12, 3)],
  huruf: [p('M4 7V4h16v3'), p('M9 20h6'), p('M12 4v16')],
  pengeras: [p('M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z'), p('M16 9a5 5 0 0 1 0 6'), p('M19.364 18.364a9 9 0 0 0 0-12.728')],
  dunia: [lingkar(12, 12, 10), p('M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20'), p('M2 12h20')],
  mata: [p('M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0'), lingkar(12, 12, 3)],
  sampah: [p('M3 6h18'), p('M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6'), p('M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2'), p('M10 11v6'), p('M14 11v6')],
  bawah: [p('m6 9 6 6 6-6')],
} as const satisfies Record<string, readonly Bentuk[]>;

export type NamaIkon = keyof typeof IKON;

const RUANG_SVG = 'http://www.w3.org/2000/svg';

export function ikon(nama: NamaIkon, ukuran: 16 | 20 | 24 | 28 | 32 = 24): SVGSVGElement {
  const svg = document.createElementNS(RUANG_SVG, 'svg');
  const dasar: Record<string, string | number> = {
    viewBox: '0 0 24 24',
    width: ukuran,
    height: ukuran,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 2,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  };
  Object.entries(dasar).forEach(([kunci, nilai]) => svg.setAttribute(kunci, String(nilai)));
  for (const [tag, atribut] of IKON[nama]) {
    const bentuk = document.createElementNS(RUANG_SVG, tag);
    Object.entries(atribut).forEach(([kunci, nilai]) => bentuk.setAttribute(kunci, String(nilai)));
    svg.append(bentuk);
  }
  return svg;
}
