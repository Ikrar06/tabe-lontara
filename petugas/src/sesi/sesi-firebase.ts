/**
 * Sesi sungguhan: Firebase Authentication email dan kata sandi, lalu klaim
 * `petugas` diperiksa. Akun tanpa klaim dikeluarkan otomatis (KM2). Pemeriksaan
 * di sini hanya untuk kenyamanan layar; yang menjaga data adalah aturan
 * Firestore dan pemeriksa `wajib_petugas` di server.
 */
import { getIdTokenResult, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import type { Auth, User } from 'firebase/auth';
import { PESAN_SAMBUNGAN } from '../utilitas/galat';
import { ambilSambungan } from './firebase';
import { GalatMasuk, PESAN_GAGAL_PERIKSA, PESAN_TANPA_HAK } from './tipe';
import type { KeadaanSesi, PenyediaSesi } from './tipe';

const kodeGalat = (galat: unknown): string =>
  typeof galat === 'object' && galat !== null && 'code' in galat && typeof galat.code === 'string' ? galat.code : '';

/** Pesan sengaja sama untuk email tak dikenal dan kata sandi salah, supaya tidak membocorkan akun mana yang ada. */
function pesanMasuk(galat: unknown): string {
  const kode = kodeGalat(galat);
  if (kode === 'auth/network-request-failed') return PESAN_SAMBUNGAN;
  if (kode === 'auth/too-many-requests') return 'Terlalu banyak percobaan masuk. Tunggu beberapa menit, lalu coba lagi.';
  return 'Email atau kata sandi tidak cocok. Periksa lagi, lalu coba masuk.';
}

async function periksaHak(pengguna: User): Promise<boolean> {
  const hasil = await getIdTokenResult(pengguna, true);
  return hasil.claims.petugas === true;
}

function buatPemantau(auth: Auth, padaUbah: (keadaan: KeadaanSesi) => void): () => void {
  const catatan: { pesan?: string } = {};
  return onAuthStateChanged(auth, (pengguna) => {
    if (!pengguna) {
      const pesan = catatan.pesan;
      catatan.pesan = undefined;
      padaUbah(pesan ? { tahap: 'keluar', pesan } : { tahap: 'keluar' });
      return;
    }
    padaUbah({ tahap: 'memeriksa' });
    periksaHak(pengguna)
      .then((berhak) => {
        if (berhak) {
          const email = pengguna.email ?? '';
          padaUbah({ tahap: 'masuk', pengguna: { nama: pengguna.displayName || email, email } });
          return undefined;
        }
        catatan.pesan = PESAN_TANPA_HAK;
        return signOut(auth);
      })
      .catch(() => {
        // Gagal memeriksa berarti menolak.
        catatan.pesan = PESAN_GAGAL_PERIKSA;
        return signOut(auth).catch(() => padaUbah({ tahap: 'keluar', pesan: PESAN_GAGAL_PERIKSA }));
      });
  });
}

export function buatSesiFirebase(): PenyediaSesi {
  const { auth } = ambilSambungan();
  return {
    pantau: (padaUbah) => buatPemantau(auth, padaUbah),
    masuk: async (email, kataSandi) => {
      try {
        await signInWithEmailAndPassword(auth, email, kataSandi);
      } catch (galat) {
        throw new GalatMasuk(pesanMasuk(galat));
      }
    },
    keluar: () => signOut(auth),
  };
}
