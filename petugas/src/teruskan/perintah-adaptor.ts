/**
 * ASUMSI, MENUNGGU J6. Satu-satunya tempat yang tahu bentuk perintah untuk
 * adaptor; ganti di sini bila `adaptor/teruskan-paket.js` dan
 * `adaptor/README.md` (milik J6, belum ada) memakai bentuk lain.
 *
 * Cara serah paket yang dipakai: pilihan (a) di ARCHITECTURE.md Alur 6.
 * Dasbor menyalin satu perintah ke papan klip, petugas menempelkannya di
 * konsol tab Lontara+ yang sudah login dan sudah memuat skrip adaptor.
 *
 * Yang diasumsikan:
 * 1. Skrip adaptor menyediakan fungsi global `teruskanPaket(paket)` di tab itu.
 * 2. Fungsi itu menerima `PaketLontara` apa adanya (nama isian kontrak) dan
 *    berhenti di Simpan Draft.
 * 3. Fungsi itu mengembalikan `{ berhasil, langkah, pesan }` yang tampil di
 *    konsol. Dasbor tidak bisa membacanya (beda asal), jadi petugas yang
 *    menyatakan draf tersimpan atau belum.
 *
 * Dasbor tidak memanggil API Lontara+ dan tidak membuka tab itu sendiri.
 */
import type { PaketLontara } from '@kontrak/tipe';

export const NAMA_FUNGSI_ADAPTOR = 'teruskanPaket';

/**
 * Paket ditulis dengan JSON.stringify, sehingga teks warga di dalamnya menjadi
 * literal string yang sah dan tidak bisa keluar menjadi kode saat ditempel.
 */
export function susunPerintah(paket: PaketLontara): string {
  return `await ${NAMA_FUNGSI_ADAPTOR}(${JSON.stringify(paket)});`;
}
