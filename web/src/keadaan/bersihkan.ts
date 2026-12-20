import { BATAS } from '@kontrak/tipe';
import type { JenisDataPribadi, KartuAduan, Lokasi, NilaiFoto, SumberLokasi, Tingkat } from '@kontrak/tipe';
import { cocokkanKategori, kategoriDarurat } from './kategori';
import { rapikanNomorHp, samarkan } from './samarkan';

/**
 * Pemeriksaan ulang di browser untuk apa pun yang masuk ke kartu aduan: dari sesi Live,
 * dari jalur ketik, atau dari ketikan warga di layar Periksa. Server memeriksa lagi saat dikirim.
 */

const AWALAN_JPEG = 'data:image/jpeg;base64,';
/** Data URL base64 kira-kira 4/3 ukuran byte aslinya. */
const BATAS_HURUF_FOTO = Math.ceil((BATAS.foto_byte * 4) / 3) + AWALAN_JPEG.length;
const BATAS_NAMA_TEMPAT = 120;
const SUMBER_SAH: readonly SumberLokasi[] = ['gps', 'disebut_warga', 'foto'];
const TINGKAT_SAH: readonly Tingkat[] = ['rendah', 'sedang', 'tinggi'];

export interface TeksBersih {
  teks: string;
  disamarkan: JenisDataPribadi[];
}

/** Rapikan, samarkan data pribadi, lalu potong sesuai batas. undefined bila bukan teks atau kosong. */
export function bersihkanTeks(masukan: unknown, batas: number): TeksBersih | undefined {
  if (typeof masukan !== 'string') return undefined;
  const rapi = masukan.replace(/\s+/g, ' ').trim();
  if (rapi === '') return undefined;
  const hasil = samarkan(rapi);
  return { teks: hasil.teks.slice(0, batas), disamarkan: hasil.jenis };
}

const teksPendek = (masukan: unknown): string | undefined => bersihkanTeks(masukan, BATAS_NAMA_TEMPAT)?.teks;

const angka = (masukan: unknown): number | undefined =>
  typeof masukan === 'number' && Number.isFinite(masukan) ? masukan : undefined;

export function bersihkanLokasi(masukan: unknown): Lokasi | undefined {
  if (typeof masukan !== 'object' || masukan === null) return undefined;
  const mentah = masukan as Record<string, unknown>;
  const lintang = angka(mentah.lintang);
  const bujur = angka(mentah.bujur);
  if (lintang === undefined || bujur === undefined) return undefined;
  if (Math.abs(lintang) > 90 || Math.abs(bujur) > 180) return undefined;
  if (lintang === 0 && bujur === 0) return undefined;
  const sumber = SUMBER_SAH.find((s) => s === mentah.sumber) ?? 'disebut_warga';
  const nama_jalan = teksPendek(mentah.nama_jalan);
  const kelurahan = teksPendek(mentah.kelurahan);
  const kecamatan = teksPendek(mentah.kecamatan);
  return {
    lintang,
    bujur,
    sumber,
    ...(nama_jalan ? { nama_jalan } : {}),
    ...(kelurahan ? { kelurahan } : {}),
    ...(kecamatan ? { kecamatan } : {}),
  };
}

export function fotoSah(masukan: unknown): masukan is string {
  return typeof masukan === 'string' && masukan.startsWith(AWALAN_JPEG) && masukan.length <= BATAS_HURUF_FOTO;
}

function bersihkanFoto(masukan: unknown): string[] {
  if (!Array.isArray(masukan)) return [];
  return masukan.filter(fotoSah).slice(0, BATAS.foto_per_aduan);
}

export function bersihkanNilaiFoto(masukan: unknown): NilaiFoto | undefined {
  if (typeof masukan !== 'object' || masukan === null) return undefined;
  const mentah = masukan as Record<string, unknown>;
  const kategori = cocokkanKategori(mentah.kategori);
  const tingkat_kerusakan = TINGKAT_SAH.find((t) => t === mentah.tingkat_kerusakan);
  const alasan = bersihkanTeks(mentah.alasan, BATAS.detail_alamat)?.teks;
  if (!kategori || !tingkat_kerusakan || !alasan) return undefined;
  return { kategori, tingkat_kerusakan, alasan };
}

/**
 * Menyusun kartu baru dari kartu lama ditambah isian yang masuk. Isian yang tidak sah
 * diabaikan dan nilai lama dipertahankan. Tidak mengubah kartu lama.
 */
export function gabungIsian(lama: KartuAduan, masuk: Record<string, unknown>): KartuAduan {
  const judul = 'judul' in masuk ? bersihkanTeks(masuk.judul, BATAS.judul)?.teks : undefined;
  const detail = 'detail' in masuk ? bersihkanTeks(masuk.detail, BATAS.detail)?.teks : undefined;
  const detail_alamat = 'detail_alamat' in masuk ? bersihkanTeks(masuk.detail_alamat, BATAS.detail_alamat)?.teks : undefined;
  const kategori = cocokkanKategori(masuk.kategori);
  const lokasi = 'lokasi' in masuk ? bersihkanLokasi(masuk.lokasi) : undefined;
  const kontak = typeof masuk.kontak_pelapor === 'string' ? rapikanNomorHp(masuk.kontak_pelapor) : undefined;
  const izin_kontak = typeof masuk.izin_kontak === 'boolean' ? masuk.izin_kontak : undefined;
  const nilai_foto = 'nilai_foto' in masuk ? bersihkanNilaiFoto(masuk.nilai_foto) : undefined;
  const dukung = typeof masuk.dukung_id_kasus === 'string' && /^K-\d{1,6}$/.test(masuk.dukung_id_kasus) ? masuk.dukung_id_kasus : undefined;
  const foto = 'foto' in masuk ? bersihkanFoto(masuk.foto) : lama.foto;
  const kategoriAkhir = kategori ?? lama.kategori;
  const sementara: KartuAduan = {
    ...lama,
    ...(judul ? { judul } : {}),
    ...(detail ? { detail } : {}),
    ...(detail_alamat ? { detail_alamat } : {}),
    ...(kategoriAkhir ? { kategori: kategoriAkhir } : {}),
    ...(lokasi ? { lokasi } : {}),
    ...(kontak ? { kontak_pelapor: kontak } : {}),
    ...(izin_kontak !== undefined ? { izin_kontak } : {}),
    ...(nilai_foto ? { nilai_foto } : {}),
    ...(dukung ? { dukung_id_kasus: dukung } : {}),
    foto,
  };
  return { ...sementara, darurat: kategoriDarurat(sementara.kategori) };
}
