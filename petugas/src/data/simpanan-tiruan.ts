/**
 * Simpanan di ingatan untuk mode tiruan. Keadaan tidak pernah diubah di
 * tempat: `ubah` menerima fungsi yang mengembalikan keadaan baru, lalu semua
 * pelanggan diberi tahu supaya layar ikut berubah seketika.
 */
import { keadaanAwal } from './contoh';
import type { KeadaanTiruan } from './contoh';

type Pelanggan = (keadaan: KeadaanTiruan) => void;

const simpanan: { keadaan: KeadaanTiruan; pelanggan: ReadonlySet<Pelanggan> } = {
  keadaan: keadaanAwal(),
  pelanggan: new Set(),
};

export function bacaTiruan(): KeadaanTiruan {
  return simpanan.keadaan;
}

export function ubahTiruan(pengubah: (lama: KeadaanTiruan) => KeadaanTiruan): KeadaanTiruan {
  simpanan.keadaan = pengubah(simpanan.keadaan);
  simpanan.pelanggan.forEach((pelanggan) => pelanggan(simpanan.keadaan));
  return simpanan.keadaan;
}

export function langganTiruan(pelanggan: Pelanggan): () => void {
  simpanan.pelanggan = new Set([...simpanan.pelanggan, pelanggan]);
  return () => {
    simpanan.pelanggan = new Set([...simpanan.pelanggan].filter((p) => p !== pelanggan));
  };
}
