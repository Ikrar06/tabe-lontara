import { useCallback, useEffect, useState } from 'react';

/** Navigasi antarmenu cukup dengan hash: "#/aduan/K-031". Tanpa pustaka router. */
export type Menu = 'beranda' | 'aduan' | 'peta' | 'bukti';

export interface Rute {
  menu: Menu;
  id: string | null;
}

const MENU: readonly Menu[] = ['beranda', 'aduan', 'peta', 'bukti'];
const BAWAAN: Rute = { menu: 'aduan', id: null };

function uraiHash(hash: string): Rute {
  const [, menu = '', id = ''] = hash.replace(/^#/, '').split('/');
  if (!(MENU as readonly string[]).includes(menu)) return BAWAAN;
  let idBersih = '';
  try {
    idBersih = decodeURIComponent(id);
  } catch {
    idBersih = '';
  }
  return { menu: menu as Menu, id: idBersih === '' ? null : idBersih };
}

export function hashRute(rute: Rute): string {
  return rute.id ? `#/${rute.menu}/${encodeURIComponent(rute.id)}` : `#/${rute.menu}`;
}

export function useRute(): { rute: Rute; buka(rute: Rute): void } {
  const [rute, setRute] = useState<Rute>(() => uraiHash(window.location.hash));

  useEffect(() => {
    const ubah = () => setRute(uraiHash(window.location.hash));
    window.addEventListener('hashchange', ubah);
    return () => window.removeEventListener('hashchange', ubah);
  }, []);

  const buka = useCallback((tujuan: Rute) => {
    window.location.hash = hashRute(tujuan);
  }, []);

  return { rute, buka };
}
