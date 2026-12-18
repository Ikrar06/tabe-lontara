/**
 * Foto pengganti untuk mode tiruan: gambar SVG sederhana yang disusun dari
 * warna token (dibaca saat jalan), supaya tidak ada foto sungguhan di kode.
 * Alamat tiruan berbentuk "tiruan:<benih>" atau "tiruan:<benih>:sesudah".
 */
export const AWALAN_TIRUAN = 'tiruan:';

const warna = (nama: string): string => getComputedStyle(document.documentElement).getPropertyValue(nama).trim();

function angkaDari(benih: string): number {
  return [...benih].reduce((jumlah, huruf) => (jumlah * 31 + huruf.charCodeAt(0)) % 9973, 7);
}

export function gambarContoh(alamat: string): string {
  const [benih = '', keadaan] = alamat.slice(AWALAN_TIRUAN.length).split(':');
  const n = angkaDari(benih);
  const sesudah = keadaan === 'sesudah';
  const langit = warna(sesudah ? '--tl-hijau-50' : '--tl-abu-300');
  const tanah = warna('--tl-abu-600');
  const bangunan = warna(sesudah ? '--tl-hijau-600' : '--tl-oranye-300');
  const noda = warna('--tl-hitam-hangat');
  const x = 120 + (n % 260);
  const lebar = 60 + (n % 70);
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">',
    `<rect width="640" height="400" fill="${langit}"/>`,
    `<rect x="${(n % 5) * 30}" y="70" width="210" height="170" fill="${bangunan}" opacity="0.55"/>`,
    `<rect x="${330 + (n % 4) * 20}" y="110" width="250" height="130" fill="${bangunan}" opacity="0.35"/>`,
    `<rect y="230" width="640" height="170" fill="${tanah}"/>`,
    sesudah ? '' : `<ellipse cx="${x}" cy="318" rx="${lebar}" ry="${lebar / 3}" fill="${noda}" opacity="0.55"/>`,
    '</svg>',
  ].join('');
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
