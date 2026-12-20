import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mintaSelesai } from './minta-selesai.ts';

test('permintaan kirim yang jelas dikenali di mana pun dalam kalimat', () => {
  for (const teks of [
    'Kirim saja',
    'lapor aja',
    'Laporkan sekarang ya',
    'langsung kirim',
    'Oke, kirim.',
    'ya kirimkan',
    'Itu lubangnya di depan masjid, kirim saja',
    'yuk lapor sekarang',
    'teruskan saja',
  ]) {
    assert.equal(mintaSelesai(teks), true, teks);
  }
});

test('penutup pendek dikenali bila kalimatnya singkat', () => {
  for (const teks of ['Sudah, itu saja', 'itu aja kak', 'Cukup', 'udah cukup', 'Selesai.', 'oke sudah selesai']) {
    assert.equal(mintaSelesai(teks), true, teks);
  }
});

test('penolakan dan cerita biasa tidak menutup percakapan', () => {
  for (const teks of [
    'Jangan kirim dulu',
    'belum, tunggu, kirim nanti saja',
    'Saya sudah lapor minggu lalu tapi belum diperbaiki',
    'Ada jalan berlubang di Jalan Pettarani',
    'itu saja masalahnya belum selesai dari dulu, airnya terus naik ke rumah warga',
    'kirim ke mana ya?',
    '',
  ]) {
    assert.equal(mintaSelesai(teks), false, teks);
  }
});
