import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ATURAN_SUARA, haluskanSuara, SUARA_AWAL } from './penghalus-suara.ts';
import type { KeadaanSuara } from './penghalus-suara.ts';

const BINGKAI = 1000 / 60;

/** Menjalankan deret masukan, satu per bingkai, dan mencatat bentuk tiap bingkai. */
function putar(masukan: readonly number[], awal: KeadaanSuara = SUARA_AWAL, mulai = 1000): { akhir: KeadaanSuara; bentuk: number[]; waktu: number[] } {
  const bentuk: number[] = [];
  const waktu: number[] = [];
  let keadaan = awal;
  masukan.forEach((tingkat, i) => {
    const kini = mulai + i * BINGKAI;
    keadaan = haluskanSuara(keadaan, tingkat, kini);
    bentuk.push(keadaan.bentuk);
    waktu.push(kini);
  });
  return { akhir: keadaan, bentuk, waktu };
}

const ulang = (nilai: number, kali: number): number[] => Array.from({ length: kali }, () => nilai);

test('dari diam, suara keras langsung membuka mulut pada bingkai pertama', () => {
  assert.equal(haluskanSuara(SUARA_AWAL, 4, 1000).bentuk, 4);
});

test('naik dari bentuk yang baru berganti paling lama 60 ms', () => {
  const awal = haluskanSuara(SUARA_AWAL, 1, 1000);
  const { bentuk, waktu } = putar(ulang(4, 8), awal, 1000 + BINGKAI);
  const tiba = waktu[bentuk.indexOf(4)] ?? Infinity;
  assert.ok(tiba - 1000 <= ATURAN_SUARA.naikMs + BINGKAI, `tiba setelah ${tiba - 1000} ms`);
});

test('masukan yang berkedip tiap bingkai tidak membuat mulut berkedip', () => {
  const kedip = Array.from({ length: 60 }, (_, i) => (i % 2 === 0 ? 4 : 0));
  const { bentuk, waktu } = putar(kedip);
  const ganti = waktu.filter((_, i) => i > 0 && bentuk[i] !== bentuk[i - 1]);
  ganti.slice(1).forEach((kapan, i) => assert.ok(kapan - (ganti[i] ?? 0) >= ATURAN_SUARA.naikMs - 0.001));
  assert.ok(bentuk.slice(1).every((b) => b >= 1), 'mulut tidak pernah menutup penuh di tengah ucapan');
});

test('tiap bentuk ditahan paling sedikit 70 ms sebelum menutup', () => {
  const { bentuk, waktu } = putar([4, ...ulang(0, 40)]);
  let terakhir = waktu[0] ?? 0;
  bentuk.forEach((b, i) => {
    if (i === 0 || b === bentuk[i - 1]) return;
    assert.ok((waktu[i] ?? 0) - terakhir >= ATURAN_SUARA.tahanMs - 0.001, `berganti setelah ${(waktu[i] ?? 0) - terakhir} ms`);
    terakhir = waktu[i] ?? 0;
  });
});

test('jeda pendek tidak menutup mulut, diam lebih dari 150 ms menutupnya', () => {
  const jeda = putar([3, ...ulang(0, 8)]);
  assert.ok(jeda.akhir.bentuk >= 1, 'masih terbuka setelah sekitar 133 ms');
  const diam = putar([3, ...ulang(0, 30)]);
  assert.equal(diam.akhir.bentuk, 0);
  assert.equal(diam.akhir.nilai, 0);
});

test('turun lebih lambat daripada naik', () => {
  const { bentuk } = putar([4, 4, 4, 4, 4, 4, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  const bingkaiTurun = bentuk.indexOf(1) - 6;
  assert.ok(bingkaiTurun >= 3, `turun ke bentuk 1 setelah ${bingkaiTurun} bingkai`);
});

test('masukan di luar rentang dijepit dan keadaan lama tidak diubah', () => {
  const beku = Object.freeze({ ...SUARA_AWAL });
  assert.equal(haluskanSuara(beku, 99, 1000).bentuk, 4);
  assert.equal(haluskanSuara(beku, -3, 1000).bentuk, 0);
  assert.equal(haluskanSuara(beku, Number.NaN, 1000).bentuk, 0);
  assert.deepEqual(beku, SUARA_AWAL);
});
