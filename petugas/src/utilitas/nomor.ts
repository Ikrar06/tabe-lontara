const TITIK = '••••';

/**
 * Nomor HP pelapor untuk kategori sensitif (K-28), disamarkan di tampilan sampai petugas
 * membukanya: awalan dan empat angka terakhir tetap terlihat supaya petugas bisa mencocokkan.
 */
export function samarkanNomor(nomor: string): string {
  if (nomor.length < 10) return TITIK;
  return `${nomor.slice(0, 4)}${TITIK}${nomor.slice(-4)}`;
}
