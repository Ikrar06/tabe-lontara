/**
 * Bahan data contoh untuk mode tiruan. Semua karangan: tidak ada nama orang,
 * nomor, atau foto sungguhan. Bentuk akhirnya persis kontrak/tipe.ts.
 */
import type { JenisDataPribadi, Kanal, Kategori, Status, Tingkat } from '@kontrak/tipe';

export interface BahanAduan {
  kode: string;
  menitLalu: number;
  judul: string;
  detail: string;
  detailAlamat: string;
  kanal: Kanal;
  foto: number;
  kontak?: string;
  disamarkan?: JenisDataPribadi[];
}

export interface BahanKasus {
  id: string;
  status: Status;
  kategori: Kategori;
  judul: string;
  jalan: string;
  kelurahan: string;
  kecamatan: string;
  lintang: number;
  bujur: number;
  mendesak?: Tingkat;
  alasan?: string;
  kerusakan?: Tingkat;
  tanpaSaran?: boolean;
  aduan: BahanAduan[];
}

export const BAHAN_KASUS: BahanKasus[] = [
  {
    id: 'K-031', status: 'diterima', kategori: 'Jalan Bolong',
    judul: '4 warga melapor: jalan berlubang di Jl. Sultan Alauddin',
    jalan: 'Jl. Sultan Alauddin', kelurahan: 'Gunung Sari', kecamatan: 'Rappocini', lintang: -5.1611, bujur: 119.4362,
    mendesak: 'tinggi', alasan: 'Empat pelapor dalam dua jam dan ada pengendara yang hampir jatuh.', kerusakan: 'sedang',
    aduan: [
      { kode: 'TL-0157', menitLalu: 2, judul: 'Jalan berlubang di depan minimarket', detail: 'Ada lubang besar di jalan depan minimarket, kalau hujan tergenang. Tadi ada motor hampir jatuh di situ.', detailAlamat: 'Depan minimarket, sebelum lampu merah', kanal: 'suara', foto: 1 },
      { kode: 'TL-0152', menitLalu: 38, judul: 'Lubang di lajur kiri', detail: 'Lubangnya di lajur kiri, dalam. Tolong hubungi saya di [nomor HP] kalau perlu ditunjukkan tempatnya.', detailAlamat: 'Dekat halte, arah ke kampus', kanal: 'ketik', foto: 1, kontak: '0800 0000 0101', disamarkan: ['nomor HP'] },
      { kode: 'TL-0149', menitLalu: 74, judul: 'Jalan rusak dan tergenang', detail: 'Aspal terkelupas dan berlubang, airnya tidak surut sejak pagi.', detailAlamat: 'Seberang minimarket', kanal: 'suara', foto: 0 },
      { kode: 'TL-0141', menitLalu: 118, judul: 'Lubang jalan membahayakan motor', detail: 'Lubang ini tidak kelihatan kalau malam. Sudah dua hari belum ada tanda peringatan.', detailAlamat: 'Sebelum lampu merah', kanal: 'suara', foto: 1 },
    ],
  },
  {
    id: 'K-032', status: 'diperiksa', kategori: 'Lampu Jalan',
    judul: 'Lampu jalan mati di Jl. Veteran Selatan',
    jalan: 'Jl. Veteran Selatan', kelurahan: 'Maricaya Selatan', kecamatan: 'Mamajang', lintang: -5.1552, bujur: 119.4188,
    mendesak: 'sedang', alasan: 'Sudah seminggu padam dan ruas ini ramai pejalan kaki pada malam hari.',
    aduan: [
      { kode: 'TL-0156', menitLalu: 9, judul: 'Lampu jalan mati seminggu', detail: 'Lampu jalan mati sudah seminggu. Kalau malam gelap sekali, orang takut lewat.', detailAlamat: 'Dekat pasar, tiang ketiga dari simpang', kanal: 'ketik', foto: 1 },
    ],
  },
  {
    id: 'K-033', status: 'diterima', kategori: 'Drainase',
    judul: '3 warga melapor: got tersumbat di Jl. Abdullah Daeng Sirua',
    jalan: 'Jl. Abdullah Daeng Sirua', kelurahan: 'Panaikang', kecamatan: 'Panakkukang', lintang: -5.1445, bujur: 119.448,
    mendesak: 'tinggi', alasan: 'Tiga pelapor menyebut air got mulai masuk ke dua rumah.', kerusakan: 'tinggi',
    aduan: [
      { kode: 'TL-0155', menitLalu: 16, judul: 'Got meluap ke jalan', detail: 'Got di depan gang tersumbat sampah, airnya meluap ke jalan setiap hujan.', detailAlamat: 'Depan gang, samping bengkel', kanal: 'suara', foto: 1 },
      { kode: 'TL-0150', menitLalu: 61, judul: 'Air got masuk rumah', detail: 'Air got sudah masuk ke teras rumah sejak semalam. Baunya menyengat.', detailAlamat: 'Rumah kedua dari mulut gang', kanal: 'suara', foto: 1 },
      { kode: 'TL-0144', menitLalu: 140, judul: 'Saluran tersumbat', detail: 'Saluran air penuh sampah plastik dan lumpur.', detailAlamat: 'Depan gang', kanal: 'ketik', foto: 0 },
    ],
  },
  {
    id: 'K-034', status: 'diterima', kategori: 'Pohon Tumbang',
    judul: 'Pohon tumbang menutup jalan',
    jalan: 'Jl. Urip Sumoharjo', kelurahan: 'Karuwisi', kecamatan: 'Panakkukang', lintang: -5.138, bujur: 119.44,
    tanpaSaran: true,
    aduan: [
      { kode: 'TL-0154', menitLalu: 27, judul: 'Pohon tumbang menutup jalan', detail: 'Pohon besar tumbang dan menutup separuh jalan. Kendaraan bergantian lewat.', detailAlamat: 'Dekat jembatan penyeberangan', kanal: 'suara', foto: 0 },
    ],
  },
  {
    id: 'K-035', status: 'diperiksa', kategori: 'Sampah',
    judul: '2 warga melapor: sampah menumpuk di Jl. Terong',
    jalan: 'Jl. Terong', kelurahan: 'Wajo Baru', kecamatan: 'Bontoala', lintang: -5.129, bujur: 119.418,
    mendesak: 'sedang', alasan: 'Dua pelapor, tumpukan berada dekat pintu masuk pasar.', kerusakan: 'rendah',
    aduan: [
      { kode: 'TL-0153', menitLalu: 44, judul: 'Sampah menumpuk di pasar', detail: 'Sampah menumpuk di pinggir jalan dekat pintu pasar, sudah tiga hari tidak diangkut.', detailAlamat: 'Pintu masuk pasar sisi timur', kanal: 'suara', foto: 1 },
      { kode: 'TL-0146', menitLalu: 190, judul: 'Tumpukan sampah bau', detail: 'Tumpukan sampah makin tinggi dan mulai menutup trotoar.', detailAlamat: 'Samping pos parkir', kanal: 'ketik', foto: 0 },
    ],
  },
  {
    id: 'K-027', status: 'diteruskan', kategori: 'Lampu Jalan',
    judul: '2 warga melapor: lampu jalan padam di Jl. A. P. Pettarani',
    jalan: 'Jl. A. P. Pettarani', kelurahan: 'Buakana', kecamatan: 'Rappocini', lintang: -5.156, bujur: 119.437,
    mendesak: 'sedang', alasan: 'Dua pelapor, ruas depan ruko gelap pada malam hari.',
    aduan: [
      { kode: 'TL-0138', menitLalu: 60 * 26, judul: 'Lampu jalan padam di depan ruko', detail: 'Lampu jalan di depan deretan ruko padam, sudah beberapa malam.', detailAlamat: 'Depan ruko, sisi barat', kanal: 'suara', foto: 1 },
      { kode: 'TL-0135', menitLalu: 60 * 30, judul: 'Jalan gelap', detail: 'Tiang lampu ada tetapi tidak menyala.', detailAlamat: 'Depan ruko', kanal: 'ketik', foto: 0 },
    ],
  },
  {
    id: 'K-024', status: 'diteruskan', kategori: 'Drainase',
    judul: 'Got tersumbat di Jl. Toddopuli Raya',
    jalan: 'Jl. Toddopuli Raya', kelurahan: 'Borong', kecamatan: 'Manggala', lintang: -5.164, bujur: 119.456,
    mendesak: 'rendah', alasan: 'Satu pelapor, belum ada genangan di badan jalan.',
    aduan: [
      { kode: 'TL-0131', menitLalu: 60 * 40, judul: 'Got tersumbat di depan gang', detail: 'Got di depan gang penuh endapan, air mengalir lambat.', detailAlamat: 'Depan gang, dekat warung', kanal: 'suara', foto: 1 },
    ],
  },
  {
    id: 'K-019', status: 'selesai', kategori: 'Sampah',
    judul: 'Sampah menumpuk di trotoar Jl. Veteran Utara',
    jalan: 'Jl. Veteran Utara', kelurahan: 'Bara-Baraya', kecamatan: 'Makassar', lintang: -5.14, bujur: 119.42,
    mendesak: 'rendah', alasan: 'Satu pelapor, tumpukan kecil di trotoar.',
    aduan: [
      { kode: 'TL-0122', menitLalu: 60 * 70, judul: 'Sampah menumpuk di trotoar', detail: 'Ada tumpukan sampah di trotoar, pejalan kaki harus turun ke jalan.', detailAlamat: 'Depan toko bangunan', kanal: 'ketik', foto: 1 },
    ],
  },
];

export interface BahanBukti {
  id: string;
  idKasus: string;
  menitLalu: number;
  jarak: number;
  lokasiLulus: boolean;
  kemiripan: { lulus: boolean; skor: number; keterangan: string } | null;
  keputusan: 'menunggu' | 'disetujui' | 'ditolak';
}

export const BAHAN_BUKTI: BahanBukti[] = [
  { id: 'b_27a', idKasus: 'K-027', menitLalu: 35, jarak: 8, lokasiLulus: true, kemiripan: { lulus: true, skor: 0.86, keterangan: 'Tiang dan deretan ruko sama, lampu kini menyala' }, keputusan: 'menunggu' },
  { id: 'b_24a', idKasus: 'K-024', menitLalu: 95, jarak: 120, lokasiLulus: false, kemiripan: null, keputusan: 'menunggu' },
  { id: 'b_19a', idKasus: 'K-019', menitLalu: 60 * 20, jarak: 11, lokasiLulus: true, kemiripan: { lulus: true, skor: 0.79, keterangan: 'Trotoar yang sama, tumpukan sudah tidak ada' }, keputusan: 'disetujui' },
];
