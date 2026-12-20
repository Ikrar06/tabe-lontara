import urlPemrosesMik from './pemroses-mik.ts?worker&url';

/**
 * Suara untuk sesi Live: mikrofon ke PCM 16 kHz, dan jawaban Tabe' (PCM 24 kHz) diputar berurutan
 * tanpa tumpang tindih. Satu AudioContext dipakai untuk keduanya; laju perangkat bebas, karena
 * worklet menurunkan laju masukan dan AudioBuffer 24 kHz disesuaikan browser saat diputar.
 */

/** Format masukan audio Live API. */
export const MIME_MIK = 'audio/pcm;rate=16000';
const LAJU_JAWABAN_BAWAAN = 24_000;
/** Jeda kecil sebelum potongan pertama, supaya potongan berikutnya sempat tiba tanpa celah. */
const JEDA_AWAL_DETIK = 0.05;

export function buatKonteksAudio(): AudioContext {
  return new AudioContext({ latencyHint: 'interactive' });
}

/** Penolakan izin dilempar apa adanya (DOMException NotAllowedError atau SecurityError). */
export function mintaMikrofon(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
}

function keBase64(buffer: ArrayBuffer): string {
  const bita = new Uint8Array(buffer);
  let biner = '';
  for (let i = 0; i < bita.length; i += 0x8000) {
    biner += String.fromCharCode(...bita.subarray(i, i + 0x8000));
  }
  return btoa(biner);
}

function dariBase64(data: string): Int16Array {
  const biner = atob(data);
  const bita = new Uint8Array(biner.length - (biner.length % 2));
  for (let i = 0; i < bita.length; i++) bita[i] = biner.charCodeAt(i);
  return new Int16Array(bita.buffer);
}

/** Mengalirkan mikrofon ke `kirim` (base64 PCM 16 kHz) sampai fungsi yang dikembalikan dipanggil. */
export async function alirkanMikrofon(konteks: AudioContext, aliran: MediaStream, kirim: (data: string) => void): Promise<() => void> {
  await konteks.audioWorklet.addModule(urlPemrosesMik);
  const sumber = konteks.createMediaStreamSource(aliran);
  const pemroses = new AudioWorkletNode(konteks, 'tabe-mik', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
  // Disambung ke tujuan lewat penguat nol supaya browser terus menjalankan worklet tanpa memutar suara mikrofon.
  const senyap = konteks.createGain();
  senyap.gain.value = 0;
  pemroses.port.onmessage = (kejadian: MessageEvent<ArrayBuffer>) => kirim(keBase64(kejadian.data));
  sumber.connect(pemroses);
  pemroses.connect(senyap);
  senyap.connect(konteks.destination);
  return () => {
    pemroses.port.onmessage = null;
    sumber.disconnect();
    pemroses.disconnect();
    senyap.disconnect();
  };
}

export class PemutarSuara {
  private readonly keluaran: GainNode;
  private readonly penganalisis: AnalyserNode;
  private readonly sampelAnalisis: Float32Array<ArrayBuffer>;
  private readonly aktif = new Set<AudioBufferSourceNode>();
  private berikut = 0;

  /** `padaHabis` dipanggil saat potongan terakhir di antrean selesai diputar (bukan saat dihentikan). */
  constructor(
    private readonly konteks: AudioContext,
    private readonly padaHabis: () => void,
  ) {
    this.penganalisis = konteks.createAnalyser();
    this.penganalisis.fftSize = 512;
    this.sampelAnalisis = new Float32Array(this.penganalisis.fftSize);
    this.keluaran = konteks.createGain();
    this.keluaran.connect(this.penganalisis);
    this.penganalisis.connect(konteks.destination);
  }

  get sedangBicara(): boolean {
    return this.aktif.size > 0;
  }

  /** Menambah satu potongan PCM 16 bit (base64) ke antrean. `mime` misalnya "audio/pcm;rate=24000". */
  putar(data: string, mime: string | undefined): void {
    const sampel = dariBase64(data);
    if (sampel.length === 0) return;
    const laju = Number(/rate=(\d+)/.exec(mime ?? '')?.[1] ?? LAJU_JAWABAN_BAWAAN) || LAJU_JAWABAN_BAWAAN;
    const penyangga = this.konteks.createBuffer(1, sampel.length, laju);
    const saluran = penyangga.getChannelData(0);
    for (let i = 0; i < sampel.length; i++) saluran[i] = (sampel[i] ?? 0) / 0x8000;
    const sumber = this.konteks.createBufferSource();
    sumber.buffer = penyangga;
    sumber.connect(this.keluaran);
    const sekarang = this.konteks.currentTime;
    const mulai = this.berikut > sekarang ? this.berikut : sekarang + JEDA_AWAL_DETIK;
    this.berikut = mulai + penyangga.duration;
    sumber.onended = () => {
      this.aktif.delete(sumber);
      if (this.aktif.size === 0) this.padaHabis();
    };
    this.aktif.add(sumber);
    sumber.start(mulai);
  }

  /** Menghentikan suara dan mengosongkan antrean, misalnya saat warga menyela. */
  hentikan(): void {
    for (const sumber of this.aktif) {
      sumber.onended = null;
      try {
        sumber.stop();
      } catch {
        // Sudah berhenti.
      }
      sumber.disconnect();
    }
    this.aktif.clear();
    this.berikut = 0;
  }

  /** 0 sampai 4, untuk bentuk mulut maskot. */
  tingkat(): number {
    if (!this.sedangBicara) return 0;
    this.penganalisis.getFloatTimeDomainData(this.sampelAnalisis);
    let jumlah = 0;
    for (const s of this.sampelAnalisis) jumlah += s * s;
    const rms = Math.sqrt(jumlah / this.sampelAnalisis.length);
    return Math.min(4, Math.round(rms * 20));
  }

  lepas(): void {
    this.hentikan();
    this.keluaran.disconnect();
    this.penganalisis.disconnect();
  }
}
