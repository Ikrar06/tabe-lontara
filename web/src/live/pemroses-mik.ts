/**
 * AudioWorklet mikrofon untuk sesi Live. Dimuat audio.ts lewat `?worker&url`, sehingga Vite
 * membundelnya menjadi berkas tersendiri dari asal yang sama (CSP script-src tidak mengizinkan blob:).
 *
 * Suara mikrofon pada laju perangkat (biasanya 48 kHz) diturunkan ke 16 kHz dengan rata-rata
 * per jendela, diubah ke PCM 16 bit, lalu dikirim ke utas utama per 100 ms. Format ini yang
 * diminta Live API untuk masukan audio ("audio/pcm;rate=16000").
 */

// Lingkup AudioWorkletGlobalScope tidak ada di lib DOM TypeScript.
declare const sampleRate: number;
declare function registerProcessor(nama: string, kelas: new () => unknown): void;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}

const LAJU_TUJUAN = 16_000;
const SAMPEL_PER_POTONG = 1_600;

class PemrosesMik extends AudioWorkletProcessor {
  private readonly rasio = Math.max(1, sampleRate / LAJU_TUJUAN);
  private jumlah = 0;
  private cacah = 0;
  /** Sisa jendela rata-rata yang belum terisi, dalam sampel masukan. */
  private sisa = this.rasio;
  private potong = new Int16Array(SAMPEL_PER_POTONG);
  private terisi = 0;

  process(masukan: Float32Array[][]): boolean {
    const saluran = masukan[0]?.[0];
    if (!saluran) return true;
    for (let i = 0; i < saluran.length; i++) {
      this.jumlah += saluran[i] ?? 0;
      this.cacah += 1;
      this.sisa -= 1;
      if (this.sisa > 0) continue;
      this.sisa += this.rasio;
      const rata = Math.max(-1, Math.min(1, this.jumlah / this.cacah));
      this.jumlah = 0;
      this.cacah = 0;
      this.potong[this.terisi++] = rata < 0 ? rata * 0x8000 : rata * 0x7fff;
      if (this.terisi === SAMPEL_PER_POTONG) {
        const siap = this.potong;
        this.port.postMessage(siap.buffer, [siap.buffer]);
        this.potong = new Int16Array(SAMPEL_PER_POTONG);
        this.terisi = 0;
      }
    }
    return true;
  }
}

registerProcessor('tabe-mik', PemrosesMik);

export {};
