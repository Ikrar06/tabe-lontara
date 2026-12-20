import { test } from 'node:test';
import assert from 'node:assert/strict';
import { awalanSekitar, jarakMeter, kodeGeohash, kotakGeohash } from './geohash';

test('kode geohash sama dengan nilai acuan', () => {
  assert.equal(kodeGeohash(57.64911, 10.40744, 11), 'u4pruydqqvj');
});

test('kotak petak presisi 7 memuat titik asal dan lebarnya sekitar 150 m', () => {
  const kode = kodeGeohash(-5.1356, 119.4083, 7);
  const k = kotakGeohash(kode);
  assert.ok(k && k.selatan <= -5.1356 && k.utara >= -5.1356 && k.barat <= 119.4083 && k.timur >= 119.4083);
  assert.ok(k && jarakMeter({ lintang: k.lintang, bujur: k.barat }, { lintang: k.lintang, bujur: k.timur }) < 200);
});

test('geohash tidak sah ditolak', () => {
  assert.equal(kotakGeohash('qqa!'), null);
  assert.equal(kotakGeohash(''), null);
});

test('awalan sekitar tanpa duplikat dan memuat petak titik itu sendiri', () => {
  const daftar = awalanSekitar(-5.1356, 119.4083, 5, 0.012);
  assert.ok(daftar.includes(kodeGeohash(-5.1356, 119.4083, 5)));
  assert.equal(new Set(daftar).size, daftar.length);
});
