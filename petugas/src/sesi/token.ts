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
