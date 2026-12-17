/**
 * Sambungan Firebase untuk dasbor: Authentication, Firestore (hanya membaca),
 * dan Storage (hanya membaca). Modul ini hanya dimuat di mode sungguhan.
 */
import { initializeApp } from 'firebase/app';
import type { FirebaseApp } from 'firebase/app';
import { browserSessionPersistence, initializeAuth } from 'firebase/auth';
import type { Auth } from 'firebase/auth';
import { bacaSetelanFirebase, setelanFirebaseLengkap } from '../lingkungan';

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
