/**
 * Menyalin teks ke papan klip. Mengembalikan false bila browser menolak
 * (izin ditolak, halaman tidak aman), supaya layar bisa memberi tahu petugas.
 */
export async function salinTeks(teks: string): Promise<boolean> {
  if (!navigator.clipboard) return false;
  try {
    await navigator.clipboard.writeText(teks);
    return true;
  } catch {
    return false;
  }
}
