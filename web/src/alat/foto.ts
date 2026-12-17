import { BATAS } from '@kontrak/tipe';

/**
 * Kompres foto di HP menjadi JPEG sekitar 200 sampai 300 KB sebelum masuk kartu (kontrak/api.md).
 * Menggambar ulang di kanvas juga membuang EXIF, termasuk koordinat di dalam berkas foto.
 */

const SISI_TERPANJANG = [1600, 1280, 1024, 800] as const;
const MUTU = [0.8, 0.7, 0.6, 0.5] as const;
const SASARAN_BYTE = 300_000;

const ukuranByte = (dataUrl: string): number => Math.floor(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);

function gambar(sumber: CanvasImageSource, lebar: number, tinggi: number, sisi: number, mutu: number): string | undefined {
  const skala = Math.min(1, sisi / Math.max(lebar, tinggi));
  const kanvas = document.createElement('canvas');
  kanvas.width = Math.max(1, Math.round(lebar * skala));
  kanvas.height = Math.max(1, Math.round(tinggi * skala));
  const konteks = kanvas.getContext('2d');
  if (!konteks) return undefined;
  konteks.drawImage(sumber, 0, 0, kanvas.width, kanvas.height);
  return kanvas.toDataURL('image/jpeg', mutu);
}

function kompres(sumber: CanvasImageSource, lebar: number, tinggi: number): string | undefined {
  let terkecil: string | undefined;
  for (const sisi of SISI_TERPANJANG) {
    for (const mutu of MUTU) {
      const hasil = gambar(sumber, lebar, tinggi, sisi, mutu);
      if (!hasil) return undefined;
      if (ukuranByte(hasil) <= SASARAN_BYTE) return hasil;
      terkecil = hasil;
    }
  }
  return terkecil && ukuranByte(terkecil) <= BATAS.foto_byte ? terkecil : undefined;
}

/** Berkas dari kamera atau galeri menjadi data URL JPEG. undefined bila berkas bukan gambar atau gagal dibaca. */
export async function kompresBerkas(berkas: Blob): Promise<string | undefined> {
  if (!berkas.type.startsWith('image/')) return undefined;
  try {
    const bitmap = await createImageBitmap(berkas);
    try {
      return kompres(bitmap, bitmap.width, bitmap.height);
    } finally {
      bitmap.close();
    }
  } catch {
    return undefined;
  }
}

/** Bingkai dari elemen video (kamera langsung) menjadi data URL JPEG. */
export function kompresBingkai(video: HTMLVideoElement): string | undefined {
  if (video.videoWidth === 0 || video.videoHeight === 0) return undefined;
  return kompres(video, video.videoWidth, video.videoHeight);
}

/** Data URL apa pun (misalnya dari kejadian gambarDiambil) dikompres ulang ke batas kontrak. */
export async function kompresDataUrl(dataUrl: string): Promise<string | undefined> {
  if (!dataUrl.startsWith('data:image/')) return undefined;
  try {
    const koma = dataUrl.indexOf(',');
    const jenis = /^data:(image\/[a-z+.-]+);base64$/.exec(dataUrl.slice(0, koma))?.[1];
    if (!jenis) return undefined;
    const biner = atob(dataUrl.slice(koma + 1));
    const byte = Uint8Array.from(biner, (huruf) => huruf.charCodeAt(0));
    return await kompresBerkas(new Blob([byte], { type: jenis }));
  } catch {
    return undefined;
  }
}
