import type { SumberData } from './tipe';

async function muat(): Promise<SumberData> {
  if (__MODE_TIRUAN__) {
    const { sumberTiruan } = await import('./tiruan');
    return sumberTiruan;
  }
  const { buatSumberFirestore } = await import('./firestore');
  return buatSumberFirestore();
}

/** Dibuat saat pertama diminta (sesudah login), tidak saat modul dimuat. */
function buatPemuat(): () => Promise<SumberData> {
  const simpan: { janji: Promise<SumberData> | null } = { janji: null };
  return () => {
    const janji = simpan.janji ?? muat();
    simpan.janji = janji;
    janji.catch(() => {
      simpan.janji = null;
    });
    return janji;
  };
}

export const ambilSumberData: () => Promise<SumberData> = buatPemuat();
