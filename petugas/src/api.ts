/**
 * Satu fungsi per alamat Petugas di kontrak/api.md (tabel "Mode tiruan").
 * Mode sungguhan mengirim ID token di kepala Authorization. Mode tiruan
 * (hanya bila VITE_API_TIRUAN=1) menjawab contoh kontrak tanpa jaringan.
 */
import type { Bukti, Galat, HasilTeruskan, Kategori, Ringkasan, Status, Waktu } from '@kontrak/tipe';
import { ALAMAT_API } from './lingkungan';
import { sebagaiRingkasan } from './data/periksa';
import { ambilTokenAppCheck, ambilTokenPetugas } from './sesi/token';
import { laporDitolakHak } from './sesi/usir';
import { GalatApi, PESAN_SAMBUNGAN, PESAN_UMUM } from './utilitas/galat';

/** Jawaban alamat 8 dan 10. Bentuknya dari contoh di kontrak/api.md; belum punya nama tipe di kontrak/tipe.ts. */
export interface HasilStatus {
  id_kasus: string;
  status: Status;
  waktu: Waktu;
}

/** Status `diteruskan` tidak boleh disetel lewat alamat 8; pakai `tandaiDiteruskan`. */
export type StatusManual = Exclude<Status, 'diteruskan'>;
export type CaraTeruskan = 'adaptor' | 'salin';
export type KeputusanBukti = Exclude<Bukti['keputusan'], 'menunggu'>;

export interface UbahanTeruskan {
  judul?: string;
  kategori?: Kategori;
}

type Kamus = Record<string, unknown>;
const kamus = (nilai: unknown): nilai is Kamus => typeof nilai === 'object' && nilai !== null && !Array.isArray(nilai);

/** Batas tunggu satu panggilan, supaya dialog tidak menggantung saat server tidak menjawab. */
const BATAS_TUNGGU_MS = 20_000;

const GALAT_BENTUK: Galat = { kode: 'galat_server', pesan: 'Jawaban server tidak seperti yang diharapkan. Coba lagi.' };

function galatDari(badan: unknown): GalatApi {
  if (kamus(badan) && kamus(badan.galat) && typeof badan.galat.kode === 'string' && typeof badan.galat.pesan === 'string') {
    return new GalatApi({ kode: badan.galat.kode as Galat['kode'], pesan: badan.galat.pesan });
  }
  return new GalatApi({ kode: 'galat_server', pesan: PESAN_UMUM });
}

async function kirim(jalur: string, badan: Kamus): Promise<unknown> {
  try {
    return await kirimSekali(jalur, badan);
  } catch (galat) {
    // 401 dan 403 berarti token atau klaim petugas tidak lagi sah: keluarkan pengguna.
    if (galat instanceof GalatApi && galat.kode === 'tidak_berhak') laporDitolakHak();
    throw galat;
  }
}

async function kirimSekali(jalur: string, badan: Kamus): Promise<unknown> {
  const [token, tokenAppCheck] = await Promise.all([ambilTokenPetugas(), ambilTokenAppCheck()]);
  const jawaban = await fetch(`${ALAMAT_API}${jalur}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(tokenAppCheck ? { 'X-Firebase-AppCheck': tokenAppCheck } : {}),
    },
    body: JSON.stringify(badan),
    credentials: 'omit',
    cache: 'no-store',
    signal: AbortSignal.timeout(BATAS_TUNGGU_MS),
  }).catch(() => {
    throw new GalatApi({ kode: 'galat_server', pesan: PESAN_SAMBUNGAN });
  });
  const isi: unknown = await jawaban.json().catch(() => null);
  if (!jawaban.ok) throw galatDari(isi);
  return isi;
}

function sebagaiHasilStatus(isi: unknown): HasilStatus {
  if (!kamus(isi) || typeof isi.id_kasus !== 'string' || typeof isi.status !== 'string' || typeof isi.waktu !== 'string') {
    throw new GalatApi(GALAT_BENTUK);
  }
  return { id_kasus: isi.id_kasus, status: isi.status as Status, waktu: isi.waktu };
}

function sebagaiHasilTeruskan(isi: unknown): HasilTeruskan {
  const paket = kamus(isi) ? isi.paket : null;
  const teks = (nilai: unknown): nilai is string => typeof nilai === 'string';
  if (!kamus(isi) || !kamus(paket) || !teks(isi.tautan_bukti)) throw new GalatApi(GALAT_BENTUK);
  const titik = paket.titik;
  const lengkap = [paket.judul, paket.detail, paket.kategori, paket.detail_alamat, paket.cari_alamat, paket.pilih_saran].every(teks);
  if (!lengkap || !kamus(titik) || typeof titik.lintang !== 'number' || typeof titik.bujur !== 'number' || !Array.isArray(paket.foto)) {
    throw new GalatApi(GALAT_BENTUK);
  }
  const foto = paket.foto.flatMap((f: unknown) => (kamus(f) && teks(f.url) && teks(f.nama) ? [{ url: f.url, nama: f.nama }] : []));
  return {
    paket: {
      judul: paket.judul as string,
      detail: paket.detail as string,
      kategori: paket.kategori as string,
      detail_alamat: paket.detail_alamat as string,
      cari_alamat: paket.cari_alamat as string,
      pilih_saran: paket.pilih_saran as string,
      titik: { lintang: titik.lintang, bujur: titik.bujur },
      foto,
    },
    tautan_bukti: isi.tautan_bukti,
  };
}

const id = (nilai: string): string => encodeURIComponent(nilai);
const tiruan = () => import('./data/api-tiruan');

/** Alamat 8: POST /api/kasus/{id}/status. `pesan` hanya untuk `selesai` (kabar ke pelapor). */
export async function ubahStatus(idKasus: string, status: StatusManual, pesan?: string): Promise<HasilStatus> {
  if (__MODE_TIRUAN__) return (await tiruan()).ubahStatus(idKasus, status, pesan);
  const badan = status === 'selesai' && pesan ? { status, pesan } : { status };
  return sebagaiHasilStatus(await kirim(`/kasus/${id(idKasus)}/status`, badan));
}

/** Alamat 9: POST /api/kasus/{id}/teruskan. Belum mengubah status. */
export async function teruskan(idKasus: string, ubahan: UbahanTeruskan = {}): Promise<HasilTeruskan> {
  if (__MODE_TIRUAN__) return (await tiruan()).teruskan(idKasus, ubahan);
  return sebagaiHasilTeruskan(await kirim(`/kasus/${id(idKasus)}/teruskan`, { ...ubahan }));
}

/** Alamat 10: POST /api/kasus/{id}/diteruskan. */
export async function tandaiDiteruskan(idKasus: string, cara: CaraTeruskan): Promise<HasilStatus> {
  if (__MODE_TIRUAN__) return (await tiruan()).tandaiDiteruskan(idKasus, cara);
  return sebagaiHasilStatus(await kirim(`/kasus/${id(idKasus)}/diteruskan`, { cara, nomor_tiket_lontara: null }));
}

/** Alamat 11: POST /api/kasus/{id}/pisah. */
export async function pisahAduan(idKasus: string, idAduan: string): Promise<{ id_kasus_baru: string }> {
  if (__MODE_TIRUAN__) return (await tiruan()).pisahAduan(idKasus, idAduan);
  const isi = await kirim(`/kasus/${id(idKasus)}/pisah`, { id_aduan: idAduan });
  if (!kamus(isi) || typeof isi.id_kasus_baru !== 'string') throw new GalatApi(GALAT_BENTUK);
  return { id_kasus_baru: isi.id_kasus_baru };
}

/** Alamat 14: POST /api/bukti/{id_bukti}/keputusan. Kontrak belum menulis bentuk jawabannya, jadi tidak dibaca. */
export async function putuskanBukti(idBukti: string, keputusan: KeputusanBukti): Promise<void> {
  if (__MODE_TIRUAN__) return (await tiruan()).putuskanBukti(idBukti, keputusan);
  await kirim(`/bukti/${id(idBukti)}/keputusan`, { keputusan });
}

/** Alamat 15: POST /api/ringkasan/perbarui. */
export async function perbaruiRingkasan(): Promise<Ringkasan> {
  if (__MODE_TIRUAN__) return (await tiruan()).perbaruiRingkasan();
  const ringkasan = sebagaiRingkasan(await kirim('/ringkasan/perbarui', {}));
  if (!ringkasan) throw new GalatApi(GALAT_BENTUK);
  return ringkasan;
}
