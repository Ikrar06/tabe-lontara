/**
 * Mengubah ucapan warga menjadi nomor aduan, misalnya "te el nol empat satu delapan"
 * atau "empat ratus delapan belas" menjadi TL-0418. Kata selain angka diabaikan.
 */

const SATUAN: Readonly<Record<string, number>> = {
  nol: 0, kosong: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9,
};
const UTUH: Readonly<Record<string, number>> = { sepuluh: 10, sebelas: 11, seratus: 100 };
const PENGALI = new Set(['belas', 'puluh', 'ratus', 'ribu', 'seribu']);
const PANJANG_ANGKA_MAKS = 6;

type Potong = { jenis: 'angka'; teks: string } | { jenis: 'kata'; kata: string };

function potong(ucapan: string): Potong[] {
  return ucapan
    .toLowerCase()
    .replace(/(\d)(?=\D)|(\D)(?=\d)/g, '$1$2 ')
    .split(/[^a-z0-9]+/)
    .filter((satu) => satu !== '')
    .map((satu): Potong => (/^\d+$/.test(satu) ? { jenis: 'angka', teks: satu } : { jenis: 'kata', kata: satu }));
}

/** "empat ratus delapan belas" menjadi 418. Kata bukan angka sudah dibuang sebelumnya. */
function bilangan(kata: string[]): number {
  let jumlah = 0;
  let kelompok = 0;
  let satuan = 0;
  for (const satu of kata) {
    if (satu in SATUAN) {
      kelompok += satuan;
      satuan = SATUAN[satu] ?? 0;
    } else if (satu in UTUH) {
      kelompok += satuan + (UTUH[satu] ?? 0);
      satuan = 0;
    } else if (satu === 'belas') {
      kelompok += 10 + satuan;
      satuan = 0;
    } else if (satu === 'puluh') {
      kelompok += satuan * 10;
      satuan = 0;
    } else if (satu === 'ratus') {
      kelompok += satuan * 100;
      satuan = 0;
    } else if (satu === 'ribu') {
      jumlah += (kelompok + satuan) * 1000;
      kelompok = 0;
      satuan = 0;
    } else if (satu === 'seribu') {
      jumlah += 1000;
    }
  }
  return jumlah + kelompok + satuan;
}

function angkaDari(potongan: Potong[]): string {
  const kataAngka = potongan.flatMap((p) => (p.jenis === 'kata' && (p.kata in SATUAN || p.kata in UTUH || PENGALI.has(p.kata)) ? [p.kata] : []));
  const pakaiBilangan = kataAngka.some((kata) => PENGALI.has(kata) || kata in UTUH);
  if (pakaiBilangan) return String(bilangan(kataAngka));
  return potongan.map((p) => (p.jenis === 'angka' ? p.teks : String(SATUAN[p.kata] ?? ''))).join('');
}

export function kodeDariUcapan(ucapan: string): string | undefined {
  const angka = angkaDari(potong(ucapan));
  if (angka.length === 0 || angka.length > PANJANG_ANGKA_MAKS) return undefined;
  return `TL-${angka.padStart(4, '0')}`;
}
