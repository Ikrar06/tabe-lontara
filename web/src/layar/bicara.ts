import type { HasilLokasi, SesiTabe } from '@kontrak/tipe';
import { ringkasTempat, lokasiHp } from '../alat/lokasi';
import { GalatApi } from '../api';
import { ambilKartu, kelengkapan, setelKanal } from '../keadaan/kartu';
import { buatSesi } from '../sesi';
import { tampilIzin, tampilKendala, tampilMikrofonDitolak, tampilTanpaInternet } from './bicara-izin';
import { tampilSesi } from './bicara-sesi';

/**
 * Jalur suara (#/lapor): izin, lalu percakapan, lalu layar kendala bila sambungan lemah.
 * Mikrofon dan lokasi baru diminta setelah warga menekan Izinkan.
 */

/** Browser tahu HP sedang tanpa jaringan sama sekali. Bernilai false tidak menjamin internet ada. */
const luring = (): boolean => navigator.onLine === false;

/** Server menolak karena token Live diminta terlalu sering dari jaringan ini (429). */
const terlaluSering = (sebab: unknown): boolean => sebab instanceof GalatApi && sebab.status === 429;

const izinDitolak = (sebab: unknown): boolean => sebab instanceof DOMException && (sebab.name === 'NotAllowedError' || sebab.name === 'SecurityError');

function ringkasKartu(): string | undefined {
  const kartu = ambilKartu();
  const bagian = [kartu.kategori, kartu.judul, kartu.lokasi && ringkasTempat(kartu.lokasi)].filter(Boolean);
  return bagian.length > 0 ? `${kelengkapan(kartu).terisi} dari 4 terisi: ${bagian.join(', ')}` : undefined;
}

export function tampil(akar: HTMLElement): () => void {
  let aktif = true;
  let sesi: SesiTabe | undefined;
  let bersihSesi: (() => void) | undefined;
  let memulai = false;

  const hentikan = (): void => {
    bersihSesi?.();
    bersihSesi = undefined;
    sesi?.berhenti();
    sesi = undefined;
  };

  const kendala = (jenis: 'mikrofon' | 'belum_ada' | 'sering' | 'sinyal'): void => {
    hentikan();
    if (!aktif) return;
    const ketik = { gambar: 'papanKetik', judul: 'Lanjut dengan mengetik', penjelasan: 'Paling hemat kuota. Yang sudah dicatat tetap ada.', alamat: '#/ketik' } as const;
    const ulang = { gambar: 'ulang', judul: 'Coba sambung lagi', penjelasan: 'Kembali ke percakapan suara', jalankan: () => void mulai() } as const;
    if (jenis === 'mikrofon') {
      tampilMikrofonDitolak(akar, () => void mulai());
    } else if (luring()) {
      tampilTanpaInternet(akar, () => void mulai());
    } else if (jenis === 'sering') {
      tampilKendala(akar, 'tanpaSinyal', 'Terlalu sering memulai percakapan', 'Tunggu beberapa menit, lalu coba lagi. Atau lanjut dengan mengetik.', [ketik, ulang], ringkasKartu());
    } else if (jenis === 'belum_ada') {
      tampilKendala(akar, 'tanpaSinyal', 'Percakapan suara belum bisa dipakai', 'Anda tetap bisa melapor dengan mengetik.', [ketik, ulang], ringkasKartu());
    } else {
      tampilKendala(akar, 'tanpaSinyal', 'Sambungan kurang stabil', 'Cerita Anda tetap tersimpan. Pilih cara lanjut:', [ketik, ulang], ringkasKartu());
    }
  };

  async function mulai(): Promise<void> {
    if (memulai) return;
    if (luring()) {
      tampilTanpaInternet(akar, () => void mulai());
      return;
    }
    memulai = true;
    setelKanal('suara');
    try {
      await sambung();
    } finally {
      memulai = false;
    }
  }

  async function sambung(): Promise<void> {
    const titik = await lokasiHp();
    // Titik GPS di luar Makassar tetap dikirim sebagai lokasi awal: Tabe' mengonfirmasi atau menanyakan tempat
    // masalahnya, dan server yang menandai lokasi di luar Makassar untuk petugas (keputusan 19 Des 2026).
    const lokasi_awal: HasilLokasi | undefined = titik.jenis === 'ada' ? titik.lokasi : undefined;
    if (!aktif) return;
    try {
      const baru = await buatSesi();
      if (!aktif) return;
      sesi = baru;
      bersihSesi = tampilSesi(akar, baru, { terputus: () => kendala('sinyal'), tutup: hentikan });
      await baru.mulai({ ...(lokasi_awal ? { lokasi_awal } : {}), kartu: ambilKartu() });
      if (!aktif) baru.berhenti();
    } catch (sebab) {
      if (aktif) kendala(izinDitolak(sebab) ? 'mikrofon' : terlaluSering(sebab) ? 'sering' : 'belum_ada');
      else hentikan();
    }
  }

  const awal = (): void => (luring() ? tampilTanpaInternet(akar, awal) : tampilIzin(akar, () => void mulai()));
  awal();
  return () => {
    aktif = false;
    hentikan();
  };
}
