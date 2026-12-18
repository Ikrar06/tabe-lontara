import type { Waktu } from '@kontrak/tipe';

const ZONA = 'Asia/Makassar';
const SATU_MENIT = 60_000;
const SATU_JAM = 60 * SATU_MENIT;

const bagianTanggal = new Intl.DateTimeFormat('id-ID', { timeZone: ZONA, day: 'numeric', month: 'short' });
const bagianJam = new Intl.DateTimeFormat('id-ID', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hour12: false });
const tanggalPanjang = new Intl.DateTimeFormat('id-ID', {
  timeZone: ZONA,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

function urai(waktu: Waktu | undefined): Date | null {
  if (!waktu) return null;
  const tanggal = new Date(waktu);
  return Number.isNaN(tanggal.getTime()) ? null : tanggal;
}

/** "14.05" dalam WITA. */
export function jamWita(waktu: Waktu | undefined): string {
  const tanggal = urai(waktu);
  return tanggal ? bagianJam.format(tanggal).replace(':', '.') : '';
}

/** "20 Des, 14.05" dalam WITA (DESIGN.md, Voice & Content Strategy). */
export function tanggalJamWita(waktu: Waktu | undefined): string {
  const tanggal = urai(waktu);
  if (!tanggal) return 'Waktu tidak tercatat';
  return `${bagianTanggal.format(tanggal)}, ${jamWita(waktu)}`;
}

/** "Baru saja", "5 menit lalu", "2 jam lalu", lalu tanggal dan jam. */
export function waktuRingkas(waktu: Waktu | undefined, kini: number = Date.now()): string {
  const tanggal = urai(waktu);
  if (!tanggal) return 'Waktu tidak tercatat';
  const selisih = kini - tanggal.getTime();
  if (selisih < SATU_MENIT) return 'Baru saja';
  if (selisih < SATU_JAM) return `${Math.floor(selisih / SATU_MENIT)} menit lalu`;
  if (selisih < 24 * SATU_JAM) return `${Math.floor(selisih / SATU_JAM)} jam lalu`;
  return tanggalJamWita(waktu);
}

export function tanggalPanjangWita(kini: Date = new Date()): string {
  return tanggalPanjang.format(kini);
}

/** Sapaan menurut jam WITA. */
export function sapaan(kini: Date = new Date()): string {
  const jam = Number(new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', hour12: false }).format(kini));
  if (jam < 11) return 'Selamat pagi';
  if (jam < 15) return 'Selamat siang';
  if (jam < 18) return 'Selamat sore';
  return 'Selamat malam';
}

/** Angka milidetik untuk mengurutkan; waktu yang rusak jatuh ke paling lama. */
export function nilaiWaktu(waktu: Waktu | undefined): number {
  return urai(waktu)?.getTime() ?? 0;
}

/** ISO 8601 berzona WITA, bentuk yang dipakai kontrak. Hanya dipakai data tiruan. */
export function isoWita(tanggal: Date): Waktu {
  const geser = new Date(tanggal.getTime() + 8 * SATU_JAM);
  return `${geser.toISOString().slice(0, 19)}+08:00`;
}
