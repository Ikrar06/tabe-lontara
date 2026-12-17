import dataKategori from '@data/kategori-lontara.json';

/** 47 nama kategori resmi, persis seperti label di form Lontara+. */
export const DAFTAR_KATEGORI: readonly string[] = dataKategori.kategori;

const DAFTAR_DARURAT: ReadonlySet<string> = new Set(dataKategori.darurat_arahkan_ke_112);

const kunci = (nama: string): string => nama.trim().toLowerCase();

const PETA_KATEGORI: ReadonlyMap<string, string> = new Map(DAFTAR_KATEGORI.map((nama) => [kunci(nama), nama]));

/**
 * Mengembalikan nama resmi bila masukan cocok dengan salah satu dari 47 kategori
 * (huruf besar kecil diabaikan), atau undefined bila di luar daftar.
 */
export function cocokkanKategori(masukan: unknown): string | undefined {
  if (typeof masukan !== 'string') return undefined;
  return PETA_KATEGORI.get(kunci(masukan));
}

export function kategoriDarurat(kategori: string | undefined): boolean {
  return kategori !== undefined && DAFTAR_DARURAT.has(kategori);
}
