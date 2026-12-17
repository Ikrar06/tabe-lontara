/**
 * Pelaksana sungguhan: membaca Firestore seketika dengan `onSnapshot`.
 * Tidak ada penulisan di sini (aturan keras 2); aturan Firestore juga menolaknya.
 */
import { collection, getFirestore, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import type { Query } from 'firebase/firestore';
import { getDownloadURL, getStorage, ref } from 'firebase/storage';
import { nilaiWaktu } from '../utilitas/waktu';
import { ambilSambungan } from '../sesi/firebase';
import { sebagaiAduan, sebagaiBukti, sebagaiJejak, sebagaiKasus, sebagaiRingkasan, tanpaKosong } from './periksa';
import type { Berhenti, PadaData, PadaGalat, SumberData } from './tipe';

const BATAS_KASUS = 200;
const BATAS_BUKTI = 100;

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
    (galat) => padaGalat(galat),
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
        (galat) => padaGalat(galat),
      ),

    alamatFoto: (alamat) => (SIAP_MUAT.test(alamat) ? Promise.resolve(alamat) : getDownloadURL(ref(gudang, alamat))),
  };
}
