import type { HasilTeruskan } from '@kontrak/tipe';

export interface IsianPaket {
  kunci: string;
  /** Label seperti di form Buat Aduan Lontara+. */
  label: string;
  nilai: string;
  keterangan?: string;
}

/** Isi paket per kolom form, urut seperti petugas mengisinya dengan tangan. */
export function isianPaket({ paket, tautan_bukti }: HasilTeruskan): IsianPaket[] {
  const semua: IsianPaket[] = [
    { kunci: 'cari_alamat', label: 'Cari alamat', nilai: paket.cari_alamat, keterangan: `Pilih saran yang diawali "${paket.pilih_saran}"` },
    { kunci: 'detail_alamat', label: 'Detail alamat', nilai: paket.detail_alamat },
    { kunci: 'detail', label: 'Detail aduan', nilai: paket.detail, keterangan: 'Tautan bukti sudah ada di akhir' },
    { kunci: 'judul', label: 'Judul', nilai: paket.judul },
    { kunci: 'kategori', label: 'Kategori', nilai: paket.kategori },
    {
      kunci: 'foto',
      label: `Foto (${paket.foto.length})`,
      nilai: paket.foto.map((f) => f.url).join('\n'),
      keterangan: 'Alamat tiap foto, satu per baris. Unduh lalu unggah ke form',
    },
    { kunci: 'tautan_bukti', label: 'Tautan kirim bukti', nilai: tautan_bukti },
  ];
  return semua.filter((isi) => isi.nilai !== '');
}

/** Semua isian dalam satu teks, untuk tombol "Salin semua". */
export function teksPaket(hasil: HasilTeruskan): string {
  return isianPaket(hasil)
    .map((isi) => `${isi.label}:\n${isi.nilai}`)
    .join('\n\n');
}
