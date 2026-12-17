import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { GalatMasuk } from './tipe';
import type { KeadaanSesi, PenyediaSesi } from './tipe';
import { padaDitolakHak, PESAN_DIUSIR } from './usir';

interface NilaiSesi {
  keadaan: KeadaanSesi;
  masuk(email: string, kataSandi: string): Promise<void>;
  keluar(): Promise<void>;
}

const PESAN_BELUM_SIAP = 'Dasbor belum tersambung ke layanan masuk. Hubungi pengelola Tabe\'.';

async function muatPenyedia(): Promise<PenyediaSesi> {
  if (__MODE_TIRUAN__) {
    const { buatSesiTiruan } = await import('./sesi-tiruan');
    return buatSesiTiruan();
  }
  const { buatSesiFirebase } = await import('./sesi-firebase');
  return buatSesiFirebase();
}

const Konteks = createContext<NilaiSesi | null>(null);

export function PenyediaKonteksSesi({ children }: { children: ReactNode }) {
  const [keadaan, setKeadaan] = useState<KeadaanSesi>({ tahap: 'memeriksa' });
  const [penyedia, setPenyedia] = useState<PenyediaSesi | null>(null);

  useEffect(() => {
    const tanda = { hidup: true };
    const henti: { fungsi: (() => void) | null } = { fungsi: null };
    muatPenyedia()
      .then((hasil) => {
        if (!tanda.hidup) return;
        setPenyedia(hasil);
        henti.fungsi = hasil.pantau((baru) => {
          if (tanda.hidup) setKeadaan(baru);
        });
      })
      .catch(() => {
        if (tanda.hidup) setKeadaan({ tahap: 'keluar', pesan: PESAN_BELUM_SIAP });
      });
    return () => {
      tanda.hidup = false;
      henti.fungsi?.();
    };
  }, []);

  // Server atau Firestore menolak karena hak: keluarkan, lalu jelaskan di layar masuk.
  useEffect(() => {
    if (!penyedia) return undefined;
    const tanda = { hidup: true };
    const berhenti = padaDitolakHak(() => {
      void penyedia
        .keluar()
        .catch(() => undefined)
        .then(() => {
          if (tanda.hidup) setKeadaan({ tahap: 'keluar', pesan: PESAN_DIUSIR });
        });
    });
    return () => {
      tanda.hidup = false;
      berhenti();
    };
  }, [penyedia]);

  const masuk = useCallback(
    async (email: string, kataSandi: string) => {
      if (!penyedia) throw new GalatMasuk(PESAN_BELUM_SIAP);
      await penyedia.masuk(email, kataSandi);
    },
    [penyedia],
  );
  const keluar = useCallback(async () => {
    await penyedia?.keluar();
  }, [penyedia]);

  const nilai = useMemo(() => ({ keadaan, masuk, keluar }), [keadaan, masuk, keluar]);
  return <Konteks.Provider value={nilai}>{children}</Konteks.Provider>;
}

export function useSesi(): NilaiSesi {
  const nilai = useContext(Konteks);
  if (!nilai) throw new Error('useSesi dipakai di luar PenyediaKonteksSesi.');
  return nilai;
}
