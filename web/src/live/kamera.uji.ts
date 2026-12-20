import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GalatKamera, alirkanBingkai, buatKamera } from './kamera';

const BINGKAI = { data: 'AAAA', mimeType: 'image/jpeg' as const };
const tunggu = (ms: number) => new Promise((selesai) => setTimeout(selesai, ms));

test('alirkanBingkai mengirim bingkai selama kamera menyala lalu berhenti', async () => {
  const terkirim: unknown[] = [];
  const henti = alirkanBingkai({ menyala: () => true, bingkaiLive: () => BINGKAI }, (b) => terkirim.push(b), 10);
  await tunggu(45);
  henti();
  const jumlah = terkirim.length;
  assert.ok(jumlah >= 2);
  await tunggu(30);
  assert.equal(terkirim.length, jumlah);
});

test('alirkanBingkai tidak mengirim saat kamera mati, dan galat kirim tidak menghentikan aliran', async () => {
  let menyala = false;
  let dicoba = 0;
  const henti = alirkanBingkai({ menyala: () => menyala, bingkaiLive: () => BINGKAI }, () => {
    dicoba += 1;
    throw new Error('putus');
  }, 10);
  await tunggu(30);
  assert.equal(dicoba, 0);
  menyala = true;
  await tunggu(40);
  henti();
  assert.ok(dicoba >= 2);
});

test('izin kamera ditolak menjadi GalatKamera ditolak', async () => {
  const media = { getUserMedia: async () => { throw new DOMException('tidak', 'NotAllowedError'); } } as unknown as MediaDevices;
  await assert.rejects(buatKamera(media).nyalakan({} as HTMLVideoElement), (g: unknown) => g instanceof GalatKamera && g.sebab === 'ditolak');
});

test('perangkat tanpa getUserMedia menjadi GalatKamera tidak_didukung', async () => {
  await assert.rejects(buatKamera(undefined).nyalakan({} as HTMLVideoElement), (g: unknown) => g instanceof GalatKamera && g.sebab === 'tidak_didukung');
});
