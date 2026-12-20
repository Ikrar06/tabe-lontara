/**
 * Fungsi murni ekstensi Teruskan ke Lontara+: dipakai latar.js dan diuji di Node (pesan.uji.js).
 * Tidak menyentuh chrome.* supaya bisa diuji tanpa browser.
 */

/** Asal dasbor yang boleh mengirim pesan. Harus sama dengan externally_connectable di manifest.json. */
export const ASAL_DASBOR = Object.freeze(['http://localhost:5174', 'http://127.0.0.1:5174', 'https://tabe-lontara.web.app']);

export const ALAMAT_FORM = 'https://lontaraplus.go.id/complaint/form';
export const BATAS_FOTO = 3;
export const BATAS_BYTE_FOTO = 5 * 1024 * 1024;
const HOST_FOTO = Object.freeze(['storage.googleapis.com', 'firebasestorage.googleapis.com']);

export function asalSah(asal) {
  return typeof asal === 'string' && ASAL_DASBOR.includes(asal);
}

function bacaAlamat(teks) {
  try {
    return new URL(teks);
  } catch {
    return null;
  }
}

/** Foto paket hanya diunduh dari Storage lewat https; alamat lain tidak pernah diambil ekstensi. */
export function alamatFotoSah(teks) {
  const alamat = typeof teks === 'string' ? bacaAlamat(teks) : null;
  return Boolean(alamat && alamat.protocol === 'https:' && HOST_FOTO.includes(alamat.hostname));
}

export function tabLontara(teks) {
  const alamat = typeof teks === 'string' ? bacaAlamat(teks) : null;
  return Boolean(alamat && alamat.protocol === 'https:' && /^(www\.)?lontaraplus\.go\.id$/.test(alamat.hostname));
}

/** Pola yang sama dengan pemeriksaan alamat di teruskan-paket.js. */
export function diFormLontara(teks) {
  return typeof teks === 'string' && /^https:\/\/(www\.)?lontaraplus\.go\.id\/(#\/)?complaint\/form/.test(teks);
}

function paketSah(paket) {
  if (!paket || typeof paket !== 'object' || Array.isArray(paket)) return false;
  if (!Array.isArray(paket.foto) || paket.foto.length > BATAS_FOTO) return false;
  return paket.foto.every((f) => f && typeof f === 'object' && typeof f.nama === 'string' && alamatFotoSah(f.url));
}

/** Bentuk pesan dari dasbor: { jenis: 'ping' } atau { jenis: 'teruskan', paket }. Selain itu null.
 * Isi paket selebihnya diperiksa periksaPaketLontara di teruskan-paket.js. */
export function periksaPesan(pesan) {
  if (!pesan || typeof pesan !== 'object') return null;
  if (pesan.jenis === 'ping') return { jenis: 'ping' };
  if (pesan.jenis === 'teruskan' && paketSah(pesan.paket)) return { jenis: 'teruskan', paket: pesan.paket };
  return null;
}

export function hasil(berhasil, langkah, pesan) {
  return { berhasil, langkah, pesan };
}
