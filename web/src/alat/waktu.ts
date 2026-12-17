/**
 * Waktu di layar selalu WITA (DESIGN.md): "20 Des, 14.05", "5 menit lalu".
 * Berkas ini tanpa impor supaya bisa diuji dengan `node --test`.
 */

const ZONA = 'Asia/Makassar';
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'] as const;
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;
const MENIT = 60_000;
const JAM = 60 * MENIT;
const SEHARI = 24 * JAM;
const GESER_WITA = 8 * JAM;

interface Bagian {
  tahun: number;
  bulan: number;
  tanggal: number;
  jam: number;
  menit: number;
  detik: number;
  hari: number;
}

const duaAngka = (n: number): string => String(n).padStart(2, '0');

/** Memecah waktu menjadi bagian-bagian menurut jam WITA, tanpa bergantung zona perangkat. */
function bagianWita(waktu: Date): Bagian {
  const geser = new Date(waktu.getTime() + GESER_WITA);
  return {
    tahun: geser.getUTCFullYear(),
    bulan: geser.getUTCMonth(),
    tanggal: geser.getUTCDate(),
    jam: geser.getUTCHours(),
    menit: geser.getUTCMinutes(),
    detik: geser.getUTCSeconds(),
    hari: geser.getUTCDay(),
  };
}

function uraikan(iso: string): Date | undefined {
  const waktu = new Date(iso);
  return Number.isNaN(waktu.getTime()) ? undefined : waktu;
}

/** ISO 8601 berzona WITA, misalnya "2026-12-20T14:05:00+08:00". */
export function isoWita(waktu: Date = new Date()): string {
  const b = bagianWita(waktu);
  return `${b.tahun}-${duaAngka(b.bulan + 1)}-${duaAngka(b.tanggal)}T${duaAngka(b.jam)}:${duaAngka(b.menit)}:${duaAngka(b.detik)}+08:00`;
}

/** "14.05" */
export function jamMenit(iso: string): string {
  const waktu = uraikan(iso);
  if (!waktu) return '';
  const b = bagianWita(waktu);
  return `${duaAngka(b.jam)}.${duaAngka(b.menit)}`;
}

/** "20 Des, 14.05" */
export function tanggalJam(iso: string): string {
  const waktu = uraikan(iso);
  if (!waktu) return '';
  const b = bagianWita(waktu);
  return `${b.tanggal} ${BULAN[b.bulan]}, ${duaAngka(b.jam)}.${duaAngka(b.menit)}`;
}

/** "Sabtu, 12 Des 2026, 12.08 WITA" */
export function tanggalLengkap(iso: string): string {
  const waktu = uraikan(iso);
  if (!waktu) return '';
  const b = bagianWita(waktu);
  return `${HARI[b.hari]}, ${b.tanggal} ${BULAN[b.bulan]} ${b.tahun}, ${duaAngka(b.jam)}.${duaAngka(b.menit)} WITA`;
}

/** "Baru saja", "5 menit lalu", "2 jam lalu", lalu tanggal. */
export function jarakWaktu(iso: string, kini: Date = new Date()): string {
  const waktu = uraikan(iso);
  if (!waktu) return '';
  const selisih = kini.getTime() - waktu.getTime();
  if (selisih < MENIT) return 'Baru saja';
  if (selisih < JAM) return `${Math.floor(selisih / MENIT)} menit lalu`;
  if (selisih < SEHARI) return `${Math.floor(selisih / JAM)} jam lalu`;
  return tanggalJam(iso);
}

/** Lama antara dua waktu: "2 hari 5 jam", "3 jam", "40 menit". */
export function lamaAntara(awalIso: string, akhirIso: string): string {
  const awal = uraikan(awalIso);
  const akhir = uraikan(akhirIso);
  if (!awal || !akhir || akhir < awal) return '';
  const selisih = akhir.getTime() - awal.getTime();
  const hari = Math.floor(selisih / SEHARI);
  const jam = Math.floor((selisih % SEHARI) / JAM);
  if (hari > 0) return jam > 0 ? `${hari} hari ${jam} jam` : `${hari} hari`;
  if (jam > 0) return `${jam} jam`;
  return `${Math.max(1, Math.floor(selisih / MENIT))} menit`;
}

/** "0:38" untuk penghitung lama percakapan. */
export function menitDetik(detik: number): string {
  const aman = Math.max(0, Math.floor(detik));
  return `${Math.floor(aman / 60)}:${duaAngka(aman % 60)}`;
}

export function sapaan(kini: Date = new Date()): string {
  const { jam } = bagianWita(kini);
  if (jam >= 4 && jam < 11) return 'Selamat pagi';
  if (jam >= 11 && jam < 15) return 'Selamat siang';
  if (jam >= 15 && jam < 19) return 'Selamat sore';
  return 'Selamat malam';
}

export const ZONA_WITA = ZONA;
