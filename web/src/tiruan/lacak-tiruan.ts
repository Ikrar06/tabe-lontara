import type { Lacak } from '@kontrak/tipe';
import { isoWita } from '../alat/waktu';
import type { PenanganLacak } from '../lacak';
import { adaDiAduanSaya } from '../simpan/aduan-saya';

/**
 * Dokumen lacak tiruan di ingatan halaman, untuk mencoba layar tanpa Firestore.
 * Hanya termuat bila VITE_API_TIRUAN=1; build staging dan produksi menolak sakelar itu.
 */

const MENIT = 60_000;
const JAM = 60 * MENIT;
const lalu = (ms: number): string => isoWita(new Date(Date.now() - ms));

const AWAL: readonly Lacak[] = [
  {
    kode_lacak: 'TL-0418',
    status: 'diterima',
    kategori: 'Jalan Bolong',
    judul: 'Jalan berlubang dan tergenang depan minimarket',
    nama_jalan: 'Jl. Sultan Alauddin',
    jumlah_pelapor: 4,
    waktu_status: { diterima: lalu(2 * MENIT) },
    ringkasan_jejak: [
      'Memilih kategori Jalan Bolong dari daftar kategori Lontara+',
      'Mengisi Kel. Gunung Sari, Kec. Rappocini dari titik lokasi',
      'Menggabungkan 4 laporan dari titik yang sama',
      'Menilai urgensi tinggi karena ada pengendara hampir jatuh',
    ],
  },
  {
    kode_lacak: 'TL-0415',
    status: 'diperiksa',
    kategori: 'Drainase',
    judul: 'Got tersumbat di lorong Jl. Abdullah Daeng Sirua',
    nama_jalan: 'Jl. Abdullah Daeng Sirua',
    jumlah_pelapor: 1,
    waktu_status: { diterima: lalu(3 * JAM), diperiksa: lalu(10 * MENIT) },
    ringkasan_jejak: ['Memilih kategori Drainase', 'Mengisi Kel. Panaikang, Kec. Panakkukang', 'Belum ada laporan serupa di sekitar'],
  },
  {
    kode_lacak: 'TL-0157',
    status: 'selesai',
    kategori: 'Lampu Jalan',
    judul: 'Lampu jalan mati di Jl. Veteran Selatan',
    nama_jalan: 'Jl. Veteran Selatan',
    jumlah_pelapor: 5,
    waktu_status: { diterima: lalu(53 * JAM), diperiksa: lalu(50 * JAM), diteruskan: lalu(48 * JAM), selesai: lalu(30 * MENIT) },
    ringkasan_jejak: ['Memilih kategori Lampu Jalan', 'Menggabungkan 5 laporan dari titik yang sama'],
    kabar_selesai: {
      pesan: 'Lampu jalan sudah diganti petugas lapangan dan menyala kembali.',
      waktu: lalu(30 * MENIT),
      ada_foto_sesudah: true,
      cek_bukti: {
        lokasi: { lulus: true, keterangan: 'Diambil 35 m dari titik aduan', jarak_m: 35 },
        waktu: { lulus: true, keterangan: 'Diambil setelah aduan masuk' },
        kemiripan: { lulus: true, keterangan: 'Tiang dan lampu yang sama dengan foto warga', skor: 0.82 },
      },
    },
  },
];

const simpanan = new Map<string, Lacak>(AWAL.map((l) => [l.kode_lacak, l]));
const pendengar = new Map<string, Set<PenanganLacak>>();

function kabari(kode: string): void {
  const lacak = simpanan.get(kode);
  if (!lacak) return;
  pendengar.get(kode)?.forEach((p) => p({ jenis: 'ada', lacak }));
}

export function tulisLacakTiruan(lacak: Lacak): void {
  simpanan.set(lacak.kode_lacak, lacak);
  kabari(lacak.kode_lacak);
}

/** Menambah satu baris ringkasan jejak, seperti agen pengolah yang bekerja di latar. */
export function tambahJejakTiruan(kode: string, baris: string): void {
  const lama = simpanan.get(kode);
  if (!lama) return;
  tulisLacakTiruan({ ...lama, ringkasan_jejak: [...lama.ringkasan_jejak, baris] });
}

/** Kode yang tersimpan di HP ini tetapi hilang dari ingatan (halaman dimuat ulang) tetap bisa dilihat. */
function pulihkan(kode: string): Lacak | undefined {
  if (!adaDiAduanSaya(kode)) return undefined;
  const lacak: Lacak = {
    kode_lacak: kode,
    status: 'diterima',
    kategori: 'Lampu Jalan',
    judul: 'Aduan contoh dari HP ini',
    nama_jalan: 'Jl. Sultan Alauddin',
    jumlah_pelapor: 1,
    waktu_status: { diterima: isoWita() },
    ringkasan_jejak: ['Memilih kategori Lampu Jalan', 'Belum ada laporan serupa di sekitar'],
  };
  simpanan.set(kode, lacak);
  return lacak;
}

export function pantauLacakTiruan(kode: string, penangan: PenanganLacak): () => void {
  const kelompok = pendengar.get(kode) ?? new Set<PenanganLacak>();
  kelompok.add(penangan);
  pendengar.set(kode, kelompok);
  const jeda = setTimeout(() => {
    const lacak = simpanan.get(kode) ?? pulihkan(kode);
    penangan(lacak ? { jenis: 'ada', lacak } : { jenis: 'tidak_ada' });
  }, 350);
  return () => {
    clearTimeout(jeda);
    kelompok.delete(penangan);
  };
}
