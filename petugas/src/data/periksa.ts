/**
 * Pemeriksaan bentuk dokumen Firestore sebelum dipakai layar. Data luar tidak
 * dipercaya begitu saja: dokumen yang isian pokoknya salah bentuk dilewati,
 * supaya satu dokumen rusak tidak menjatuhkan seluruh dasbor.
 */
import { URUTAN_STATUS } from '@kontrak/tipe';
import type { Aduan, Bukti, HasilCek, Jejak, Kasus, Ringkasan, Status, Tingkat, Titik } from '@kontrak/tipe';

type Kamus = Record<string, unknown>;

const TINGKAT: readonly string[] = ['rendah', 'sedang', 'tinggi'];
const KEPUTUSAN: readonly string[] = ['menunggu', 'disetujui', 'ditolak'];

const kamus = (nilai: unknown): nilai is Kamus => typeof nilai === 'object' && nilai !== null && !Array.isArray(nilai);
const teks = (nilai: unknown): nilai is string => typeof nilai === 'string';
const angka = (nilai: unknown): nilai is number => typeof nilai === 'number' && Number.isFinite(nilai);
const teksAtau = (nilai: unknown, cadangan: string): string => (teks(nilai) ? nilai : cadangan);
const daftarTeks = (nilai: unknown): string[] => (Array.isArray(nilai) ? nilai.filter(teks) : []);
const status = (nilai: unknown): nilai is Status => teks(nilai) && (URUTAN_STATUS as string[]).includes(nilai);
const tingkat = (nilai: unknown): Tingkat | undefined =>
  teks(nilai) && TINGKAT.includes(nilai) ? (nilai as Tingkat) : undefined;

function titik(nilai: unknown): Titik | null {
  if (!kamus(nilai) || !angka(nilai.lintang) || !angka(nilai.bujur)) return null;
  return { lintang: nilai.lintang, bujur: nilai.bujur };
}

function waktuStatus(nilai: unknown): Kasus['waktu_status'] {
  if (!kamus(nilai)) return {};
  return URUTAN_STATUS.reduce<Kasus['waktu_status']>((hasil, tahap) => {
    const waktu = nilai[tahap];
    return teks(waktu) ? { ...hasil, [tahap]: waktu } : hasil;
  }, {});
}

export function sebagaiKasus(id: string, d: unknown): Kasus | null {
  if (!kamus(d) || !status(d.status) || !teks(d.kategori) || !angka(d.jumlah_pelapor)) return null;
  const posisi = titik(d.titik);
  if (!posisi) return null;
  return {
    id_kasus: teksAtau(d.id_kasus, id),
    status: d.status,
    kategori: d.kategori,
    judul_usulan: teksAtau(d.judul_usulan, ''),
    kategori_usulan: teksAtau(d.kategori_usulan, d.kategori),
    titik: posisi,
    geohash: teksAtau(d.geohash, ''),
    nama_jalan: teksAtau(d.nama_jalan, ''),
    kelurahan: teksAtau(d.kelurahan, ''),
    kecamatan: teksAtau(d.kecamatan, ''),
    di_luar_makassar: d.di_luar_makassar === true ? true : undefined,
    jumlah_pelapor: d.jumlah_pelapor,
    id_aduan: daftarTeks(d.id_aduan),
    tingkat_mendesak: tingkat(d.tingkat_mendesak),
    alasan_mendesak: teks(d.alasan_mendesak) ? d.alasan_mendesak : undefined,
    tingkat_kerusakan: tingkat(d.tingkat_kerusakan),
    foto: daftarTeks(d.foto),
    nomor_tiket_lontara: teks(d.nomor_tiket_lontara) ? d.nomor_tiket_lontara : undefined,
    tanpa_saran_agen: d.tanpa_saran_agen === true,
    waktu_dibuat: teksAtau(d.waktu_dibuat, ''),
    waktu_diubah: teksAtau(d.waktu_diubah, ''),
    waktu_status: waktuStatus(d.waktu_status),
  };
}

export function sebagaiAduan(id: string, d: unknown): Aduan | null {
  if (!kamus(d) || !teks(d.kode_lacak) || !teks(d.detail) || !kamus(d.lokasi)) return null;
  const posisi = titik(d.lokasi);
  if (!posisi) return null;
  const lokasi = d.lokasi;
  return {
    id_aduan: teksAtau(d.id_aduan, id),
    kode_lacak: d.kode_lacak,
    id_kasus: teks(d.id_kasus) ? d.id_kasus : null,
    judul: teksAtau(d.judul, ''),
    detail: d.detail,
    kategori: teksAtau(d.kategori, ''),
    detail_alamat: teksAtau(d.detail_alamat, ''),
    lokasi: {
      ...posisi,
      // Hanya 'gps' yang dianggap terverifikasi. Sumber lain atau yang tidak dikenal dibaca sebagai disebut warga,
      // supaya dasbor menandainya "Lokasi dari warga" alih-alih diam-diam menganggapnya GPS.
      sumber: lokasi.sumber === 'gps' || lokasi.sumber === 'foto' ? lokasi.sumber : 'disebut_warga',
      nama_jalan: teks(lokasi.nama_jalan) ? lokasi.nama_jalan : undefined,
      kelurahan: teks(lokasi.kelurahan) ? lokasi.kelurahan : undefined,
      kecamatan: teks(lokasi.kecamatan) ? lokasi.kecamatan : undefined,
    },
    geohash: teksAtau(d.geohash, ''),
    di_luar_makassar: d.di_luar_makassar === true ? true : undefined,
    foto: daftarTeks(d.foto),
    kanal: d.kanal === 'ketik' ? 'ketik' : 'suara',
    tingkat_kerusakan: tingkat(d.tingkat_kerusakan),
    kontak_pelapor: teks(d.kontak_pelapor) ? d.kontak_pelapor : undefined,
    kontak_rahasia: d.kontak_rahasia === true ? true : undefined,
    disamarkan: daftarTeks(d.disamarkan) as Aduan['disamarkan'],
    waktu: teksAtau(d.waktu, ''),
  };
}

export function sebagaiJejak(d: unknown): Jejak | null {
  if (!kamus(d) || !angka(d.urutan) || !teks(d.langkah)) return null;
  return {
    urutan: d.urutan,
    alat: teksAtau(d.alat, ''),
    langkah: d.langkah,
    ringkasan_masukan: teksAtau(d.ringkasan_masukan, ''),
    hasil: teksAtau(d.hasil, ''),
    alasan: teksAtau(d.alasan, ''),
    waktu: teksAtau(d.waktu, ''),
    lama_ms: angka(d.lama_ms) ? d.lama_ms : undefined,
  };
}

function hasilCek(nilai: unknown): HasilCek | null {
  if (!kamus(nilai) || typeof nilai.lulus !== 'boolean') return null;
  return { lulus: nilai.lulus, keterangan: teksAtau(nilai.keterangan, '') };
}

function cekBukti(nilai: unknown): Bukti['cek'] | null {
  if (!kamus(nilai)) return null;
  const lokasi = hasilCek(nilai.lokasi);
  const waktu = hasilCek(nilai.waktu);
  const mirip = hasilCek(nilai.kemiripan);
  if (!lokasi || !waktu || !kamus(nilai.lokasi)) return null;
  const jarak = nilai.lokasi.jarak_m;
  const skor = kamus(nilai.kemiripan) ? nilai.kemiripan.skor : undefined;
  return {
    lokasi: { ...lokasi, jarak_m: angka(jarak) ? jarak : 0 },
    waktu,
    kemiripan: mirip && angka(skor) ? { ...mirip, skor } : null,
  };
}

export function sebagaiBukti(id: string, d: unknown): Bukti | null {
  if (!kamus(d) || !teks(d.id_kasus) || !teks(d.foto)) return null;
  const posisi = titik(d.titik);
  const cek = cekBukti(d.cek);
  if (!posisi || !cek) return null;
  return {
    id_bukti: teksAtau(d.id_bukti, id),
    id_kasus: d.id_kasus,
    foto: d.foto,
    titik: posisi,
    waktu: teksAtau(d.waktu, ''),
    cek,
    keputusan: teks(d.keputusan) && KEPUTUSAN.includes(d.keputusan) ? (d.keputusan as Bukti['keputusan']) : 'menunggu',
  };
}

export function sebagaiRingkasan(d: unknown): Ringkasan | null {
  if (!kamus(d) || !teks(d.diperbarui) || !Array.isArray(d.butir)) return null;
  const butir = d.butir.flatMap((b: unknown) =>
    kamus(b) && teks(b.id_kasus) && teks(b.judul) ? [{ id_kasus: b.id_kasus, judul: b.judul, alasan: teksAtau(b.alasan, '') }] : [],
  );
  return { diperbarui: d.diperbarui, butir };
}

/** Membuang hasil null sambil menjaga tipe. */
export function tanpaKosong<T>(daftar: Array<T | null>): T[] {
  return daftar.filter((nilai): nilai is T => nilai !== null);
}
