/**
 * Penyamaran data pribadi di teks aduan (kontrak/api.md bagian "Penyamaran data pribadi").
 * Teks yang cocok diganti penanda, bukan ditolak. Server mengulang pemeriksaan ini.
 * Berkas ini sengaja tanpa impor supaya bisa diuji langsung dengan `node --test`.
 */

export type JenisTersamar = 'NIK' | 'nomor KK' | 'nomor HP' | 'email' | 'nomor rekening' | 'kata sandi atau kode';

export interface HasilSamar {
  teks: string;
  jenis: JenisTersamar[];
}

interface Aturan {
  jenis: JenisTersamar;
  pola: RegExp;
  ganti: string;
}

/** Urutan penting: rekening dan kata sandi dulu, supaya angkanya tidak terbaca sebagai NIK atau nomor HP. */
const ATURAN: readonly Aturan[] = [
  {
    jenis: 'email',
    pola: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
    ganti: '[email]',
  },
  {
    jenis: 'kata sandi atau kode',
    pola: /\b(password|kata sandi|sandi|pin|otp|kode verifikasi)\b((?:\s*(?:saya|aku|nya|adalah|itu|:|=))*)\s*(?!\[)[^\s,.;]+/gi,
    ganti: '$1$2 [kata sandi atau kode]',
  },
  {
    jenis: 'nomor rekening',
    pola: /\b(rekening|rek\.?|bca|bri|bni|bsi|btn|mandiri)\b(\D{0,24}?)\d(?:[ -]?\d){9,15}(?!\d)/gi,
    ganti: '$1$2[nomor rekening]',
  },
  {
    jenis: 'NIK',
    pola: /(?<!\d)\d(?:[ .-]?\d){15}(?!\d)/g,
    ganti: '[NIK]',
  },
  {
    jenis: 'nomor HP',
    pola: /(?<!\d)(?:\+?62[ .-]?8(?:[ .-]?\d){7,11}|08(?:[ .-]?\d){8,12})(?!\d)/g,
    ganti: '[nomor HP]',
  },
];

/** Mengganti pola data pribadi dengan penanda seperti "[nomor HP]". Tidak mengubah teks asal. */
export function samarkan(teks: string): HasilSamar {
  return ATURAN.reduce<HasilSamar>(
    (sementara, aturan) => {
      const hasil = sementara.teks.replace(aturan.pola, aturan.ganti);
      if (hasil === sementara.teks) return sementara;
      return { teks: hasil, jenis: [...sementara.jenis, aturan.jenis] };
    },
    { teks, jenis: [] },
  );
}

/** Nomor HP yang layak disimpan di kontak_pelapor: 10 sampai 14 angka, diawali 08, 628, atau +628. */
export function rapikanNomorHp(masukan: string): string | undefined {
  const angka = masukan.replace(/[^\d+]/g, '');
  return /^(?:\+?628\d{7,11}|08\d{8,12})$/.test(angka) ? angka : undefined;
}
