/** Membacakan naskah dengan mesin suara browser, satu kalimat per ucapan, dan bisa dihentikan. */

export const BISA_MEMBACA = typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Sedikit lebih pelan dari bawaan supaya nama jalan dan kelurahan jelas terdengar. */
const LAJU = 0.95;

function suaraIndonesia(): SpeechSynthesisVoice | undefined {
  const semua = window.speechSynthesis.getVoices();
  const id = semua.filter((suara) => suara.lang.replace('_', '-').toLowerCase().startsWith('id'));
  return id.find((suara) => suara.localService) ?? id[0];
}

export interface Pembaca {
  mulai(naskah: readonly string[]): void;
  henti(): void;
}

export function buatPembaca(padaUbah: (sedang: boolean) => void): Pembaca {
  let giliran = 0;
  const henti = (): void => {
    giliran += 1;
    if (BISA_MEMBACA) window.speechSynthesis.cancel();
    padaUbah(false);
  };
  const mulai = (naskah: readonly string[]): void => {
    henti();
    if (!BISA_MEMBACA || naskah.length === 0) return;
    const ini = giliran;
    const suara = suaraIndonesia();
    naskah.forEach((kalimat, i) => {
      const ucapan = new SpeechSynthesisUtterance(kalimat);
      ucapan.lang = 'id-ID';
      ucapan.rate = LAJU;
      if (suara) ucapan.voice = suara;
      if (i === naskah.length - 1) ucapan.onend = () => ini === giliran && padaUbah(false);
      ucapan.onerror = () => ini === giliran && padaUbah(false);
      window.speechSynthesis.speak(ucapan);
    });
    padaUbah(true);
  };
  return { mulai, henti };
}
