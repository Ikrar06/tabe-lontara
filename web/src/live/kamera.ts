import { kompresBingkai } from '../alat/foto';

/**
 * Kamera langsung untuk sesi Live (J3b, butir B1).
 *
 * Dipakai web/src/live/sesi.ts: nyalakanKamera menyalakan kamera dan mengalirkan bingkai ke sesi,
 * matikanKamera menghentikannya, dan ambil_gambar (konteks.ambilGambar di fungsi.ts) memotret.
 *
 * Bingkai ke model kecil dan jarang (sisi terpanjang 768, sekitar 1 per detik, berhenti saat tab
 * di belakang). Foto untuk kartu diambil resolusi penuh lalu dikompres ke batas kontrak. Kamera
 * hanya menyala saat warga menekan tombol, dan aliran dihentikan tuntas saat dimatikan.
 */

/** Sisi terpanjang bingkai yang dikirim ke model; Live API menyarankan 768 x 768. */
const SISI_BINGKAI_LIVE = 768;
const MUTU_BINGKAI_LIVE = 0.6;
export const SELANG_BINGKAI_MS = 1000;

export interface BingkaiLive {
  /** JPEG base64 tanpa awalan data URL, bentuk Blob untuk sendRealtimeInput({ video }). */
  data: string;
  mimeType: 'image/jpeg';
}

export interface Kamera {
  nyalakan(video: HTMLVideoElement): Promise<void>;
  matikan(): void;
  menyala(): boolean;
  /** Bingkai kecil untuk model, atau undefined bila kamera mati atau video belum siap. */
  bingkaiLive(): BingkaiLive | undefined;
  /** Data URL JPEG resolusi penuh yang sudah dikompres ke batas kontrak, untuk ambil_gambar. */
  ambilGambar(): string | undefined;
}

export type SebabGalatKamera = 'ditolak' | 'tidak_ada' | 'tidak_didukung' | 'gagal';

export class GalatKamera extends Error {
  readonly sebab: SebabGalatKamera;

  constructor(sebab: SebabGalatKamera) {
    super(`Kamera ${sebab}`);
    this.name = 'GalatKamera';
    this.sebab = sebab;
  }
}

function sebabGalat(galat: unknown): SebabGalatKamera {
  const nama = galat instanceof DOMException ? galat.name : '';
  if (nama === 'NotAllowedError' || nama === 'SecurityError') return 'ditolak';
  if (nama === 'NotFoundError' || nama === 'OverconstrainedError') return 'tidak_ada';
  return 'gagal';
}

export function buatKamera(media: MediaDevices | undefined = globalThis.navigator?.mediaDevices): Kamera {
  let aliran: MediaStream | undefined;
  let elemen: HTMLVideoElement | undefined;
  let kanvas: HTMLCanvasElement | undefined;

  const matikan = (): void => {
    aliran?.getTracks().forEach((jalur) => jalur.stop());
    aliran = undefined;
    if (elemen) {
      elemen.pause();
      elemen.srcObject = null;
    }
    elemen = undefined;
  };

  const siap = (): HTMLVideoElement | undefined =>
    aliran && elemen && elemen.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && elemen.videoWidth > 0 ? elemen : undefined;

  return {
    async nyalakan(video) {
      if (!media?.getUserMedia) throw new GalatKamera('tidak_didukung');
      matikan();
      try {
        // Kamera belakang bila ada; laptop tanpa kamera belakang memakai kamera yang ada.
        aliran = await media.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        });
      } catch (galat) {
        throw new GalatKamera(sebabGalat(galat));
      }
      elemen = video;
      video.muted = true;
      video.playsInline = true;
      video.srcObject = aliran;
      try {
        await video.play();
      } catch (galat) {
        matikan();
        throw new GalatKamera(sebabGalat(galat));
      }
    },
    matikan,
    menyala: () => aliran !== undefined,
    bingkaiLive() {
      const video = siap();
      if (!video) return undefined;
      const skala = Math.min(1, SISI_BINGKAI_LIVE / Math.max(video.videoWidth, video.videoHeight));
      kanvas ??= document.createElement('canvas');
      kanvas.width = Math.round(video.videoWidth * skala);
      kanvas.height = Math.round(video.videoHeight * skala);
      const konteks = kanvas.getContext('2d');
      if (!konteks) return undefined;
      konteks.drawImage(video, 0, 0, kanvas.width, kanvas.height);
      const dataUrl = kanvas.toDataURL('image/jpeg', MUTU_BINGKAI_LIVE);
      return { data: dataUrl.slice(dataUrl.indexOf(',') + 1), mimeType: 'image/jpeg' };
    },
    ambilGambar() {
      const video = siap();
      return video ? kompresBingkai(video) : undefined;
    },
  };
}

/**
 * Mengirim bingkai sekitar sekali per selang selama kamera menyala dan tab terlihat.
 * Mengembalikan fungsi untuk berhenti. Kegagalan kirim satu bingkai tidak menghentikan aliran.
 */
export function alirkanBingkai(kamera: Pick<Kamera, 'menyala' | 'bingkaiLive'>, kirim: (bingkai: BingkaiLive) => void, selangMs = SELANG_BINGKAI_MS): () => void {
  const pewaktu = setInterval(() => {
    if (!kamera.menyala() || globalThis.document?.hidden) return;
    const bingkai = kamera.bingkaiLive();
    if (!bingkai) return;
    try {
      kirim(bingkai);
    } catch {
      // Sambungan sedang putus; sesi.ts yang menangani terputus. Bingkai berikutnya dicoba lagi.
    }
  }, selangMs);
  return () => clearInterval(pewaktu);
}
