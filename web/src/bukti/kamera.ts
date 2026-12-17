/**
 * Kamera langsung untuk halaman Kirim bukti. Foto bukti hanya boleh dari kamera saat itu juga:
 * tidak ada <input type="file">, sehingga galeri tidak bisa dipakai.
 */

export interface Kamera {
  nyalakan(video: HTMLVideoElement): Promise<void>;
  matikan(): void;
}

export interface TitikPerangkat {
  lintang: number;
  bujur: number;
  ketepatan_m: number;
}

const BATAS_TUNGGU_LOKASI_MS = 12_000;

export function buatKamera(): Kamera {
  let aliran: MediaStream | undefined;
  let giliran = 0;
  const matikan = (): void => {
    giliran += 1;
    aliran?.getTracks().forEach((jalur) => jalur.stop());
    aliran = undefined;
  };
  return {
    async nyalakan(video) {
      matikan();
      const milikku = giliran;
      const baru = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (milikku !== giliran) {
        baru.getTracks().forEach((jalur) => jalur.stop());
        throw new DOMException('Kamera dibatalkan', 'AbortError');
      }
      aliran = baru;
      video.srcObject = aliran;
      await video.play();
    },
    matikan,
  };
}

/** Titik HP saat foto diambil. Dibaca langsung dari perangkat, tidak bisa diketik. */
export function titikPerangkat(): Promise<TitikPerangkat> {
  return new Promise((selesai, gagal) => {
    if (!('geolocation' in navigator)) {
      gagal(new Error('tanpa geolokasi'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (posisi) => selesai({ lintang: posisi.coords.latitude, bujur: posisi.coords.longitude, ketepatan_m: Math.round(posisi.coords.accuracy) }),
      gagal,
      { enableHighAccuracy: true, timeout: BATAS_TUNGGU_LOKASI_MS, maximumAge: 0 },
    );
  });
}
