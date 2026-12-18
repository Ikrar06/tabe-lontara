import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kodeDariUcapan } from './kode-ucapan.ts';

test('angka yang sudah ditulis pengenal suara', () => {
  assert.equal(kodeDariUcapan('TL 0418'), 'TL-0418');
  assert.equal(kodeDariUcapan('tl-418'), 'TL-0418');
  assert.equal(kodeDariUcapan('TL04 18'), 'TL-0418');
  assert.equal(kodeDariUcapan('nomor aduan saya TL 0418'), 'TL-0418');
});

test('angka disebut satu per satu', () => {
  assert.equal(kodeDariUcapan('te el nol empat satu delapan'), 'TL-0418');
  assert.equal(kodeDariUcapan('T L kosong empat satu delapan'), 'TL-0418');
  assert.equal(kodeDariUcapan('empat satu delapan'), 'TL-0418');
  assert.equal(kodeDariUcapan('Nol Empat Satu Delapan.'), 'TL-0418');
});

test('angka disebut sebagai bilangan', () => {
  assert.equal(kodeDariUcapan('empat ratus delapan belas'), 'TL-0418');
  assert.equal(kodeDariUcapan('TL seribu dua ratus tiga puluh empat'), 'TL-1234');
  assert.equal(kodeDariUcapan('sebelas'), 'TL-0011');
  assert.equal(kodeDariUcapan('seratus lima'), 'TL-0105');
});

test('angka campuran tetap disambung', () => {
  assert.equal(kodeDariUcapan('nol 4 satu 8'), 'TL-0418');
});

test('tanpa angka atau terlalu panjang ditolak', () => {
  assert.equal(kodeDariUcapan(''), undefined);
  assert.equal(kodeDariUcapan('halo Tabe'), undefined);
  assert.equal(kodeDariUcapan('TL 1234567'), undefined);
  assert.equal(kodeDariUcapan('satu dua tiga empat lima enam tujuh'), undefined);
});
