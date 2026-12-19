/**
 * Tanya layanan (Lapis C1): memeriksa dan mencocokkan daftar layanan dari data/layanan.json.
 * Tabe' hanya menjawab dari daftar ini (catatan di data/layanan.contoh.json). Tidak ada model yang
 * mengarang uraian: bila tidak ada yang cocok, jawabannya terus terang belum ada keterangan.
 * Fungsi murni, supaya bisa diuji dengan node --test.
 */

export interface Layanan {
  id: string;
  nama: string;
  uraian: string;
  kata_kunci: readonly string[];
  tautan_sumber: string;
  tanggal_cek: string;
}

const BATAS = { daftar: 60, nama: 80, uraian: 400, kunci: 20, kataKunci: 40 } as const;
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'] as const;
const POLA_TANGGAL = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Huruf kecil, tanpa tanda baca, spasi tunggal. Diapit spasi supaya cocok per kata utuh. */
export function rapikanTeks(teks: string): string {
  const rapi = teks
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return ` ${rapi} `;
}

function teksSah(nilai: unknown, batas: number): nilai is string {
  // Isian contoh berbentuk "<...>" tidak dianggap data sungguhan.
  return typeof nilai === 'string' && nilai.trim().length > 0 && nilai.length <= batas && !nilai.includes('<');
}

function tautanSah(nilai: unknown): nilai is string {
  if (typeof nilai !== 'string') return false;
  try {
    return new URL(nilai).protocol === 'https:';
  } catch {
    return false;
  }
}

function satuLayanan(mentah: unknown): Layanan | null {
  if (typeof mentah !== 'object' || mentah === null) return null;
  const m = mentah as Record<string, unknown>;
  if (!teksSah(m.id, BATAS.nama) || !teksSah(m.nama, BATAS.nama) || !teksSah(m.uraian, BATAS.uraian)) return null;
  if (!tautanSah(m.tautan_sumber) || typeof m.tanggal_cek !== 'string' || !POLA_TANGGAL.test(m.tanggal_cek)) return null;
  const kunci = Array.isArray(m.kata_kunci) ? m.kata_kunci.filter((k): k is string => teksSah(k, BATAS.kataKunci)).slice(0, BATAS.kunci) : [];
  return { id: m.id, nama: m.nama, uraian: m.uraian, kata_kunci: kunci, tautan_sumber: m.tautan_sumber, tanggal_cek: m.tanggal_cek };
}

/** Memeriksa isi berkas. Entri yang tidak lengkap, tanpa tautan https, atau masih contoh dibuang. */
export function periksaDaftar(berkas: unknown): Layanan[] {
  if (typeof berkas !== 'object' || berkas === null) return [];
  const daftar = (berkas as { layanan?: unknown }).layanan;
  if (!Array.isArray(daftar)) return [];
  return daftar
    .slice(0, BATAS.daftar)
    .map(satuLayanan)
    .filter((l): l is Layanan => l !== null);
}

function nilaiCocok(tanya: string, layanan: Layanan): number {
  const frasa = [...layanan.kata_kunci, layanan.nama].map(rapikanTeks).filter((f) => f.trim().length > 0);
  return frasa.reduce((jumlah, f) => (tanya.includes(f) ? jumlah + f.trim().split(' ').length : jumlah), 0);
}

/** Layanan dengan kata kunci terbanyak yang muncul utuh di pertanyaan, atau null bila tidak ada. */
export function cocokkan(pertanyaan: string, daftar: readonly Layanan[]): Layanan | null {
  const tanya = rapikanTeks(pertanyaan);
  if (tanya.trim().length === 0) return null;
  let terbaik: Layanan | null = null;
  let nilaiTerbaik = 0;
  for (const layanan of daftar) {
    const nilai = nilaiCocok(tanya, layanan);
    if (nilai > nilaiTerbaik) {
      terbaik = layanan;
      nilaiTerbaik = nilai;
    }
  }
  return terbaik;
}

/** "2026-12-08" menjadi "8 Des 2026". */
export function tanggalCek(iso: string): string {
  const hasil = POLA_TANGGAL.exec(iso);
  if (!hasil) return iso;
  const bulan = BULAN[Number(hasil[2]) - 1];
  return bulan ? `${Number(hasil[3])} ${bulan} ${hasil[1]}` : iso;
}

/** Label sumber untuk chip, misalnya "Sumber: laman makassarkota.go.id, dicek 8 Des 2026". */
export function labelSumber(layanan: Layanan): string {
  const host = new URL(layanan.tautan_sumber).hostname.replace(/^www\./, '');
  return `Sumber: laman ${host}, dicek ${tanggalCek(layanan.tanggal_cek)}`;
}
