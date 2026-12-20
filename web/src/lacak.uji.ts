import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bacaLacak, fotoMasihBerlaku } from './lacak-baca';

const dasar = {
  status: 'selesai',
  kategori: 'Lampu Jalan',
  judul: 'Lampu jalan mati',
  nama_jalan: 'Jl. Veteran Selatan',
  jumlah_pelapor: 3,
  waktu_status: { diterima: '2026-12-20T08:00:00+08:00', selesai: '2026-12-20T12:00:00+08:00' },
  ringkasan_jejak: [],
};

const CEK = {
  lokasi: { lulus: true, keterangan: 'Dalam 40 m dari titik aduan', jarak_m: 40 },
  waktu: { lulus: true, keterangan: 'Diambil setelah aduan masuk' },
  kemiripan: null,
};

test('ada_foto_sesudah dan cek_bukti terbaca dari kabar selesai', () => {
  const lacak = bacaLacak('TL-0001', { ...dasar, kabar_selesai: { pesan: 'Sudah diganti.', waktu: '2026-12-20T12:00:00+08:00', ada_foto_sesudah: true, cek_bukti: CEK } });
  assert.equal(lacak?.kabar_selesai?.ada_foto_sesudah, true);
  assert.deepEqual(lacak?.kabar_selesai?.cek_bukti, CEK);
});

test('alamat foto di dokumen lacak tidak dipakai lagi (isian usang)', () => {
  const lacak = bacaLacak('TL-0001', {
    ...dasar,
    foto_sebelum: 'https://storage.googleapis.com/a.jpg',
    kabar_selesai: { pesan: 'Sudah.', waktu: '2026-12-20T12:00:00+08:00', foto_sesudah: 'https://storage.googleapis.com/b.jpg' },
  });
  assert.equal(lacak?.foto_sebelum, undefined);
  assert.equal(lacak?.kabar_selesai?.foto_sesudah, undefined);
  assert.equal(lacak?.kabar_selesai?.ada_foto_sesudah, undefined);
});

test('cek_bukti yang bentuknya rusak dibuang', () => {
  const lacak = bacaLacak('TL-0001', { ...dasar, kabar_selesai: { pesan: 'Sudah.', waktu: '2026-12-20T12:00:00+08:00', cek_bukti: { lokasi: 'lulus' } } });
  assert.equal(lacak?.kabar_selesai?.cek_bukti, undefined);
});

test('foto bertanda tangan dianggap habis satu menit sebelum berlaku_sampai', () => {
  const sekarang = Date.parse('2026-12-20T12:00:00+08:00');
  assert.equal(fotoMasihBerlaku('2026-12-20T12:10:00+08:00', sekarang), true);
  assert.equal(fotoMasihBerlaku('2026-12-20T12:00:30+08:00', sekarang), false);
  assert.equal(fotoMasihBerlaku(null, sekarang), false);
});
