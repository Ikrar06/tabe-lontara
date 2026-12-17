import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOBOT, dekati, GERAK, langkahPegas, poseLompat, skalaKedip, skalaNapas, sudutAyun } from './gerak.ts';

test('napas bergerak antara 1 dan 1.012', () => {
  const contoh = Array.from({ length: 400 }, (_, i) => skalaNapas(i / 50));
  assert.ok(Math.min(...contoh) >= 1);
  assert.ok(Math.max(...contoh) <= 1.012 + 1e-9);
  assert.ok(Math.max(...contoh) > 1.0115);
});

test('ayunan passapu kurang dari 2 derajat dan berakhir di nol', () => {
  const contoh = Array.from({ length: 200 }, (_, i) => Math.abs(sudutAyun(i / 200)));
  assert.ok(Math.max(...contoh) < 2);
  assert.equal(sudutAyun(0), 0);
  assert.equal(sudutAyun(1), 0);
});

test('lompatan: jongkok, naik 18 px pada lebar 220, mendarat memipih, lalu tenang', () => {
  assert.deepEqual(poseLompat(0), { y: 0, skalaX: 1, skalaY: 1 });
  assert.deepEqual(poseLompat(1), { y: 0, skalaX: 1, skalaY: 1 });
  assert.ok(Math.abs(poseLompat(0.1599).skalaY - 0.94) < 0.005);
  const puncak = poseLompat(0.4199);
  assert.ok(Math.abs(puncak.y + GERAK.lompatSatuan) < 0.5);
  assert.ok(puncak.skalaY > 1.05 && puncak.skalaX < 1);
  assert.ok(Math.abs(poseLompat(0.6201).skalaY - 0.92) < 0.01);
  const akhir = poseLompat(0.99);
  assert.ok(Math.abs(akhir.skalaY - 1) < 0.002 && akhir.y === 0);
});

test('lompatan tidak pernah meloncat di antara dua bingkai', () => {
  let lalu = poseLompat(0);
  for (let i = 1; i <= 54; i += 1) {
    const kini = poseLompat(i / 54);
    assert.ok(Math.abs(kini.y - lalu.y) < GERAK.lompatSatuan * 0.3, `bingkai ${i}`);
    assert.ok(Math.abs(kini.skalaY - lalu.skalaY) < 0.05, `bingkai ${i}`);
    lalu = kini;
  }
});

test('pindah keadaan mencapai 95 persen dalam 180 sampai 240 ms', () => {
  let nilai = 0;
  let waktu = 0;
  while (nilai < 0.95) {
    nilai = dekati(nilai, 1, 1000 / 60);
    waktu += 1000 / 60;
  }
  assert.ok(waktu >= 180 && waktu <= 240, `tercapai dalam ${waktu} ms`);
});

test('kedip menutup di tengah dan terbuka di ujung', () => {
  assert.equal(skalaKedip(0), 1);
  assert.equal(skalaKedip(1), 1);
  assert.ok(skalaKedip(0.5) < 0.1);
});

test('pegas mereda ke sasaran dan tidak meledak pada selang besar', () => {
  let pegas = { posisi: 0, laju: 0 };
  for (let i = 0; i < 200; i += 1) pegas = langkahPegas(pegas, 10, i % 7 === 0 ? 500 : 16);
  assert.ok(Math.abs(pegas.posisi - 10) < 0.05);
});

test('miring saat mendengar 2 sampai 3 derajat', () => {
  assert.ok(BOBOT.mendengar.miring >= 2 && BOBOT.mendengar.miring <= 3);
});
