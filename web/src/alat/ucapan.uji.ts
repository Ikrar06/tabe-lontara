import assert from 'node:assert/strict';
import { test } from 'node:test';
import { jadikanUcapan, naskahBacaan } from './ucapan.ts';

test('singkatan wilayah dibaca utuh', () => {
  assert.equal(jadikanUcapan('Jl. Sultan Alauddin, Kel. Gunung Sari, Kec. Rappocini'), 'Jalan Sultan Alauddin, Kelurahan Gunung Sari, Kecamatan Rappocini');
  assert.equal(jadikanUcapan('Jln. Veteran'), 'Jalan Veteran');
  assert.equal(jadikanUcapan('dekat Gg. Mawar No. 12'), 'dekat Gang Mawar nomor 12');
  assert.equal(jadikanUcapan('kel. panaikang'), 'Kelurahan panaikang');
  assert.equal(jadikanUcapan('Kab. Gowa'), 'Kabupaten Gowa');
});

test('kata yang hanya mirip singkatan tidak diubah', () => {
  assert.equal(jadikanUcapan('Kelurahan Mariso dan keluarga'), 'Kelurahan Mariso dan keluarga');
  assert.equal(jadikanUcapan('Selokan tersumbat.'), 'Selokan tersumbat.');
  assert.equal(jadikanUcapan('Banjir di jalan.'), 'Banjir di jalan.');
});

test('RT/RW, satuan jarak, dan penanda samaran dibaca wajar', () => {
  assert.equal(jadikanUcapan('RT 03/RW 05'), 'RT 03, RW 05');
  assert.equal(jadikanUcapan('RT03/RW05'), 'RT 03, RW 05');
  assert.equal(jadikanUcapan('sekitar 50 m dari sini, 2 km ke utara'), 'sekitar 50 meter dari sini, 2 kilometer ke utara');
  assert.equal(jadikanUcapan('hubungi [nomor HP]'), 'hubungi nomor HP');
  assert.equal(jadikanUcapan('Jalan & Jembatan'), 'Jalan dan Jembatan');
});

test('naskah bacaan memecah per kalimat dan melewati isian kosong', () => {
  assert.deepEqual(naskahBacaan({ judul: 'Lampu jalan mati', detail: 'Sudah tiga malam. Gelap sekali', tempat: 'Kel. Mariso', detailAlamat: '' }), [
    'Lampu jalan mati.',
    'Sudah tiga malam.',
    'Gelap sekali.',
    'Alamat: Kelurahan Mariso.',
  ]);
  assert.deepEqual(naskahBacaan({ kategori: 'Penerangan Jalan', detailAlamat: 'depan masjid' }), ['Kategori: Penerangan Jalan.', 'Patokan: depan masjid.']);
  assert.deepEqual(naskahBacaan({}), []);
});
