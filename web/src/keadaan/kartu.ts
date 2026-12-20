import { BATAS } from '@kontrak/tipe';
import type { AduanBaru, Kanal, KartuAduan, Lokasi } from '@kontrak/tipe';
import { fotoSah, gabungIsian } from './bersihkan';

/**
 * Kartu aduan yang sedang disusun: satu tempat, dipakai layar Bicara, Ketik, dan Periksa.
 * Hanya hidup di ingatan halaman. Tidak pernah ditulis ke localStorage.
 */

export type NamaIsian = 'kategori' | 'lokasi' | 'cerita' | 'judul' | 'foto';

export interface Kelengkapan {
  terisi: number;
  dari: number;
  kurang: NamaIsian[];
}

type Pendengar = (kartu: KartuAduan, berubah: ReadonlySet<NamaIsian>) => void;

const KARTU_KOSONG: KartuAduan = { foto: [] };
const ISIAN_WAJIB: readonly NamaIsian[] = ['lokasi', 'cerita', 'kategori', 'judul'];

let kartu: KartuAduan = KARTU_KOSONG;
let kanal: Kanal = 'suara';
let daruratDilewati = false;
let mengirim = false;
const pendengar = new Set<Pendengar>();

const terisi = (k: KartuAduan, isian: NamaIsian): boolean => {
  switch (isian) {
    case 'kategori':
      return Boolean(k.kategori);
    case 'lokasi':
      return Boolean(k.lokasi);
    case 'cerita':
      return Boolean(k.detail);
    case 'judul':
      return Boolean(k.judul);
    case 'foto':
      return k.foto.length > 0;
  }
};

function bedaIsian(lama: KartuAduan, baru: KartuAduan): Set<NamaIsian> {
  const berubah = new Set<NamaIsian>();
  if (lama.kategori !== baru.kategori) berubah.add('kategori');
  if (lama.detail !== baru.detail) berubah.add('cerita');
  if (lama.judul !== baru.judul) berubah.add('judul');
  if (lama.foto.length !== baru.foto.length) berubah.add('foto');
  if (JSON.stringify(lama.lokasi ?? null) !== JSON.stringify(baru.lokasi ?? null) || lama.detail_alamat !== baru.detail_alamat) {
    berubah.add('lokasi');
  }
  return berubah;
}

function ganti(baru: KartuAduan): void {
  const berubah = bedaIsian(kartu, baru);
  kartu = baru;
  if (berubah.size === 0) return;
  pendengar.forEach((p) => p(kartu, berubah));
}

export function ambilKartu(): KartuAduan {
  return kartu;
}

/** Mengembalikan fungsi untuk berhenti mendengarkan. */
export function pantauKartu(p: Pendengar): () => void {
  pendengar.add(p);
  return () => {
    pendengar.delete(p);
  };
}

/** Isian dari model (panggilan isi_aduan) atau dari sesi Live (kejadian kartuBerubah). Selalu diperiksa ulang. */
export function terapkanIsian(masuk: Record<string, unknown>): void {
  ganti(gabungIsian(kartu, masuk));
}

export function setelLokasi(lokasi: Lokasi): void {
  terapkanIsian({ lokasi });
}

/** false bila foto ditolak: bukan JPEG, terlalu besar, atau sudah tiga foto. */
export function tambahFoto(dataUrl: string): boolean {
  if (!fotoSah(dataUrl) || kartu.foto.length >= BATAS.foto_per_aduan) return false;
  ganti({ ...kartu, foto: [...kartu.foto, dataUrl] });
  return true;
}

export function hapusFoto(urutan: number): void {
  const { nilai_foto: _taksiranLama, ...tanpaTaksiran } = kartu;
  ganti({ ...tanpaTaksiran, foto: kartu.foto.filter((_, i) => i !== urutan) });
}

export function kosongkanKartu(): void {
  daruratDilewati = false;
  ganti(KARTU_KOSONG);
}

/** Penanda satu pengiriman sedang berjalan, supaya membuka ulang layar Periksa tidak mengirim dua kali. */
export function sedangMengirim(): boolean {
  return mengirim;
}

export function setelMengirim(nilai: boolean): void {
  mengirim = nilai;
}

/** Hanya isian yang boleh diisi model lewat isi_aduan. Foto, dukungan, dan taksiran foto tidak pernah dari model. */
const ISIAN_MODEL = ['judul', 'detail', 'kategori', 'detail_alamat', 'kontak_pelapor', 'izin_kontak'] as const;

export function terapkanIsianModel(masuk: Record<string, unknown>, denganLokasi = false): void {
  const kunci: readonly string[] = denganLokasi ? [...ISIAN_MODEL, 'lokasi'] : ISIAN_MODEL;
  terapkanIsian(Object.fromEntries(Object.entries(masuk).filter(([nama]) => kunci.includes(nama))));
}

/** Setelah aduan tersusun: lewat Hasil foto (w05) bila ada foto, selain itu langsung Periksa. */
export function alamatSetelahSusun(k: KartuAduan = kartu): '/hasil-foto' | '/periksa' {
  return k.foto.length > 0 ? '/hasil-foto' : '/periksa';
}

export function kanalSekarang(): Kanal {
  return kanal;
}

export function setelKanal(baru: Kanal): void {
  kanal = baru;
}

/** Warga menekan "Bukan darurat, lanjut melapor": layar darurat tidak dimunculkan lagi untuk kartu ini. */
export function lewatiDarurat(): void {
  daruratDilewati = true;
}

export function perluLayarDarurat(k: KartuAduan = kartu): boolean {
  return k.darurat === true && !daruratDilewati;
}

export function kelengkapan(k: KartuAduan = kartu): Kelengkapan {
  const kurang = ISIAN_WAJIB.filter((isian) => !terisi(k, isian));
  return { terisi: ISIAN_WAJIB.length - kurang.length, dari: ISIAN_WAJIB.length, kurang };
}

/** Badan POST /api/aduan, atau undefined bila kartu belum lengkap. */
export function keAduanBaru(k: KartuAduan = kartu): AduanBaru | undefined {
  if (!k.judul || !k.detail || !k.kategori || !k.lokasi) return undefined;
  return {
    judul: k.judul,
    detail: k.detail,
    kategori: k.kategori,
    lokasi: k.lokasi,
    foto: k.foto,
    kanal,
    ...(k.detail_alamat ? { detail_alamat: k.detail_alamat } : {}),
    ...(k.dukung_id_kasus ? { dukung_id_kasus: k.dukung_id_kasus } : {}),
    ...(k.kontak_pelapor ? { kontak_pelapor: k.kontak_pelapor } : {}),
    ...(k.izin_kontak !== undefined ? { izin_kontak: k.izin_kontak } : {}),
  };
}
