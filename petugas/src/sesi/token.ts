import { GalatApi } from '../utilitas/galat';

/**
 * ID token Firebase untuk kepala Authorization. Diminta ke SDK tiap kali
 * (SDK yang memperbarui bila hampir kedaluwarsa); tidak disimpan di variabel,
 * localStorage, maupun log.
 */
export async function ambilTokenPetugas(): Promise<string> {
  const { ambilSambungan } = await import('./firebase');
  const pengguna = ambilSambungan().auth.currentUser;
  if (!pengguna) {
    throw new GalatApi({ kode: 'tidak_berhak', pesan: 'Sesi Anda sudah berakhir. Masuk lagi untuk melanjutkan.' });
  }
  return pengguna.getIdToken();
}

/**
 * Token App Check untuk kepala X-Firebase-AppCheck. undefined bila App Check belum disetel
 * atau token gagal diambil; permintaan tetap dikirim dan server yang memutuskan.
 */
export async function ambilTokenAppCheck(): Promise<string | undefined> {
  try {
    const [{ ambilSambungan }, { getToken }] = await Promise.all([import('./firebase'), import('firebase/app-check')]);
    const appCheck = ambilSambungan().appCheck;
    return appCheck ? (await getToken(appCheck, false)).token : undefined;
  } catch {
    return undefined;
  }
}
