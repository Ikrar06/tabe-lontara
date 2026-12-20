import { test } from 'node:test';
import assert from 'node:assert/strict';
import { samarkanNomor } from './nomor.ts';

test('nomor 08 disamarkan di tengah, empat angka awal dan akhir tetap', () => {
  assert.equal(samarkanNomor('081234567890'), '0812••••7890');
});

test('nomor +62 tetap memperlihatkan awalan dan empat angka akhir', () => {
  assert.equal(samarkanNomor('+6281234567890'), '+628••••7890');
});

test('nomor terlalu pendek disamarkan seluruhnya', () => {
  assert.equal(samarkanNomor('0812345'), '••••');
});
