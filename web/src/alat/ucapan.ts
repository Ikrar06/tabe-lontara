/**
 * Menyiapkan teks layar untuk dibacakan mesin suara browser. Singkatan yang biasa ditulis di alamat
 * ("Kel.", "Kec.", "Jl.") dibaca salah oleh mesin suara, misalnya "Kel." menjadi "keluarga",
 * jadi diubah ke bentuk utuhnya sebelum dibacakan. Teks di layar tidak berubah.
 */

const SINGKATAN: Readonly<Record<string, string>> = {
  jl: 'Jalan',
  jln: 'Jalan',
  kel: 'Kelurahan',
  kec: 'Kecamatan',
  kab: 'Kabupaten',
  gg: 'Gang',
  no: 'nomor',
};

/** Singkatan diikuti titik, di awal teks atau setelah bukan huruf, lalu spasi atau angka. */
const POLA_SINGKATAN = /(^|[^\p{L}])(jln|jl|kel|kec|kab|gg|no)\.\s*(?=[\p{L}\d])/giu;

export function jadikanUcapan(teks: string): string {
  return teks
    .replace(POLA_SINGKATAN, (_, depan: string, kata: string) => `${depan}${SINGKATAN[kata.toLowerCase()]} `)
    .replace(/\bRT\s*(\d+)\s*\/\s*RW\s*(\d+)/gi, 'RT $1, RW $2')
    .replace(/(\d)\s*km(?!\p{L})/gu, '$1 kilometer')
    .replace(/(\d)\s*m(?!\p{L})/gu, '$1 meter')
    .replace(/\s*&\s*/g, ' dan ')
    .replace(/\[([^\]]+)\]/g, '$1');
}

export interface IsiBacaan {
  judul?: string;
  kategori?: string;
  detail?: string;
  tempat?: string;
  detailAlamat?: string;
}

/** Satu kalimat per butir, supaya ucapan panjang tidak terpotong di Chrome dan bisa dihentikan di tengah. */
export function naskahBacaan(isi: IsiBacaan): string[] {
  const bagian = [isi.judul, isi.kategori && `Kategori: ${isi.kategori}`, isi.detail, isi.tempat && `Alamat: ${isi.tempat}`, isi.detailAlamat && `Patokan: ${isi.detailAlamat}`];
  return bagian
    .filter((satu): satu is string => Boolean(satu?.trim()))
    .flatMap((satu) => jadikanUcapan(satu.trim()).split(/(?<=[.!?])\s+/))
    .map((kalimat) => kalimat.trim())
    .filter(Boolean)
    .map((kalimat) => (/[.!?]$/.test(kalimat) ? kalimat : `${kalimat}.`));
}
