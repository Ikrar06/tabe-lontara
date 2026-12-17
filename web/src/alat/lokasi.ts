import type { HasilLokasi } from '@kontrak/tipe';
import { lokasiBalik } from '../api';

/**
 * Lokasi HP, diminta hanya saat warga menekan tombol yang membutuhkannya.
 * Titik tidak disimpan di mana pun selain di kartu aduan yang sedang disusun.
 */

export type HasilTitik =
  | { jenis: 'ada'; lokasi: HasilLokasi }
  | { jenis: 'ditolak' }
  | { jenis: 'gagal' };

const BATAS_TUNGGU_MS = 8000;

function titikSekarang(): Promise<GeolocationPosition> {
  return new Promise((selesai, gagal) => {
    if (!('geolocation' in navigator)) {
      gagal(new Error('tanpa geolokasi'));
      return;
    }
    navigator.geolocation.getCurrentPosition(selesai, gagal, { enableHighAccuracy: true, timeout: BATAS_TUNGGU_MS, maximumAge: 30_000 });
  });
}

const ditolak = (galat: unknown): boolean =>
  typeof galat === 'object' && galat !== null && 'code' in galat && (galat as GeolocationPositionError).code === 1;

/** Titik GPS menjadi nama jalan dan wilayah lewat server. */
export async function lokasiHp(): Promise<HasilTitik> {
  try {
    const posisi = await titikSekarang();
    const lokasi = await lokasiBalik({ lintang: posisi.coords.latitude, bujur: posisi.coords.longitude });
    return { jenis: 'ada', lokasi };
  } catch (galat) {
    return ditolak(galat) ? { jenis: 'ditolak' } : { jenis: 'gagal' };
  }
}

/** "Jl. Sultan Alauddin, Kel. Gunung Sari, Kec. Rappocini" dari isian yang ada saja. */
export function ringkasTempat(tempat: { nama_jalan?: string; kelurahan?: string; kecamatan?: string }): string {
  return [tempat.nama_jalan, tempat.kelurahan && `Kel. ${tempat.kelurahan}`, tempat.kecamatan && `Kec. ${tempat.kecamatan}`].filter(Boolean).join(', ');
}
