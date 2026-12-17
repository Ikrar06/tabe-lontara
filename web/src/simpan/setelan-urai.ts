/** Bentuk setelan tampilan dan cara membacanya dari simpanan. Terpisah dari setelan.ts supaya bisa diuji tanpa browser. */

export const UKURAN_HURUF = ['kecil', 'sedang', 'besar'] as const;
export type UkuranHuruf = (typeof UKURAN_HURUF)[number];

export interface Setelan {
  ukuran_huruf: UkuranHuruf;
  /** Jawaban Tabe' di layar Ketik ikut dibacakan. Bawaannya mati. */
  bacakan_jawaban: boolean;
}

export const BAWAAN: Readonly<Setelan> = Object.freeze({ ukuran_huruf: 'sedang', bacakan_jawaban: false });

/** Simpanan yang rusak atau berisi nilai asing jatuh ke bawaan; isian lain dibuang. */
export function uraiSetelan(mentah: string | null): Setelan {
  try {
    const isi: unknown = JSON.parse(mentah ?? 'null');
    if (typeof isi !== 'object' || isi === null || Array.isArray(isi)) return { ...BAWAAN };
    const data = isi as Record<string, unknown>;
    const ukuran = UKURAN_HURUF.find((satu) => satu === data.ukuran_huruf) ?? BAWAAN.ukuran_huruf;
    const bacakan = typeof data.bacakan_jawaban === 'boolean' ? data.bacakan_jawaban : BAWAAN.bacakan_jawaban;
    return { ukuran_huruf: ukuran, bacakan_jawaban: bacakan };
  } catch {
    return { ...BAWAAN };
  }
}
