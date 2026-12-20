import { collection, getDocs, getFirestore, query, where } from 'firebase/firestore';
import { aplikasiFirebase, siapkanAppCheck } from './firebase';
import { awalanSekitar, jarakMeter, kotakGeohash } from './alat/geohash';

/** Kasus di peta sekitar warga (C3). Hanya isian KasusPublik: tanpa titik persis, foto, atau cerita. */
export interface KasusSekitar {
  id_kasus: string;
  kategori: string;
  nama_jalan: string;
  kelurahan: string;
  status: 'diterima' | 'diperiksa' | 'diteruskan' | 'selesai';
  jumlah_pelapor: number;
  /** Titik tengah petak geohash presisi 7 (sekitar 150 m), bukan lokasi pelapor. */
  tengah: { lintang: number; bujur: number };
}

const STATUS = new Set(['diterima', 'diperiksa', 'diteruskan', 'selesai']);
const teks = (nilai: unknown, batas: number): string => (typeof nilai === 'string' ? nilai.slice(0, batas) : '');

export function bacaKasusSekitar(data: Record<string, unknown>): KasusSekitar | null {
  const petak = teks(data.petak, 12);
  const kotak = petak.length >= 6 ? kotakGeohash(petak) : null;
  if (!kotak || typeof data.status !== 'string' || !STATUS.has(data.status)) return null;
  return {
    id_kasus: teks(data.id_kasus, 20),
    kategori: teks(data.kategori, 60),
    nama_jalan: teks(data.nama_jalan, 120),
    kelurahan: teks(data.kelurahan, 60),
    status: data.status as KasusSekitar['status'],
    jumlah_pelapor: typeof data.jumlah_pelapor === 'number' && data.jumlah_pelapor > 0 ? Math.floor(data.jumlah_pelapor) : 1,
    tengah: { lintang: kotak.lintang, bujur: kotak.bujur },
  };
}

/** Kasus publik dalam `radius` meter dari titik warga, terdekat dulu. */
export async function ambilKasusSekitar(titik: { lintang: number; bujur: number }, radius: number): Promise<KasusSekitar[]> {
  await siapkanAppCheck();
  const db = getFirestore(await aplikasiFirebase());
  const awalan = awalanSekitar(titik.lintang, titik.bujur, 5, 0.012);
  const potret = await Promise.all(
    awalan.map((a) => getDocs(query(collection(db, 'kasus_publik'), where('petak', '>=', a), where('petak', '<', `${a}~`)))),
  );
  const hasil = new Map<string, KasusSekitar>();
  for (const satu of potret) {
    for (const dok of satu.docs) {
      const kasus = bacaKasusSekitar(dok.data());
      if (kasus && jarakMeter(titik, kasus.tengah) <= radius) hasil.set(kasus.id_kasus || dok.id, kasus);
    }
  }
  return [...hasil.values()].sort((a, b) => jarakMeter(titik, a.tengah) - jarakMeter(titik, b.tengah));
}
