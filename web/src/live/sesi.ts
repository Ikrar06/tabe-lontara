import type { KartuAduan, KejadianSesi, SesiTabe } from '@kontrak/tipe';

/**
 * Sesi Tabe' untuk jalur suara. Dimuat web/src/sesi.ts bila VITE_LIVE_TIRUAN bukan 1;
 * percakapan contoh untuk mode tiruan ada di web/src/tiruan/sesi-tiruan.ts.
 *
 * Kerangka K0: belum menyambung ke Gemini Live. mulai() selalu gagal, sehingga layar Bicara
 * menawarkan lanjut dengan mengetik, sama seperti saat berkas ini belum ada. Token dari
 * POST /api/token-live, audio, dan fungsi Live diisi di butir A2.
 */

type Penangan<K extends keyof KejadianSesi> = (data: KejadianSesi[K]) => void;
type DaftarPenangan = { [K in keyof KejadianSesi]: Set<Penangan<K>> };

const PESAN_BELUM_TERSAMBUNG = 'Percakapan suara belum tersambung.';

export function buatSesi(): SesiTabe {
  // Kejadian baru dipancarkan setelah sesi Live tersambung (A2).
  const penangan: DaftarPenangan = {
    teks: new Set(),
    tingkatSuara: new Set(),
    kartuBerubah: new Set(),
    gambarDiambil: new Set(),
    keadaan: new Set(),
    diam: new Set(),
    galat: new Set(),
  };
  let kartu: KartuAduan = { foto: [] };

  return {
    async mulai(opsi) {
      const awal: KartuAduan = opsi?.kartu ?? { foto: [] };
      kartu = { ...awal, foto: [...awal.foto] };
      // Menolak, bukan memancarkan `terputus`: layar Bicara membaca `terputus` sebagai sinyal lemah.
      throw new Error(PESAN_BELUM_TERSAMBUNG);
    },
    berhenti() {
      // Belum ada mikrofon, sambungan, atau pewaktu yang perlu dihentikan.
    },
    async nyalakanKamera() {
      throw new Error(PESAN_BELUM_TERSAMBUNG);
    },
    matikanKamera() {
      // Kamera belum pernah dinyalakan.
    },
    pada(kejadian, p) {
      penangan[kejadian].add(p);
      return () => {
        penangan[kejadian].delete(p);
      };
    },
    kartu() {
      return kartu;
    },
  };
}
