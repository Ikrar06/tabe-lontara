/**
 * Satu tempat membaca variabel lingkungan. Tidak ada ID project, alamat, atau
 * kunci yang ditulis langsung di kode (AGENTS.md, bagian Perintah).
 */

const isi = (nilai: string | undefined): string => (nilai ?? '').trim();

/**
 * Mode tiruan hanya hidup bila VITE_API_TIRUAN=1 di mode pengembangan.
 * `__MODE_TIRUAN__` adalah tetapan yang diisi vite.config.ts saat build dan
 * selalu false di mode staging dan production (build mode itu juga menolak
 * jalan bila variabelnya terisi). Di tempat yang memuat modul tiruan, pakai
 * `__MODE_TIRUAN__` langsung supaya cabangnya terbuang dari bundel.
 */
export const MODE_TIRUAN: boolean = __MODE_TIRUAN__;

export const LINGKUNGAN: string = isi(import.meta.env.VITE_LINGKUNGAN) || 'pengembangan';
export const TAMPIL_PITA_UJI: boolean = LINGKUNGAN === 'staging';
export const ALAMAT_API: string = isi(import.meta.env.VITE_ALAMAT_API) || '/api';

/** Kunci situs reCAPTCHA untuk App Check (bukan rahasia). Kosong berarti App Check belum disetel. */
export const KUNCI_SITUS_RECAPTCHA: string = isi(import.meta.env.VITE_RECAPTCHA_KUNCI_SITUS);

/**
 * Token debug App Check untuk laptop tim (localhost tidak lolos reCAPTCHA). Kosong di build:
 * import.meta.env.DEV bernilai false, jadi nilainya tidak ikut ke produksi.
 */
export const TOKEN_DEBUG_APP_CHECK: string = import.meta.env.DEV ? isi(import.meta.env.VITE_APPCHECK_TOKEN_DEBUG) : '';

export const KUNCI_PETA: string = isi(import.meta.env.VITE_MAPS_API_KEY_BROWSER);
export const ID_PETA: string = isi(import.meta.env.VITE_MAPS_MAP_ID);
export const PETA_TERSEDIA: boolean = KUNCI_PETA !== '' && ID_PETA !== '';

export interface SetelanFirebase {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export function bacaSetelanFirebase(): SetelanFirebase {
  return {
    apiKey: isi(import.meta.env.VITE_FIREBASE_API_KEY),
    authDomain: isi(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
    projectId: isi(import.meta.env.VITE_FIREBASE_PROJECT_ID),
    storageBucket: isi(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
    messagingSenderId: isi(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
    appId: isi(import.meta.env.VITE_FIREBASE_APP_ID),
  };
}

export function setelanFirebaseLengkap(setelan: SetelanFirebase): boolean {
  return setelan.apiKey !== '' && setelan.projectId !== '' && setelan.appId !== '';
}
