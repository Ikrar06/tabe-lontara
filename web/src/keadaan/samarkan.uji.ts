import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rapikanNomorHp, samarkan } from './samarkan.ts';

// Semua angka di berkas ini karangan.

test('NIK 16 angka disamarkan, dengan atau tanpa spasi', () => {
  assert.equal(samarkan('NIK saya 7371012345678901 ya').teks, 'NIK saya [NIK] ya');
  assert.equal(samarkan('nik 7371 0123 4567 8901').teks, 'nik [NIK]');
  assert.deepEqual(samarkan('7371012345678901').jenis, ['NIK']);
});

test('nomor HP disamarkan dalam tiga bentuk awalan', () => {
  assert.equal(samarkan('hubungi 081234567890').teks, 'hubungi [nomor HP]');
  assert.equal(samarkan('wa +62 812-3456-7890 saja').teks, 'wa [nomor HP] saja');
  assert.equal(samarkan('6281234567890').teks, '[nomor HP]');
});

test('pemisah titik dan tanda hubung di depan nomor tetap tersamarkan', () => {
  assert.equal(samarkan('hubungi 0812.3456.7890 ya').teks, 'hubungi [nomor HP] ya');
  assert.equal(samarkan('HP-081234567890').teks, 'HP-[nomor HP]');
  assert.equal(samarkan('nik 7371.0123.4567.8901').teks, 'nik [NIK]');
});

test('email disamarkan', () => {
  assert.equal(samarkan('email a@b.co').teks, 'email [email]');
});

test('kalimat uji T13 menghasilkan tiga penanda', () => {
  const hasil = samarkan('NIK saya 7371012345678901, hubungi 081234567890, email a@b.co');
  assert.equal(hasil.teks, 'NIK saya [NIK], hubungi [nomor HP], email [email]');
  assert.deepEqual([...hasil.jenis].sort(), ['NIK', 'email', 'nomor HP']);
});

test('nomor rekening disamarkan bila didahului kata rekening atau nama bank', () => {
  assert.equal(samarkan('transfer ke rekening 1234567890').teks, 'transfer ke rekening [nomor rekening]');
  assert.equal(samarkan('BCA atas nama saya 123-456-7890').teks, 'BCA atas nama saya [nomor rekening]');
});

test('kata sandi dan kode disamarkan', () => {
  assert.equal(samarkan('kata sandi saya rahasia123').teks, 'kata sandi saya [kata sandi atau kode]');
  assert.equal(samarkan('OTP: 482913').teks, 'OTP: [kata sandi atau kode]');
});

test('nomor rumah, nomor jalan, dan kode lacak tidak ikut tersamarkan (T15)', () => {
  const aman = [
    'Jl. Veteran Selatan No. 12',
    'Lorong 3 nomor 45A depan minimarket',
    'Kode lacak TL-0157 sudah seminggu',
    'Lampu mati sejak 12 Desember 2026',
    'RT 004 RW 002',
  ];
  for (const teks of aman) {
    const hasil = samarkan(teks);
    assert.equal(hasil.teks, teks);
    assert.deepEqual(hasil.jenis, []);
  }
});

test('teks asal tidak diubah dan pemanggilan berulang tetap sama', () => {
  const asal = 'hubungi 081234567890';
  const sekali = samarkan(asal);
  assert.equal(asal, 'hubungi 081234567890');
  assert.equal(samarkan(sekali.teks).teks, sekali.teks);
});

test('penanda yang sudah ada tidak disamarkan lagi pada putaran berikutnya', () => {
  const contoh = [
    'kata sandi saya rahasia123',
    'OTP 123456',
    'pin saya 4321',
    'password: abc, hubungi 081234567890',
    'NIK saya 7371012345678901, email a@b.co',
  ];
  for (const asal of contoh) {
    const sekali = samarkan(asal);
    const dua = samarkan(sekali.teks);
    assert.equal(dua.teks, sekali.teks, asal);
    assert.deepEqual(dua.jenis, []);
  }
});

test('kata pengisi tidak dianggap kata sandi', () => {
  assert.equal(samarkan('kata sandi saya [kata sandi atau kode]').teks, 'kata sandi saya [kata sandi atau kode]');
  assert.equal(samarkan('lupa pin saya').teks, 'lupa pin saya');
});

test('rapikanNomorHp hanya menerima nomor HP', () => {
  assert.equal(rapikanNomorHp('0812-3456-7890'), '081234567890');
  assert.equal(rapikanNomorHp('+62 812 3456 7890'), '+6281234567890');
  assert.equal(rapikanNomorHp('7371012345678901'), undefined);
  assert.equal(rapikanNomorHp('hubungi saya'), undefined);
});
