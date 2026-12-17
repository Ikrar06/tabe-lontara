import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BAWAAN, uraiSetelan } from './setelan-urai.ts';

test('simpanan kosong atau rusak memberi setelan bawaan', () => {
  assert.deepEqual(uraiSetelan(null), BAWAAN);
  assert.deepEqual(uraiSetelan('bukan json'), BAWAAN);
  assert.deepEqual(uraiSetelan('[1,2]'), BAWAAN);
  assert.deepEqual(BAWAAN, { ukuran_huruf: 'sedang', bacakan_jawaban: false });
});

test('hanya nilai yang sah yang dipakai', () => {
  assert.deepEqual(uraiSetelan('{"ukuran_huruf":"besar","bacakan_jawaban":true}'), { ukuran_huruf: 'besar', bacakan_jawaban: true });
  assert.deepEqual(uraiSetelan('{"ukuran_huruf":"raksasa","bacakan_jawaban":"ya"}'), BAWAAN);
  assert.deepEqual(uraiSetelan('{"ukuran_huruf":"kecil"}'), { ukuran_huruf: 'kecil', bacakan_jawaban: false });
});

test('isian lain di simpanan dibuang', () => {
  assert.deepEqual(uraiSetelan('{"ukuran_huruf":"kecil","nama":"Andi","bacakan_jawaban":false}'), { ukuran_huruf: 'kecil', bacakan_jawaban: false });
});
