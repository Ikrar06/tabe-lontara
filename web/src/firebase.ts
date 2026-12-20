import type { FirebaseApp } from 'firebase/app';
import type { AppCheck } from 'firebase/app-check';

/**
 * Satu tempat untuk aplikasi Firebase di web warga. Dimuat hanya saat dibutuhkan
 * (lacak seketika, token App Check) supaya Beranda tetap ringan.
 * Browser hanya membaca; tidak ada penulisan Firestore dari sini.
 */

// Tiap variabel dibaca langsung lewat import.meta.env.NAMA. Memakai import.meta.env sebagai satu objek
// membuat Vite menanam semua variabel VITE_ ke hasil build, termasuk yang hanya untuk laptop.

/** Konfigurasi Firebase web bukan rahasia, tetapi tetap datang dari .env (docs/LINGKUNGAN.md). */
export function firebaseTersedia(): boolean {
  return Boolean(import.meta.env.VITE_FIREBASE_PROJECT_ID && import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_APP_ID);
}

let aplikasiTunggal: Promise<FirebaseApp> | undefined;
let appCheckTunggal: Promise<AppCheck> | undefined;

export function aplikasiFirebase(): Promise<FirebaseApp> {
  aplikasiTunggal ??= import('firebase/app').then(({ initializeApp }) =>
    initializeApp({
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    }),
  );
  return aplikasiTunggal;
}

/**
 * Token debug App Check untuk laptop tim (localhost tidak lolos reCAPTCHA). Hanya saat `npm run dev`:
 * import.meta.env.DEV bernilai false di build, jadi cabang ini dan nilainya tidak ikut ke produksi.
 */
function pasangTokenDebug(): void {
  if (import.meta.env.DEV && import.meta.env.VITE_APPCHECK_TOKEN_DEBUG) {
    (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string }).FIREBASE_APPCHECK_DEBUG_TOKEN = import.meta.env.VITE_APPCHECK_TOKEN_DEBUG;
  }
}

async function appCheck(): Promise<AppCheck> {
  pasangTokenDebug();
  appCheckTunggal ??= Promise.all([aplikasiFirebase(), import('firebase/app-check')]).then(
    ([aplikasi, { initializeAppCheck, ReCaptchaEnterpriseProvider }]) =>
      initializeAppCheck(aplikasi, {
        provider: new ReCaptchaEnterpriseProvider(import.meta.env.VITE_RECAPTCHA_KUNCI_SITUS ?? ''),
        isTokenAutoRefreshEnabled: true,
      }),
  );
  return appCheckTunggal;
}

/** Memastikan App Check aktif sebelum Firestore dipakai, supaya bacaan lacak ikut membawa tokennya. */
export async function siapkanAppCheck(): Promise<void> {
  if (!firebaseTersedia() || !import.meta.env.VITE_RECAPTCHA_KUNCI_SITUS) return;
  await appCheck();
}

/**
 * Token untuk kepala X-Firebase-AppCheck. undefined bila App Check belum disetel
 * (laptop dengan mode tiruan). Bila pengambilan token gagal, permintaan tetap dikirim
 * tanpa kepala dan server yang menolak; browser tidak memutuskan boleh atau tidak.
 * `sekaliPakai` untuk rute yang menghabiskan token (POST /api/token-live).
 */
export async function tokenAppCheck(sekaliPakai = false): Promise<string | undefined> {
  if (!firebaseTersedia() || !import.meta.env.VITE_RECAPTCHA_KUNCI_SITUS) return undefined;
  try {
    const { getToken, getLimitedUseToken } = await import('firebase/app-check');
    // Token sekali pakai tidak disimpan di cache dan bisa ditandai terpakai oleh server,
    // jadi token yang tersalin tidak bisa dipakai ulang untuk membuka sesi Live.
    if (sekaliPakai) return (await getLimitedUseToken(await appCheck())).token;
    return (await getToken(await appCheck(), false)).token;
  } catch {
    return undefined;
  }
}
