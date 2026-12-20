import type {
  AcuanBukti,
  AduanBaru,
  AduanDiterima,
  Bukti,
  BuktiBaru,
  FotoLacak,
  HasilLokasi,
  JawabanPercakapan,
  Kategori,
  KasusSekitar,
  NilaiFoto,
  PanggilanFungsi,
  PermintaanPercakapan,
  Titik,
  TokenLive,
} from '@kontrak/tipe';
import { isoWita } from '../alat/waktu';
import { GalatApi } from '../api';
import { tambahJejakTiruan, tulisLacakTiruan } from './lacak-tiruan';

/**
 * Jawaban tiruan untuk tiap alamat API, bentuknya sama dengan contoh di kontrak/api.md.
 * Hanya termuat bila VITE_API_TIRUAN=1. Tidak ada jaringan, tidak ada data sungguhan.
 */

const jeda = (ms: number): Promise<void> => new Promise((selesai) => setTimeout(selesai, ms));
const jedaAcak = (): Promise<void> => jeda(300 + Math.random() * 500);

/** Meniru sambungan terputus saat browser sedang luring, supaya pita galat bisa dicoba. */
function pastikanDaring(): void {
  if (!navigator.onLine) {
    throw new GalatApi({ kode: 'galat_server', pesan: 'Sambungan terputus. Periksa internet Anda, lalu coba lagi.' }, 0);
  }
}

const TEMPAT: readonly HasilLokasi[] = [
  { lintang: -5.1611, bujur: 119.4362, nama_jalan: 'Jl. Sultan Alauddin', kelurahan: 'Gunung Sari', kecamatan: 'Rappocini', di_makassar: true },
  { lintang: -5.1552, bujur: 119.4188, nama_jalan: 'Jl. Veteran Selatan', kelurahan: 'Maricaya Selatan', kecamatan: 'Mamajang', di_makassar: true },
  { lintang: -5.1405, bujur: 119.4521, nama_jalan: 'Jl. Abdullah Daeng Sirua', kelurahan: 'Panaikang', kecamatan: 'Panakkukang', di_makassar: true },
];
const TEMPAT_BAWAAN = TEMPAT[0] as HasilLokasi;

const diMakassar = (t: Titik): boolean => t.lintang > -5.25 && t.lintang < -5.05 && t.bujur > 119.35 && t.bujur < 119.55;

export async function mintaTokenLive(): Promise<TokenLive> {
  await jedaAcak();
  pastikanDaring();
  return { token: 'auth_tokens/tiruan', model: 'tiruan', berlaku_sampai: isoWita(new Date(Date.now() + 600_000)) };
}

export async function lokasiBalik(titik: Titik): Promise<HasilLokasi> {
  await jedaAcak();
  pastikanDaring();
  return { ...TEMPAT_BAWAAN, lintang: titik.lintang, bujur: titik.bujur, di_makassar: diMakassar(titik) };
}

export async function cariLokasi(alamat: string): Promise<HasilLokasi[]> {
  await jedaAcak();
  pastikanDaring();
  const cari = alamat.toLowerCase();
  return TEMPAT.filter((t) => {
    const inti = t.nama_jalan.toLowerCase().replace('jl. ', '');
    return cari.includes(inti) || inti.split(' ').some((kata) => kata.length > 4 && cari.includes(kata));
  });
}

export async function kirimAduan(aduan: AduanBaru): Promise<AduanDiterima> {
  await jeda(700);
  pastikanDaring();
  const acak = crypto.getRandomValues(new Uint16Array(1))[0] ?? 0;
  const kode_lacak = `TL-${String(1000 + (acak % 9000))}`;
  const waktu = isoWita();
  tulisLacakTiruan({
    kode_lacak,
    status: 'diterima',
    kategori: aduan.kategori,
    judul: aduan.judul,
    nama_jalan: aduan.lokasi.nama_jalan ?? '',
    jumlah_pelapor: 1,
    waktu_status: { diterima: waktu },
    ringkasan_jejak: [],
    ...(aduan.foto[0] ? { foto_sebelum: aduan.foto[0] } : {}),
  });
  const wilayah = [aduan.lokasi.kelurahan && `Kel. ${aduan.lokasi.kelurahan}`, aduan.lokasi.kecamatan && `Kec. ${aduan.lokasi.kecamatan}`].filter(Boolean).join(', ');
  const langkah = [
    `Memilih kategori ${aduan.kategori} dari daftar kategori Lontara+`,
    wilayah ? `Mengisi ${wilayah} dari titik lokasi` : 'Menentukan wilayah dari titik lokasi',
    'Belum ada laporan serupa di sekitar titik ini',
    'Menilai urgensi sedang karena mengganggu banyak orang',
  ];
  langkah.forEach((baris, i) => setTimeout(() => tambahJejakTiruan(kode_lacak, baris), 1200 * (i + 1)));
  return { id_aduan: `a_${kode_lacak.slice(3)}`, kode_lacak, waktu };
}

interface Aturan {
  kata: RegExp;
  kategori: Kategori;
  judul: string;
}

const ATURAN_KATEGORI: readonly Aturan[] = [
  { kata: /kebakaran|terbakar/i, kategori: 'Kebakaran', judul: 'Kebakaran' },
  { kata: /lampu/i, kategori: 'Lampu Jalan', judul: 'Lampu jalan mati' },
  { kata: /lubang|bolong/i, kategori: 'Jalan Bolong', judul: 'Jalan berlubang' },
  { kata: /sampah/i, kategori: 'Sampah', judul: 'Sampah menumpuk' },
  { kata: /got|selokan|drainase|tersumbat/i, kategori: 'Drainase', judul: 'Saluran air tersumbat' },
  { kata: /banjir|tergenang/i, kategori: 'Banjir', judul: 'Genangan air' },
  { kata: /pohon/i, kategori: 'Pohon Tumbang', judul: 'Pohon tumbang' },
];

const kalimatAwal = (teks: string): string => teks.charAt(0).toUpperCase() + teks.slice(1);

export async function percakapan(permintaan: PermintaanPercakapan): Promise<JawabanPercakapan> {
  await jedaAcak();
  pastikanDaring();
  const ucapan = [...permintaan.riwayat].reverse().find((p) => p.peran === 'warga')?.teks ?? '';
  const kartu = permintaan.kartu;
  const panggilan: PanggilanFungsi[] = [];
  const awalan = /\[(NIK|nomor HP|email|nomor rekening|kata sandi atau kode)\]/.test(ucapan)
    ? 'Data seperti itu tidak perlu disebutkan, ya. Aduan tetap bisa diproses tanpa itu. '
    : '';
  const aturan = ATURAN_KATEGORI.find((a) => a.kata.test(ucapan));
  if (aturan) {
    panggilan.push({ nama: 'isi_aduan', argumen: { kategori: aturan.kategori, judul: aturan.judul, detail: kalimatAwal(ucapan) } });
    if (aturan.kategori === 'Kebakaran') {
      return { jawaban: 'Ini terdengar darurat. Segera hubungi Call Center 112 sekarang.', panggilan };
    }
  }
  const sebutJalan = /\b(?:jalan|jl\.?)\s+[a-z]/i.test(ucapan);
  if (sebutJalan) panggilan.push({ nama: 'cari_lokasi', argumen: { alamat: ucapan } });
  const adaLokasi = Boolean(kartu.lokasi) || sebutJalan;
  const adaCerita = Boolean(kartu.detail) || Boolean(aturan);
  if (!adaCerita) return { jawaban: `${awalan}Baik. Ceritakan saja, apa masalahnya?`, panggilan };
  if (!adaLokasi) return { jawaban: `${awalan}Saya catat. Di jalan apa lokasinya, atau ada patokan di dekatnya?`, panggilan };
  if (sebutJalan) return { jawaban: `${awalan}Sebentar, saya cari lokasinya.`, panggilan };
  if (!aturan && kartu.detail && !kartu.detail_alamat) {
    panggilan.push({ nama: 'isi_aduan', argumen: { detail_alamat: kalimatAwal(ucapan) } });
  }
  return { jawaban: `${awalan}Sudah saya catat. Silakan periksa ringkasannya, sudah benar?`, panggilan };
}

export async function nilaiFoto(_foto: string): Promise<NilaiFoto> {
  await jeda(900);
  pastikanDaring();
  return { kategori: 'Jalan Bolong', tingkat_kerusakan: 'sedang', alasan: 'Lubang selebar roda motor di tengah lajur.' };
}

export async function kasusSekitar(_titik: Titik, kategori: Kategori): Promise<KasusSekitar[]> {
  await jedaAcak();
  pastikanDaring();
  if (kategori !== 'Jalan Bolong') return [];
  return [{ id_kasus: 'K-031', judul: 'Jalan berlubang di Jl. Sultan Alauddin', status: 'diperiksa', jumlah_pelapor: 3, jarak_m: 42 }];
}

/** Mode tiruan: tanpa foto sungguhan, jadi kotak Sesudah menampilkan tempat kosong. */
export async function fotoLacak(_kode: string): Promise<FotoLacak> {
  await jedaAcak();
  pastikanDaring();
  return { foto_sesudah: null, berlaku_sampai: null };
}

const buktiTerpakai = new Set<string>();

export async function acuanBukti(kode: string): Promise<AcuanBukti> {
  await jedaAcak();
  pastikanDaring();
  if (kode.length < 6) throw new GalatApi({ kode: 'tidak_ditemukan', pesan: 'Tautan bukti tidak ditemukan. Periksa kembali tautannya.' }, 404);
  return {
    judul: 'Jalan berlubang di Jl. Sultan Alauddin',
    kategori: 'Jalan Bolong',
    nama_jalan: 'Jl. Sultan Alauddin',
    foto_acuan: [],
    status_tautan: buktiTerpakai.has(kode) ? 'sudah_dipakai' : 'aktif',
  };
}

export async function kirimBukti(kode: string, bukti: BuktiBaru): Promise<Bukti> {
  await jeda(900);
  pastikanDaring();
  if (buktiTerpakai.has(kode)) {
    throw new GalatApi({ kode: 'tautan_tidak_aktif', pesan: 'Tautan ini sudah dipakai untuk mengirim bukti.' }, 410);
  }
  buktiTerpakai.add(kode);
  return {
    id_bukti: 'b_22x',
    id_kasus: 'K-031',
    foto: bukti.foto,
    titik: { lintang: bukti.lintang, bujur: bukti.bujur },
    waktu: isoWita(),
    cek: {
      lokasi: { lulus: true, jarak_m: 14, keterangan: '14 m dari titik aduan' },
      waktu: { lulus: true, keterangan: 'Diambil setelah aduan diteruskan' },
      kemiripan: null,
    },
    keputusan: 'menunggu',
  };
}
