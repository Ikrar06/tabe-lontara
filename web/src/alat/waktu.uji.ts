import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isoWita, jamMenit, jarakWaktu, lamaAntara, menitDetik, sapaan, tanggalJam, tanggalLengkap } from './waktu.ts';

const contoh = '2026-12-20T14:05:00+08:00';

test('isoWita menulis zona +08:00 apa pun zona perangkat', () => {
  assert.equal(isoWita(new Date('2026-12-20T06:05:00Z')), contoh);
  assert.equal(isoWita(new Date('2026-12-31T23:30:00Z')), '2027-01-01T07:30:00+08:00');
});

test('bentuk tanggal mengikuti DESIGN.md', () => {
  assert.equal(jamMenit(contoh), '14.05');
  assert.equal(tanggalJam(contoh), '20 Des, 14.05');
  assert.equal(tanggalLengkap('2026-12-12T12:08:00+08:00'), 'Sabtu, 12 Des 2026, 12.08 WITA');
});

test('waktu yang rusak menghasilkan teks kosong, bukan galat', () => {
  assert.equal(tanggalJam('bukan waktu'), '');
  assert.equal(jarakWaktu(''), '');
  assert.equal(lamaAntara('x', contoh), '');
});

test('jarak waktu dekat ditulis dengan kata', () => {
  const kini = new Date('2026-12-20T06:35:00Z');
  assert.equal(jarakWaktu('2026-12-20T14:34:30+08:00', kini), 'Baru saja');
  assert.equal(jarakWaktu('2026-12-20T14:30:00+08:00', kini), '5 menit lalu');
  assert.equal(jarakWaktu('2026-12-20T12:00:00+08:00', kini), '2 jam lalu');
  assert.equal(jarakWaktu('2026-12-18T09:00:00+08:00', kini), '18 Des, 09.00');
});

test('lama penanganan', () => {
  assert.equal(lamaAntara('2026-12-14T08:47:00+08:00', '2026-12-16T14:02:00+08:00'), '2 hari 5 jam');
  assert.equal(lamaAntara('2026-12-14T08:00:00+08:00', '2026-12-14T11:20:00+08:00'), '3 jam');
  assert.equal(lamaAntara('2026-12-14T08:00:00+08:00', '2026-12-14T08:40:00+08:00'), '40 menit');
});

test('penghitung dan sapaan', () => {
  assert.equal(menitDetik(38), '0:38');
  assert.equal(menitDetik(72), '1:12');
  assert.equal(sapaan(new Date('2026-12-20T01:00:00Z')), 'Selamat pagi');
  assert.equal(sapaan(new Date('2026-12-20T05:00:00Z')), 'Selamat siang');
  assert.equal(sapaan(new Date('2026-12-20T09:00:00Z')), 'Selamat sore');
  assert.equal(sapaan(new Date('2026-12-20T13:00:00Z')), 'Selamat malam');
});
