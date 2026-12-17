/**
 * Membacakan naskah dengan mesin suara browser, satu kalimat per ucapan, dan bisa dihentikan.
 *
 * Kalimat diucapkan berurutan: kalimat berikutnya baru dikirim setelah yang sebelumnya selesai.
 * Mengantre semuanya sekaligus membuat Chrome kadang berhenti di tengah, karena objek ucapan
 * yang tidak dirujuk lagi dibuang sebelum sempat diucapkan dan onend tidak pernah datang.
 */

export const BISA_MEMBACA = typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Sedikit lebih pelan dari bawaan supaya nama jalan dan kelurahan jelas terdengar. */
const LAJU = 0.95;
/** Penjaga waktu: perkiraan lama ucapan per huruf, ditambah kelonggaran. */
const MS_PER_HURUF = 110;
const KELONGGARAN_MS = 4000;
/** Jeda sebelum ucapan pertama; speak() tepat setelah cancel() kadang diabaikan Chrome. */
const JEDA_AWAL_MS = 60;

type MesinSuara = Pick<SpeechSynthesis, 'speak' | 'cancel' | 'getVoices'>;

export interface AlatSuara {
  mesin: MesinSuara;
  Ucapan: typeof SpeechSynthesisUtterance;
  tunda(fungsi: () => void, ms: number): number;
  batalTunda(id: number): void;
}

function alatBrowser(): AlatSuara | undefined {
  if (!BISA_MEMBACA) return undefined;
  return {
    mesin: window.speechSynthesis,
    Ucapan: window.SpeechSynthesisUtterance,
    tunda: (fungsi, ms) => window.setTimeout(fungsi, ms),
    batalTunda: (id) => window.clearTimeout(id),
  };
}

function suaraIndonesia(mesin: MesinSuara): SpeechSynthesisVoice | undefined {
  const id = mesin.getVoices().filter((suara) => suara.lang.replace('_', '-').toLowerCase().startsWith('id'));
  return id.find((suara) => suara.localService) ?? id[0];
}

export interface Pembaca {
  mulai(naskah: readonly string[]): void;
  henti(): void;
}

export function buatPembaca(padaUbah: (sedang: boolean) => void, alat: AlatSuara | undefined = alatBrowser()): Pembaca {
  let giliran = 0;
  let penjaga: number | undefined;
  /** Rujukan ke ucapan yang sedang berjalan supaya tidak dibuang sebelum selesai. */
  let sedangDiucap: SpeechSynthesisUtterance | undefined;

  const lepasPenjaga = (): void => {
    if (penjaga !== undefined) alat?.batalTunda(penjaga);
    penjaga = undefined;
  };

  const henti = (): void => {
    giliran += 1;
    lepasPenjaga();
    if (sedangDiucap) {
      sedangDiucap.onend = null;
      sedangDiucap.onerror = null;
    }
    sedangDiucap = undefined;
    alat?.mesin.cancel();
    padaUbah(false);
  };

  const mulai = (naskah: readonly string[]): void => {
    henti();
    if (!alat || naskah.length === 0) return;
    const ini = giliran;
    const suara = suaraIndonesia(alat.mesin);
    let urutan = 0;

    const ucapkan = (): void => {
      if (ini !== giliran) return;
      const kalimat = naskah[urutan];
      urutan += 1;
      if (kalimat === undefined) {
        sedangDiucap = undefined;
        padaUbah(false);
        return;
      }
      let sudah = false;
      const lanjut = (): void => {
        if (sudah || ini !== giliran) return;
        sudah = true;
        lepasPenjaga();
        ucapkan();
      };
      const ucapan = new alat.Ucapan(kalimat);
      ucapan.lang = 'id-ID';
      ucapan.rate = LAJU;
      if (suara) ucapan.voice = suara;
      ucapan.onend = lanjut;
      ucapan.onerror = lanjut;
      sedangDiucap = ucapan;
      alat.mesin.speak(ucapan);
      penjaga = alat.tunda(lanjut, kalimat.length * MS_PER_HURUF + KELONGGARAN_MS);
    };

    padaUbah(true);
    penjaga = alat.tunda(ucapkan, JEDA_AWAL_MS);
  };

  return { mulai, henti };
}
