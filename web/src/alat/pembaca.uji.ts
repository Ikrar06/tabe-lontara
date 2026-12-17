import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buatPembaca } from './pembaca.ts';
import type { AlatSuara } from './pembaca.ts';

interface UcapanPalsu {
  text: string;
  lang: string;
  rate: number;
  voice: unknown;
  onend: (() => void) | null;
  onerror: ((kejadian: { error: string }) => void) | null;
}

/** Mesin suara palsu: mencatat yang diucapkan; selesaikan() memicu onend ucapan terakhir. */
function mesinPalsu(opsi: { diamSaja?: boolean } = {}) {
  const diucap: UcapanPalsu[] = [];
  const jadwal: Array<() => void> = [];
  const alat: AlatSuara = {
    mesin: {
      speak: (u: SpeechSynthesisUtterance) => void diucap.push(u as unknown as UcapanPalsu),
      cancel: () => undefined,
      getVoices: () => [],
    },
    Ucapan: class {
      text: string;
      lang = '';
      rate = 1;
      voice: unknown = null;
      onend: (() => void) | null = null;
      onerror: ((kejadian: { error: string }) => void) | null = null;
      constructor(teks: string) {
        this.text = teks;
      }
    } as unknown as typeof SpeechSynthesisUtterance,
    tunda: (fungsi) => {
      jadwal.push(fungsi);
      return jadwal.length;
    },
    batalTunda: () => undefined,
  };
  /** Menjalankan tugas tertunda yang sudah terjadwal saat ini saja, seperti satu putaran waktu. */
  const jalankanJadwal = (): void => {
    jadwal.splice(0).forEach((fungsi) => fungsi());
  };
  const selesaikan = (): void => {
    if (!opsi.diamSaja) diucap.at(-1)?.onend?.();
  };
  return { alat, diucap, jalankanJadwal, selesaikan };
}

test('kalimat diucapkan satu per satu sampai habis, lalu tombol kembali', () => {
  const { alat, diucap, selesaikan, jalankanJadwal } = mesinPalsu();
  const keadaan: boolean[] = [];
  const pembaca = buatPembaca((sedang) => keadaan.push(sedang), alat);
  pembaca.mulai(['Satu.', 'Dua.', 'Alamat: Kelurahan Mariso.']);
  jalankanJadwal();
  assert.deepEqual(diucap.map((u) => u.text), ['Satu.']);
  selesaikan();
  selesaikan();
  assert.deepEqual(diucap.map((u) => u.text), ['Satu.', 'Dua.', 'Alamat: Kelurahan Mariso.']);
  assert.equal(diucap[0]?.lang, 'id-ID');
  selesaikan();
  assert.deepEqual(keadaan.slice(-2), [true, false]);
});

test('mesin yang tidak pernah melapor selesai tetap dilanjutkan oleh penjaga waktu', () => {
  const { alat, diucap, jalankanJadwal } = mesinPalsu({ diamSaja: true });
  const keadaan: boolean[] = [];
  buatPembaca((sedang) => keadaan.push(sedang), alat).mulai(['Satu.', 'Dua.']);
  jalankanJadwal();
  jalankanJadwal();
  assert.deepEqual(diucap.map((u) => u.text), ['Satu.', 'Dua.']);
  jalankanJadwal();
  assert.equal(keadaan.at(-1), false);
});

test('berhenti di tengah tidak melanjutkan kalimat berikutnya', () => {
  const { alat, diucap, selesaikan, jalankanJadwal } = mesinPalsu();
  const pembaca = buatPembaca(() => undefined, alat);
  pembaca.mulai(['Satu.', 'Dua.']);
  jalankanJadwal();
  pembaca.henti();
  selesaikan();
  assert.deepEqual(diucap.map((u) => u.text), ['Satu.']);
});
