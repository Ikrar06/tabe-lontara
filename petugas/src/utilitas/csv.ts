import { LABEL_STATUS } from '@kontrak/tipe';
import type { Kasus, Tingkat, Waktu } from '@kontrak/tipe';

/**
 * Ekspor daftar kasus ke CSV (Lapis C, C8). Hanya isian kasus: tanpa kontak pelapor, foto, cerita warga,
 * atau koordinat. Pemisah titik koma dan BOM UTF-8 supaya Excel berbahasa Indonesia membuka kolomnya
 * dengan benar; Google Sheets mengenali pemisahnya sendiri.
 */

const PEMISAH = ';';
const BOM = '\uFEFF';
/** Sel yang diawali tanda ini bisa dibaca spreadsheet sebagai rumus (injeksi CSV, OWASP). */
const AWAL_RUMUS = /^[=+\-@\t\r]/;

const LABEL_TINGKAT: Record<Tingkat, string> = { rendah: 'Rendah', sedang: 'Sedang', tinggi: 'Tinggi' };

const formatWaktu = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Makassar',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** "2026-12-20 14:05" dalam WITA, atau kosong bila waktu tidak sah. Urutan ini bisa diurutkan di spreadsheet. */
export function waktuCsv(waktu: Waktu | undefined): string {
  if (!waktu) return '';
  const tanggal = new Date(waktu);
  return Number.isNaN(tanggal.getTime()) ? '' : formatWaktu.format(tanggal);
}

/** Satu sel: rumus dinetralkan dengan apostrof, lalu dikutip dengan tanda kutip ganda yang digandakan. */
export function selCsv(nilai: string | number): string {
  const teks = String(nilai).replace(/\r\n?/g, '\n');
  const aman = AWAL_RUMUS.test(teks) ? `'${teks}` : teks;
  return `"${aman.replace(/"/g, '""')}"`;
}

interface Kolom {
  readonly judul: string;
  readonly isi: (kasus: Kasus) => string | number;
}

const KOLOM: readonly Kolom[] = [
  { judul: 'Nomor kasus', isi: (k) => k.id_kasus },
  { judul: 'Status', isi: (k) => LABEL_STATUS[k.status] ?? k.status },
  { judul: 'Kategori', isi: (k) => k.kategori },
  { judul: 'Judul', isi: (k) => k.judul_usulan },
  { judul: 'Nama jalan', isi: (k) => k.nama_jalan },
  { judul: 'Kelurahan', isi: (k) => k.kelurahan },
  { judul: 'Kecamatan', isi: (k) => k.kecamatan },
  { judul: 'Jumlah pelapor', isi: (k) => k.jumlah_pelapor },
  { judul: 'Mendesak (perkiraan AI)', isi: (k) => (k.tingkat_mendesak ? LABEL_TINGKAT[k.tingkat_mendesak] : '') },
  { judul: 'Nomor tiket Lontara+', isi: (k) => k.nomor_tiket_lontara ?? '' },
  { judul: 'Masuk (WITA)', isi: (k) => waktuCsv(k.waktu_dibuat) },
  { judul: 'Terakhir diubah (WITA)', isi: (k) => waktuCsv(k.waktu_diubah) },
];

/** Teks CSV lengkap (dengan BOM) untuk daftar kasus, satu baris per kasus. */
export function susunCsvKasus(daftar: readonly Kasus[]): string {
  const baris = [KOLOM.map((k) => selCsv(k.judul)), ...daftar.map((kasus) => KOLOM.map((k) => selCsv(k.isi(kasus))))];
  return BOM + baris.map((sel) => sel.join(PEMISAH)).join('\r\n') + '\r\n';
}

/** Nama berkas seperti "tabe-kasus-2026-12-20-1405.csv" (WITA). */
export function namaBerkasCsv(kini: Date = new Date()): string {
  const cap = formatWaktu.format(kini).replace(/[^0-9]/g, '');
  return `tabe-kasus-${cap.slice(0, 4)}-${cap.slice(4, 6)}-${cap.slice(6, 8)}-${cap.slice(8, 12)}.csv`;
}

/** Unduh teks CSV sebagai berkas lewat tautan sementara; alamat blob dilepas sesudahnya. */
export function unduhCsv(teks: string, namaBerkas: string): void {
  const alamat = URL.createObjectURL(new Blob([teks], { type: 'text/csv;charset=utf-8' }));
  const tautan = document.createElement('a');
  tautan.href = alamat;
  tautan.download = namaBerkas;
  tautan.rel = 'noopener';
  document.body.append(tautan);
  tautan.click();
  tautan.remove();
  window.setTimeout(() => URL.revokeObjectURL(alamat), 0);
}
