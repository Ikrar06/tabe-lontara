/**
 * Sambungan Firebase untuk dasbor: Authentication, Firestore (hanya membaca),
 * dan Storage (hanya membaca). Modul ini hanya dimuat di mode sungguhan.
 */
import { initializeApp } from 'firebase/app';
import type { FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { browserSessionPersistence, initializeAuth } from 'firebase/auth';
import type { Auth } from 'firebase/auth';
import { bacaSetelanFirebase, KUNCI_SITUS_RECAPTCHA, setelanFirebaseLengkap } from '../lingkungan';

export class GalatSetelan extends Error {
  constructor() {
    super('Setelan Firebase belum diisi di berkas .env.');
    this.name = 'GalatSetelan';
  }
}

interface Sambungan {
  aplikasi: FirebaseApp;
  auth: Auth;
}

function sambung(): Sambungan {
  const setelan = bacaSetelanFirebase();
  if (!setelanFirebaseLengkap(setelan)) throw new GalatSetelan();
  const aplikasi = initializeApp(setelan);
  // App Check harus aktif sebelum Firestore dan Storage dipakai, supaya bacaan membawa tokennya (docs/KEAMANAN.md).
  // Tanpa kunci situs, bacaan ditolak begitu penegakan App Check dinyalakan; browser tidak memutuskan boleh atau tidak.
  if (KUNCI_SITUS_RECAPTCHA !== '') {
    initializeAppCheck(aplikasi, { provider: new ReCaptchaEnterpriseProvider(KUNCI_SITUS_RECAPTCHA), isTokenAutoRefreshEnabled: true });
  }
  // Sesi hanya hidup selama tab terbuka (sessionStorage), tidak di localStorage (docs/KEAMANAN.md).
  const auth = initializeAuth(aplikasi, { persistence: browserSessionPersistence });
  return { aplikasi, auth };
}

const simpan: { sambungan: Sambungan | null } = { sambungan: null };

export function ambilSambungan(): Sambungan {
  const sambungan = simpan.sambungan ?? sambung();
  simpan.sambungan = sambungan;
  return sambungan;
}
