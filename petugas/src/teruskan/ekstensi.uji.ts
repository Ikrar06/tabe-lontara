// node --test src/teruskan/ekstensi.uji.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ID_EKSTENSI_BAWAAN, bacaHasil, ekstensiTerpasang, teruskanLewatEkstensi } from './ekstensi.ts';

type Balas = (j: unknown) => void;
function runtimeTiruan(jawab: (pesan: unknown) => unknown, catat: unknown[] = []) {
  return {
    sendMessage(id: string, pesan: unknown, balas: Balas) {
      catat.push({ id, pesan });
      const j = jawab(pesan);
      if (j !== undefined) setTimeout(() => balas(j), 1);
    },
  };
}

const paket = { judul: 'Lampu mati', foto: [] } as never;

test('tanpa chrome.runtime berarti ekstensi tidak terpasang', async () => {
  assert.equal(await ekstensiTerpasang(null), false);
  const hasil = await teruskanLewatEkstensi(paket, null);
  assert.equal(hasil.berhasil, false);
});

test('ping dijawab ada: true berarti terpasang, dikirim ke ID bawaan', async () => {
  const catat: unknown[] = [];
  assert.equal(await ekstensiTerpasang(runtimeTiruan(() => ({ ada: true }), catat)), true);
  assert.deepEqual(catat, [{ id: ID_EKSTENSI_BAWAAN, pesan: { jenis: 'ping' } }]);
});

test('ping tanpa jawaban dianggap tidak terpasang setelah batas waktu', async () => {
  assert.equal(await ekstensiTerpasang(runtimeTiruan(() => undefined), 30), false);
  assert.equal(await ekstensiTerpasang(runtimeTiruan(() => ({ ada: 'ya' }))), false);
});

test('sendMessage yang melempar dianggap tidak terpasang', async () => {
  const meledak = { sendMessage() { throw new Error('no extension'); } };
  assert.equal(await ekstensiTerpasang(meledak), false);
});

test('hasil teruskan diteruskan apa adanya bila bentuknya sah', async () => {
  const catat: unknown[] = [];
  const hasil = await teruskanLewatEkstensi(paket, runtimeTiruan(() => ({ berhasil: true, langkah: 'draft', pesan: 'Draft aduan tersimpan.' }), catat));
  assert.deepEqual(hasil, { berhasil: true, langkah: 'draft', pesan: 'Draft aduan tersimpan.' });
  assert.deepEqual((catat[0] as { pesan: unknown }).pesan, { jenis: 'teruskan', paket });
});

test('jawaban rusak atau kosong menjadi gagal yang jelas', async () => {
  assert.equal(bacaHasil({ berhasil: 'ya' }), null);
  assert.equal(bacaHasil(null), null);
  const hasil = await teruskanLewatEkstensi(paket, runtimeTiruan(() => undefined), 30);
  assert.equal(hasil.berhasil, false);
  assert.match(hasil.pesan, /Salin paket|draf/i);
});

test('pesan dari ekstensi dipotong supaya tidak membanjiri dialog', () => {
  const panjang = bacaHasil({ berhasil: false, langkah: 'foto', pesan: 'x'.repeat(5000) });
  assert.equal(panjang?.pesan.length, 600);
});
