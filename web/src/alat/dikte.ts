/**
 * Dikte singkat lewat pengenal suara bawaan browser (Web Speech API), dipakai untuk
 * menyebut nomor aduan. Bukan sesi Live: tidak ada percakapan, hanya satu ucapan pendek.
 * Teks hasilnya tidak disimpan dan tidak dicatat.
 */

export type GalatDikte = 'izin' | 'sunyi' | 'internet' | 'lain';

interface HasilAlternatif {
  readonly transcript: string;
}
interface HasilSatu {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [indeks: number]: HasilAlternatif;
}
interface KejadianHasil {
  readonly resultIndex: number;
  readonly results: { readonly length: number; readonly [indeks: number]: HasilSatu };
}
interface KejadianGalat {
  readonly error: string;
}
interface Pengenal {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((kejadian: KejadianHasil) => void) | null;
  onerror: ((kejadian: KejadianGalat) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}
type PembuatPengenal = new () => Pengenal;

function pembuat(): PembuatPengenal | undefined {
  const jendela = window as unknown as { SpeechRecognition?: PembuatPengenal; webkitSpeechRecognition?: PembuatPengenal };
  return jendela.SpeechRecognition ?? jendela.webkitSpeechRecognition;
}

export function dikteTersedia(): boolean {
  return typeof window !== 'undefined' && pembuat() !== undefined;
}

const GALAT: Readonly<Record<string, GalatDikte>> = {
  'not-allowed': 'izin',
  'service-not-allowed': 'izin',
  'no-speech': 'sunyi',
  'audio-capture': 'izin',
  network: 'internet',
};

export interface PendengarDikte {
  /** Teks sementara dan akhir. `akhir` benar saat pengenal sudah yakin. */
  padaTeks(teks: string, akhir: boolean): void;
  padaGalat(jenis: GalatDikte): void;
  /** Selalu dipanggil sekali saat dikte berhenti, berhasil atau tidak. */
  padaSelesai(): void;
}

/** Mulai mendengar satu ucapan. Mengembalikan fungsi untuk berhenti lebih awal. */
export function mulaiDikte(pendengar: PendengarDikte): () => void {
  const Pembuat = pembuat();
  if (!Pembuat) {
    pendengar.padaGalat('lain');
    pendengar.padaSelesai();
    return () => undefined;
  }
  const pengenal = new Pembuat();
  pengenal.lang = 'id-ID';
  pengenal.interimResults = true;
  pengenal.continuous = false;
  pengenal.maxAlternatives = 1;

  let selesai = false;
  const tutup = (): void => {
    if (selesai) return;
    selesai = true;
    pengenal.onresult = null;
    pengenal.onerror = null;
    pengenal.onend = null;
    pendengar.padaSelesai();
  };

  pengenal.onresult = (kejadian) => {
    let teks = '';
    let akhir = false;
    for (let i = kejadian.resultIndex; i < kejadian.results.length; i += 1) {
      const hasil = kejadian.results[i];
      if (!hasil) continue;
      teks += hasil[0]?.transcript ?? '';
      akhir = akhir || hasil.isFinal;
    }
    pendengar.padaTeks(teks.trim(), akhir);
  };
  pengenal.onerror = (kejadian) => {
    if (kejadian.error === 'aborted') return;
    pendengar.padaGalat(GALAT[kejadian.error] ?? 'lain');
  };
  pengenal.onend = tutup;

  try {
    pengenal.start();
  } catch {
    pendengar.padaGalat('lain');
    tutup();
  }

  return () => {
    if (selesai) return;
    pengenal.abort();
    tutup();
  };
}
