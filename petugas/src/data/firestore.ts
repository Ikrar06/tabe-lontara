/**
 * Pelaksana sungguhan: membaca Firestore seketika dengan `onSnapshot`.
 * Tidak ada penulisan di sini (aturan keras 2); aturan Firestore juga menolaknya.
 */
import { collection, getFirestore, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import type { Query } from 'firebase/firestore';
import { getDownloadURL, getStorage, ref } from 'firebase/storage';
import { nilaiWaktu } from '../utilitas/waktu';
import { ambilSambungan } from '../sesi/firebase';
import { laporDitolakHak } from '../sesi/usir';
import { sebagaiAduan, sebagaiBukti, sebagaiJejak, sebagaiKasus, sebagaiRingkasan, tanpaKosong } from './periksa';
import type { Berhenti, PadaData, PadaGalat, SumberData } from './tipe';

import { BATAS_BUKTI, BATAS_KASUS } from './tipe';

/** Aturan Firestore menolak: klaim petugas dicabut atau sesi tidak sah lagi. */
function tangani(galat: unknown, padaGalat: PadaGalat): void {
  if (typeof galat === 'object' && galat !== null && 'code' in galat && galat.code === 'permission-denied') laporDitolakHak();
  padaGalat(galat);
}

/** Alamat yang sudah bisa dimuat langsung oleh `<img>`. */
const SIAP_MUAT = /^(https:\/\/|data:image\/|blob:)/;

function pantau<T>(
  kueri: Query,
  ubah: (id: string, data: unknown) => T | null,
  padaData: PadaData<T[]>,
  padaGalat: PadaGalat,
): Berhenti {
  return onSnapshot(
    kueri,
    (potret) => padaData(tanpaKosong(potret.docs.map((dok) => ubah(dok.id, dok.data())))),
    (galat) => tangani(galat, padaGalat),
  );
}

export function buatSumberFirestore(): SumberData {
  const { aplikasi } = ambilSambungan();
  const db = getFirestore(aplikasi);
  const gudang = getStorage(aplikasi);

  return {
    pantauKasus: (padaData, padaGalat) =>
      pantau(query(collection(db, 'kasus'), orderBy('waktu_diubah', 'desc'), limit(BATAS_KASUS)), sebagaiKasus, padaData, padaGalat),

    pantauJejak: (idKasus, padaData, padaGalat) =>
      pantau(query(collection(db, 'kasus', idKasus, 'jejak'), orderBy('urutan', 'asc')), (_id, d) => sebagaiJejak(d), padaData, padaGalat),

    // Tanpa orderBy supaya tidak butuh indeks gabungan; diurutkan di sini (jumlahnya kecil).
    pantauAduan: (idKasus, padaData, padaGalat) =>
      pantau(
        query(collection(db, 'aduan'), where('id_kasus', '==', idKasus)),
        sebagaiAduan,
        (daftar) => padaData([...daftar].sort((a, b) => nilaiWaktu(b.waktu) - nilaiWaktu(a.waktu))),
        padaGalat,
      ),

    pantauBukti: (padaData, padaGalat) =>
      pantau(query(collection(db, 'bukti'), orderBy('waktu', 'desc'), limit(BATAS_BUKTI)), sebagaiBukti, padaData, padaGalat),

    pantauRingkasan: (padaData, padaGalat) =>
      onSnapshot(
        query(collection(db, 'ringkasan_pagi'), orderBy('diperbarui', 'desc'), limit(1)),
        (potret) => padaData(potret.docs[0] ? sebagaiRingkasan(potret.docs[0].data()) : null),
        (galat) => tangani(galat, padaGalat),
      ),

    alamatFoto: (alamat) => (SIAP_MUAT.test(alamat) ? Promise.resolve(alamat) : getDownloadURL(ref(gudang, alamat))),
  };
}
