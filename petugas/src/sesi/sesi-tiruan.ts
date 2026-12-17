/**
 * Sesi tiruan untuk mencoba layar di laptop tanpa Firebase. Hanya dimuat bila
 * VITE_API_TIRUAN=1 (build staging dan produksi menolak variabel itu). Tidak
 * ada akun atau kata sandi bawaan: isian apa pun diterima, tidak ada yang
 * disimpan, dan sesi hilang saat halaman dimuat ulang.
 */
import { GalatMasuk } from './tipe';
import type { KeadaanSesi, PenyediaSesi } from './tipe';

type Pendengar = (keadaan: KeadaanSesi) => void;

function namaDari(email: string): string {
  const awal = email.split('@')[0] ?? '';
  const kata = awal.split(/[._-]+/).filter((k) => k !== '');
  return kata.map((k) => k.charAt(0).toUpperCase() + k.slice(1)).join(' ') || 'Petugas';
}

export function buatSesiTiruan(): PenyediaSesi {
  const simpan: { keadaan: KeadaanSesi; pendengar: readonly Pendengar[] } = { keadaan: { tahap: 'keluar' }, pendengar: [] };
  const setel = (keadaan: KeadaanSesi): void => {
    simpan.keadaan = keadaan;
    simpan.pendengar.forEach((p) => p(keadaan));
  };

  return {
    pantau: (padaUbah) => {
      simpan.pendengar = [...simpan.pendengar, padaUbah];
      padaUbah(simpan.keadaan);
      return () => {
        simpan.pendengar = simpan.pendengar.filter((p) => p !== padaUbah);
      };
    },
    masuk: async (email, kataSandi) => {
      await new Promise((selesai) => window.setTimeout(selesai, 400));
      if (!email.includes('@') || kataSandi === '') {
        throw new GalatMasuk('Isi email dan kata sandi lebih dulu.');
      }
      setel({ tahap: 'masuk', pengguna: { nama: namaDari(email), email } });
    },
    keluar: async () => setel({ tahap: 'keluar' }),
  };
}
