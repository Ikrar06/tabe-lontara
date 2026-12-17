import type { SesiTabe } from '@kontrak/tipe';

/**
 * Satu pintu bagi layar untuk mendapat sesi Tabe'. Layar hanya mengenal antarmuka SesiTabe
 * di kontrak; tidak ada layar yang mengimpor SDK Live.
 *
 * - VITE_LIVE_TIRUAN=1: sesi tiruan milik J4 (tanpa mikrofon, tanpa jaringan).
 * - Selain itu: web/src/live/sesi.ts milik jalur J3. Berkas itu dicari lewat glob supaya
 *   build tetap lolos selama J3 belum menaruhnya.
 */

type PembuatSesi = () => SesiTabe | Promise<SesiTabe>;

interface ModulSesi {
  buatSesi?: PembuatSesi;
  default?: PembuatSesi | SesiTabe;
  sesi?: SesiTabe;
}

export class SesiBelumAda extends Error {
  constructor() {
    super('Percakapan suara belum tersedia.');
    this.name = 'SesiBelumAda';
  }
}

const TIRUAN = import.meta.env.VITE_LIVE_TIRUAN === '1';
const modulLive = import.meta.glob<ModulSesi>('./live/sesi.ts');

const apakahSesi = (calon: unknown): calon is SesiTabe =>
  typeof calon === 'object' && calon !== null && typeof (calon as SesiTabe).mulai === 'function' && typeof (calon as SesiTabe).pada === 'function';

async function dariModul(modul: ModulSesi): Promise<SesiTabe> {
  if (typeof modul.buatSesi === 'function') return modul.buatSesi();
  if (typeof modul.default === 'function') return modul.default();
  if (apakahSesi(modul.default)) return modul.default;
  if (apakahSesi(modul.sesi)) return modul.sesi;
  throw new SesiBelumAda();
}

export function sesiTiruan(): boolean {
  return TIRUAN;
}

export async function buatSesi(): Promise<SesiTabe> {
  if (TIRUAN) return (await import('./tiruan/sesi-tiruan')).buatSesi();
  const muat = modulLive['./live/sesi.ts'];
  if (!muat) throw new SesiBelumAda();
  return dariModul(await muat());
}
