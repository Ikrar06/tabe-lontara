/**
 * Jawaban tiruan untuk petugas/src/api.ts: bentuk sama dengan kontrak/api.md,
 * jeda 300 sampai 800 ms, dan simpanan tiruan ikut diubah supaya layar
 * berubah seketika seperti saat Firestore sungguhan memberi kabar.
 */
import daftarKategori from '@data/kategori-lontara.json';
import { BATAS } from '@kontrak/tipe';
import type { Aduan, HasilTeruskan, Kasus, PaketLontara, Ringkasan, Status } from '@kontrak/tipe';
import type { CaraTeruskan, HasilStatus, KeputusanBukti, StatusManual, UbahanTeruskan } from '../api';
import { GalatApi } from '../utilitas/galat';
import { isoWita } from '../utilitas/waktu';
import { susunRingkasan } from './contoh';
import type { KeadaanTiruan } from './contoh';
import { bacaTiruan, ubahTiruan } from './simpanan-tiruan';

const jeda = (): Promise<void> => new Promise((selesai) => window.setTimeout(selesai, 300 + Math.random() * 500));
const kini = (): string => isoWita(new Date());

function cariKasus(idKasus: string): Kasus {
  const kasus = bacaTiruan().kasus.find((k) => k.id_kasus === idKasus);
  if (!kasus) throw new GalatApi({ kode: 'tidak_ditemukan', pesan: 'Kasus tidak ditemukan. Mungkin sudah dipisah atau dihapus.' });
  return kasus;
}

function gantiKasus(keadaan: KeadaanTiruan, baru: Kasus): KeadaanTiruan {
  return { ...keadaan, kasus: keadaan.kasus.map((k) => (k.id_kasus === baru.id_kasus ? baru : k)) };
}

function setelStatus(idKasus: string, status: Status): HasilStatus {
  const kasus = cariKasus(idKasus);
  const waktu = kini();
  const baru: Kasus = { ...kasus, status, waktu_diubah: waktu, waktu_status: { ...kasus.waktu_status, [status]: waktu } };
  ubahTiruan((keadaan) => gantiKasus(keadaan, baru));
  return { id_kasus: idKasus, status, waktu };
}

export async function ubahStatus(idKasus: string, status: StatusManual, _pesan?: string): Promise<HasilStatus> {
  await jeda();
  if ((status as Status) === 'diteruskan') {
    throw new GalatApi({ kode: 'masukan_tidak_sah', pesan: 'Status Diteruskan disetel lewat tombol Teruskan ke Lontara+.' });
  }
  return setelStatus(idKasus, status);
}

/** Kode 22 karakter (128 bit) seperti buatan server; di mode tiruan hanya untuk bentuk tautan. */
function kodeAcak(): string {
  const huruf = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(22)), (n) => huruf[n % huruf.length]).join('');
}

function susunPaket(kasus: Kasus, aduan: Aduan[], ubahan: UbahanTeruskan, tautan: string): PaketLontara {
  const cerita = aduan.map((a) => a.detail).join(' ');
  const ekor = ` Bukti penanganan: ${tautan}`;
  const kepala = kasus.alasan_mendesak ? `${kasus.alasan_mendesak} ` : '';
  const patokan = aduan[0]?.detail_alamat ?? '';
  return {
    judul: (ubahan.judul ?? kasus.judul_usulan).slice(0, BATAS.judul),
    detail: `${(kepala + cerita).slice(0, BATAS.detail - ekor.length)}${ekor}`,
    kategori: ubahan.kategori ?? kasus.kategori_usulan,
    detail_alamat: [kasus.nama_jalan, patokan, `Kel. ${kasus.kelurahan}`, `Kec. ${kasus.kecamatan}`]
      .filter((bagian) => bagian !== '')
      .join(', ')
      .slice(0, BATAS.detail_alamat),
    cari_alamat: `${kasus.nama_jalan.replace(/^Jl\.\s*/, 'Jalan ')} ${kasus.kelurahan} Makassar`,
    pilih_saran: kasus.nama_jalan.replace(/^Jl\.\s*/, 'Jalan '),
    titik: kasus.titik,
    foto: kasus.foto.map((_alamat, i) => ({
      url: `${window.location.origin}/contoh-foto/${kasus.id_kasus.toLowerCase()}-${i + 1}.jpg`,
      nama: `${kasus.id_kasus.toLowerCase()}-${i + 1}.jpg`,
    })),
  };
}

export async function teruskan(idKasus: string, ubahan: UbahanTeruskan): Promise<HasilTeruskan> {
  await jeda();
  const kasus = cariKasus(idKasus);
  if (ubahan.kategori !== undefined && !daftarKategori.kategori.includes(ubahan.kategori)) {
    throw new GalatApi({ kode: 'kategori_tidak_dikenal', pesan: 'Kategori aduan tidak dikenali. Coba pilih ulang.' });
  }
  if (ubahan.judul !== undefined && (ubahan.judul.trim() === '' || ubahan.judul.length > BATAS.judul)) {
    throw new GalatApi({ kode: 'teks_terlalu_panjang', pesan: `Judul harus diisi dan paling panjang ${BATAS.judul} karakter.` });
  }
  const tautan = `${window.location.origin}/bukti/${kodeAcak()}`;
  const aduan = bacaTiruan().aduan.filter((a) => a.id_kasus === idKasus);
  return { paket: susunPaket(kasus, aduan, ubahan, tautan), tautan_bukti: tautan };
}

export async function tandaiDiteruskan(idKasus: string, _cara: CaraTeruskan): Promise<HasilStatus> {
  await jeda();
  return setelStatus(idKasus, 'diteruskan');
}

function idKasusBaru(kasus: Kasus[]): string {
  const terbesar = Math.max(0, ...kasus.map((k) => Number(k.id_kasus.replace(/\D/g, '')) || 0));
  return `K-${String(terbesar + 1).padStart(3, '0')}`;
}

export async function pisahAduan(idKasus: string, idAduan: string): Promise<{ id_kasus_baru: string }> {
  await jeda();
  const asal = cariKasus(idKasus);
  const aduan = bacaTiruan().aduan.find((a) => a.id_aduan === idAduan && a.id_kasus === idKasus);
  if (!aduan || asal.id_aduan.length < 2) {
    throw new GalatApi({ kode: 'masukan_tidak_sah', pesan: 'Aduan ini tidak bisa dipisahkan dari kasusnya.' });
  }
  const waktu = kini();
  const idBaru = idKasusBaru(bacaTiruan().kasus);
  const sisa: Kasus = {
    ...asal,
    id_aduan: asal.id_aduan.filter((isi) => isi !== idAduan),
    jumlah_pelapor: asal.jumlah_pelapor - 1,
    foto: asal.foto.filter((f) => !aduan.foto.includes(f)),
    waktu_diubah: waktu,
  };
  const baru: Kasus = {
    ...asal,
    id_kasus: idBaru,
    status: 'diterima',
    judul_usulan: aduan.judul,
    jumlah_pelapor: 1,
    id_aduan: [idAduan],
    foto: aduan.foto,
    tanpa_saran_agen: true,
    tingkat_mendesak: undefined,
    alasan_mendesak: undefined,
    waktu_dibuat: waktu,
    waktu_diubah: waktu,
    waktu_status: { diterima: waktu },
  };
  ubahTiruan((keadaan) => ({
    ...gantiKasus(keadaan, sisa),
    kasus: [...gantiKasus(keadaan, sisa).kasus, baru],
    aduan: keadaan.aduan.map((a) => (a.id_aduan === idAduan ? { ...a, id_kasus: idBaru } : a)),
  }));
  return { id_kasus_baru: idBaru };
}

export async function putuskanBukti(idBukti: string, keputusan: KeputusanBukti): Promise<void> {
  await jeda();
  if (!bacaTiruan().bukti.some((b) => b.id_bukti === idBukti)) {
    throw new GalatApi({ kode: 'tidak_ditemukan', pesan: 'Bukti tidak ditemukan.' });
  }
  ubahTiruan((keadaan) => ({
    ...keadaan,
    bukti: keadaan.bukti.map((b) => (b.id_bukti === idBukti ? { ...b, keputusan } : b)),
  }));
}

export async function perbaruiRingkasan(): Promise<Ringkasan> {
  await jeda();
  const ringkasan = susunRingkasan(bacaTiruan().kasus, Date.now());
  ubahTiruan((keadaan) => ({ ...keadaan, ringkasan }));
  return ringkasan;
}
