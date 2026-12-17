import type { AduanSaya } from '@kontrak/tipe';

/**
 * Daftar kode lacak di HP ini (kunci "tabe.aduan_saya"). Hanya kode dan waktu kirim;
 * tidak ada nama, nomor HP, lokasi, atau isi aduan.
 */

const KUNCI = 'tabe.aduan_saya';
const PALING_BANYAK = 50;
const POLA_KODE = /^TL-\d{4,6}$/;

/** Merapikan ketikan warga menjadi bentuk kode lacak, misalnya "tl 157" menjadi "TL-0157". */
export function rapikanKode(masukan: string): string | undefined {
  const cocok = /^\s*(?:TL)?[\s-]*(\d{1,6})\s*$/i.exec(masukan);
  if (!cocok?.[1]) return undefined;
  return `TL-${cocok[1].padStart(4, '0')}`;
}

export function kodeSah(kode: string): boolean {
  return POLA_KODE.test(kode);
}

function entriSah(masukan: unknown): masukan is AduanSaya {
  if (typeof masukan !== 'object' || masukan === null) return false;
  const mentah = masukan as Record<string, unknown>;
  return typeof mentah.kode_lacak === 'string' && kodeSah(mentah.kode_lacak) && typeof mentah.waktu === 'string';
}

/** Terbaru lebih dulu. Simpanan yang rusak dianggap kosong. */
export function daftarAduanSaya(): AduanSaya[] {
  try {
    const mentah: unknown = JSON.parse(localStorage.getItem(KUNCI) ?? '[]');
    if (!Array.isArray(mentah)) return [];
    return mentah.filter(entriSah).map(({ kode_lacak, waktu }) => ({ kode_lacak, waktu }));
  } catch {
    return [];
  }
}

/** false bila browser menolak menyimpan (mode pribadi, simpanan penuh). Layar memberi tahu warga. */
export function simpanAduanSaya(entri: AduanSaya): boolean {
  if (!entriSah(entri)) return false;
  const lain = daftarAduanSaya().filter((a) => a.kode_lacak !== entri.kode_lacak);
  const baru = [{ kode_lacak: entri.kode_lacak, waktu: entri.waktu }, ...lain].slice(0, PALING_BANYAK);
  try {
    localStorage.setItem(KUNCI, JSON.stringify(baru));
    return true;
  } catch {
    return false;
  }
}

export function adaDiAduanSaya(kode: string): boolean {
  return daftarAduanSaya().some((a) => a.kode_lacak === kode);
}

/** Menghapus daftar nomor aduan dari HP ini saja. Aduan yang sudah dikirim tetap diproses. */
export function hapusSemuaAduanSaya(): boolean {
  try {
    localStorage.removeItem(KUNCI);
    return true;
  } catch {
    return false;
  }
}
