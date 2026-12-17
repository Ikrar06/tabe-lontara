import { useCallback, useEffect, useState } from 'react';
import { pesanGalat } from './galat';

/** true selama browser merasa tersambung. Tombol pengubah data dimatikan saat false. */
export function useDaring(): boolean {
  const [daring, setDaring] = useState<boolean>(() => navigator.onLine);
  useEffect(() => {
    const nyala = () => setDaring(true);
    const mati = () => setDaring(false);
    window.addEventListener('online', nyala);
    window.addEventListener('offline', mati);
    return () => {
      window.removeEventListener('online', nyala);
      window.removeEventListener('offline', mati);
    };
  }, []);
  return daring;
}

export interface Aksi {
  sibuk: boolean;
  galat: string | null;
  /** Menjalankan satu permintaan; true bila berhasil. Galat ditangkap dan disimpan sebagai kalimat layar. */
  jalankan(kerja: () => Promise<void>): Promise<boolean>;
  bersihkan(): void;
}

/** Keadaan satu tombol pengubah data: sedang berjalan, gagal dengan pesan, atau diam. */
export function useAksi(): Aksi {
  const [keadaan, setKeadaan] = useState<{ sibuk: boolean; galat: string | null }>({ sibuk: false, galat: null });

  const jalankan = useCallback(async (kerja: () => Promise<void>): Promise<boolean> => {
    setKeadaan({ sibuk: true, galat: null });
    try {
      await kerja();
      setKeadaan({ sibuk: false, galat: null });
      return true;
    } catch (galat) {
      setKeadaan({ sibuk: false, galat: pesanGalat(galat) });
      return false;
    }
  }, []);
  const bersihkan = useCallback(() => setKeadaan({ sibuk: false, galat: null }), []);

  return { ...keadaan, jalankan, bersihkan };
}

/** Jam yang berdetak tiap menit, supaya "5 menit lalu" ikut bergerak. */
export function useMenitIni(): number {
  const [kini, setKini] = useState<number>(() => Date.now());
  useEffect(() => {
    const pengatur = window.setInterval(() => setKini(Date.now()), 60_000);
    return () => window.clearInterval(pengatur);
  }, []);
  return kini;
}
