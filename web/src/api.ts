import type {
  AcuanBukti,
  AduanBaru,
  AduanDiterima,
  Bukti,
  BuktiBaru,
  FotoLacak,
  Galat,
  HasilLokasi,
  JawabanPercakapan,
  Kategori,
  KasusSekitar,
  KodeGalat,
  NilaiFoto,
  PermintaanPercakapan,
  Titik,
  TokenLive,
} from '@kontrak/tipe';
import { tokenAppCheck } from './firebase';

/**
 * Satu fungsi per alamat API (kontrak/api.md). Layar tidak memanggil fetch langsung.
 * Dengan VITE_API_TIRUAN=1 semua fungsi menjawab contoh kontrak tanpa jaringan.
 */

const ALAMAT_DASAR = import.meta.env.VITE_ALAMAT_API || '/api';
const TIRUAN = import.meta.env.VITE_API_TIRUAN === '1';
const BATAS_TUNGGU_MS = 25_000;

const PESAN_BAWAAN: Record<number, Galat> = {
  0: { kode: 'galat_server', pesan: 'Sambungan terputus. Periksa internet Anda, lalu coba lagi.' },
  401: { kode: 'tidak_berhak', pesan: 'Permintaan tidak bisa diperiksa. Muat ulang halaman, lalu coba lagi.' },
  404: { kode: 'tidak_ditemukan', pesan: 'Yang dicari tidak ditemukan.' },
  410: { kode: 'tautan_tidak_aktif', pesan: 'Tautan ini sudah dipakai atau sudah ditutup.' },
  413: { kode: 'foto_terlalu_besar', pesan: 'Foto terlalu besar. Coba ambil ulang.' },
  429: { kode: 'terlalu_sering', pesan: 'Terlalu banyak permintaan. Tunggu sebentar, lalu coba lagi.' },
  502: { kode: 'model_gagal', pesan: 'Tabe\u2019 sedang sulit dihubungi. Coba lagi sebentar.' },
};
const PESAN_UMUM: Galat = { kode: 'galat_server', pesan: 'Ada gangguan di sisi kami. Coba lagi sebentar.' };

export class GalatApi extends Error {
  readonly kode: KodeGalat;
  readonly status: number;

  constructor(galat: Galat, status: number) {
    super(galat.pesan);
    this.name = 'GalatApi';
    this.kode = galat.kode;
    this.status = status;
  }
}

/** Kalimat yang aman ditampilkan ke warga untuk galat apa pun. */
export function pesanGalat(galat: unknown): string {
  return galat instanceof GalatApi ? galat.message : PESAN_UMUM.pesan;
}

function bacaGalat(badan: unknown, status: number): Galat {
  const mentah = (badan as { galat?: Partial<Galat> } | null)?.galat;
  if (mentah && typeof mentah.kode === 'string' && typeof mentah.pesan === 'string' && mentah.pesan.length <= 300) {
    return { kode: mentah.kode, pesan: mentah.pesan };
  }
  return PESAN_BAWAAN[status] ?? PESAN_UMUM;
}

interface OpsiPanggil {
  /** Token App Check sekali pakai, untuk rute yang menghabiskannya (token Live). */
  sekaliPakai?: boolean;
  /** Kode tautan bukti. Dikirim di kepala X-Kode-Bukti, tidak pernah di alamat (kontrak 12, 13). */
  kodeBukti?: string;
}

async function kepala(adaBadan: boolean, opsi: OpsiPanggil): Promise<Record<string, string>> {
  const token = await tokenAppCheck(opsi.sekaliPakai === true);
  return {
    Accept: 'application/json',
    ...(opsi.kodeBukti !== undefined ? { 'X-Kode-Bukti': opsi.kodeBukti } : {}),
    ...(adaBadan ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { 'X-Firebase-AppCheck': token } : {}),
  };
}

async function panggil<T>(metode: 'GET' | 'POST', jalur: string, badan?: unknown, opsi: OpsiPanggil = {}): Promise<T> {
  const pemutus = new AbortController();
  const batas = setTimeout(() => pemutus.abort(), BATAS_TUNGGU_MS);
  try {
    const jawaban = await fetch(`${ALAMAT_DASAR}${jalur}`, {
      method: metode,
      headers: await kepala(badan !== undefined, opsi),
      ...(badan !== undefined ? { body: JSON.stringify(badan) } : {}),
      signal: pemutus.signal,
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    });
    const isi: unknown = await jawaban.json().catch(() => null);
    if (!jawaban.ok) throw new GalatApi(bacaGalat(isi, jawaban.status), jawaban.status);
    if (isi === null || typeof isi !== 'object') throw new GalatApi(PESAN_UMUM, jawaban.status);
    return isi as T;
  } catch (galat) {
    if (galat instanceof GalatApi) throw galat;
    throw new GalatApi(PESAN_BAWAAN[0] ?? PESAN_UMUM, 0);
  } finally {
    clearTimeout(batas);
  }
}

/** Menolak jawaban yang bentuknya tidak sesuai kontrak, supaya layar tidak menampilkan data rusak. */
function wajib<T>(isi: T, sah: (isi: T) => boolean): T {
  if (!sah(isi)) throw new GalatApi(PESAN_UMUM, 200);
  return isi;
}

const tiruan = () => import('./tiruan/api-tiruan');

export async function mintaTokenLive(): Promise<TokenLive> {
  if (TIRUAN) return (await tiruan()).mintaTokenLive();
  return wajib(await panggil<TokenLive>('POST', '/token-live', {}, { sekaliPakai: true }), (t) => typeof t.token === 'string' && typeof t.model === 'string');
}

export async function lokasiBalik(titik: Titik): Promise<HasilLokasi> {
  if (TIRUAN) return (await tiruan()).lokasiBalik(titik);
  const badan: Titik = { lintang: titik.lintang, bujur: titik.bujur };
  return wajib(await panggil<HasilLokasi>('POST', '/lokasi/balik', badan), (h) => typeof h.lintang === 'number' && typeof h.bujur === 'number');
}

export async function cariLokasi(alamat: string): Promise<HasilLokasi[]> {
  if (TIRUAN) return (await tiruan()).cariLokasi(alamat);
  const jawaban = await panggil<{ hasil: HasilLokasi[] }>('POST', '/lokasi/cari', { alamat });
  return wajib(jawaban, (j) => Array.isArray(j.hasil)).hasil.slice(0, 3);
}

export async function kirimAduan(aduan: AduanBaru): Promise<AduanDiterima> {
  if (TIRUAN) return (await tiruan()).kirimAduan(aduan);
  return wajib(await panggil<AduanDiterima>('POST', '/aduan', aduan), (d) => typeof d.kode_lacak === 'string' && typeof d.waktu === 'string');
}

export async function percakapan(permintaan: PermintaanPercakapan): Promise<JawabanPercakapan> {
  if (TIRUAN) return (await tiruan()).percakapan(permintaan);
  return wajib(await panggil<JawabanPercakapan>('POST', '/percakapan', permintaan), (j) => typeof j.jawaban === 'string' && Array.isArray(j.panggilan));
}

export async function nilaiFoto(foto: string): Promise<NilaiFoto> {
  if (TIRUAN) return (await tiruan()).nilaiFoto(foto);
  return panggil<NilaiFoto>('POST', '/foto/nilai', { foto });
}

export async function kasusSekitar(titik: Titik, kategori: Kategori): Promise<KasusSekitar[]> {
  if (TIRUAN) return (await tiruan()).kasusSekitar(titik, kategori);
  const badan = { lintang: titik.lintang, bujur: titik.bujur, kategori };
  const jawaban = await panggil<{ hasil: KasusSekitar[] }>('POST', '/kasus-sekitar', badan);
  return wajib(jawaban, (j) => Array.isArray(j.hasil)).hasil.slice(0, 3);
}

/** Alamat 17: foto sesudah (foto petugas) bertanda tangan, berlaku sekitar 15 menit. Tidak disimpan. */
export async function fotoLacak(kode: string): Promise<FotoLacak> {
  if (TIRUAN) return (await tiruan()).fotoLacak(kode);
  if (!/^TL-\d{1,6}$/.test(kode)) throw new GalatApi({ kode: 'tidak_ditemukan', pesan: 'Nomor aduan tidak dikenali.' }, 404);
  return wajib(await panggil<FotoLacak>('GET', `/lacak/${kode}/foto`), (f) => f.foto_sesudah === null || typeof f.foto_sesudah === 'string');
}

export async function acuanBukti(kode: string): Promise<AcuanBukti> {
  if (TIRUAN) return (await tiruan()).acuanBukti(kode);
  return wajib(await panggil<AcuanBukti>('GET', '/bukti', undefined, { kodeBukti: kode }), (a) => typeof a.judul === 'string' && Array.isArray(a.foto_acuan));
}

export async function kirimBukti(kode: string, bukti: BuktiBaru): Promise<Bukti> {
  if (TIRUAN) return (await tiruan()).kirimBukti(kode, bukti);
  return wajib(await panggil<Bukti>('POST', '/bukti', bukti, { kodeBukti: kode }), (b) => typeof b.id_bukti === 'string' && typeof b.cek === 'object');
}
