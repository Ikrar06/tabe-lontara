import { useEffect, useState } from 'react';
import type { Aduan, Bukti, Jejak, Kasus, Ringkasan } from '@kontrak/tipe';
import { ambilSumberData } from './indeks';
import type { Berhenti, PadaData, PadaGalat, SumberData } from './tipe';

export type Pantauan<T> =
  | { keadaan: 'memuat' }
  | { keadaan: 'siap'; data: T }
  | { keadaan: 'galat'; galat: unknown };

type Langganan<T> = (sumber: SumberData, padaData: PadaData<T>, padaGalat: PadaGalat) => Berhenti;

const MEMUAT = { keadaan: 'memuat' } as const;

/**
 * Berlangganan ke sumber data selama komponen hidup. `kunci` berubah berarti
 * langganan lama dihentikan dan yang baru dibuka; `null` berarti tidak memantau.
 */
function usePantau<T>(kunci: string | null, langgan: Langganan<T>, ulang: number): Pantauan<T> {
  // `ulang` ikut menjadi tanda, supaya "Coba lagi" langsung kembali ke keadaan memuat.
  const tandaHasil = kunci === null ? null : `${kunci}#${ulang}`;
  const [hasil, setHasil] = useState<{ kunci: string | null; nilai: Pantauan<T> }>({ kunci: tandaHasil, nilai: MEMUAT });

  useEffect(() => {
    if (kunci === null) return undefined;
    const tanda = { hidup: true };
    const henti: { fungsi: Berhenti | null } = { fungsi: null };
    const setel = (nilai: Pantauan<T>) => {
      if (tanda.hidup) setHasil({ kunci: tandaHasil, nilai });
    };
    ambilSumberData()
      .then((sumber) => {
        if (!tanda.hidup) return;
        henti.fungsi = langgan(
          sumber,
          (data) => setel({ keadaan: 'siap', data }),
          (galat) => setel({ keadaan: 'galat', galat }),
        );
      })
      .catch((galat: unknown) => setel({ keadaan: 'galat', galat }));
    return () => {
      tanda.hidup = false;
      henti.fungsi?.();
    };
    // `langgan` sengaja tidak masuk daftar: identitasnya ditentukan `kunci`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kunci, ulang]);

  return hasil.kunci === tandaHasil ? hasil.nilai : MEMUAT;
}

export function useKasus(ulang = 0): Pantauan<Kasus[]> {
  return usePantau('kasus', (sumber, data, galat) => sumber.pantauKasus(data, galat), ulang);
}

export function useJejak(idKasus: string | null, ulang = 0): Pantauan<Jejak[]> {
  return usePantau(
    idKasus === null ? null : `jejak:${idKasus}`,
    (sumber, data, galat) => sumber.pantauJejak(idKasus ?? '', data, galat),
    ulang,
  );
}

export function useAduan(idKasus: string | null, ulang = 0): Pantauan<Aduan[]> {
  return usePantau(
    idKasus === null ? null : `aduan:${idKasus}`,
    (sumber, data, galat) => sumber.pantauAduan(idKasus ?? '', data, galat),
    ulang,
  );
}

export function useBukti(ulang = 0): Pantauan<Bukti[]> {
  return usePantau('bukti', (sumber, data, galat) => sumber.pantauBukti(data, galat), ulang);
}

export function useRingkasan(ulang = 0): Pantauan<Ringkasan | null> {
  return usePantau('ringkasan', (sumber, data, galat) => sumber.pantauRingkasan(data, galat), ulang);
}

/** Alamat foto siap muat; null selama diurai atau bila gagal. */
export function useAlamatFoto(alamat: string | undefined): { url: string | null; gagal: boolean } {
  const [hasil, setHasil] = useState<{ alamat: string | undefined; url: string | null; gagal: boolean }>({
    alamat,
    url: null,
    gagal: false,
  });

  useEffect(() => {
    if (!alamat) return undefined;
    const tanda = { hidup: true };
    ambilSumberData()
      .then((sumber) => sumber.alamatFoto(alamat))
      .then((url) => {
        if (tanda.hidup) setHasil({ alamat, url, gagal: false });
      })
      .catch(() => {
        if (tanda.hidup) setHasil({ alamat, url: null, gagal: true });
      });
    return () => {
      tanda.hidup = false;
    };
  }, [alamat]);

  return hasil.alamat === alamat ? { url: hasil.url, gagal: hasil.gagal } : { url: null, gagal: false };
}
