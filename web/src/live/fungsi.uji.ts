import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HasilLokasi, KartuAduan, KasusSekitar } from '@kontrak/tipe';
import { INGATAN_AWAL, jalankanFungsi } from './fungsi';
import type { AlatFungsi, KonteksFungsi } from './fungsi';

const JPEG = 'data:image/jpeg;base64,/9j/AA==';
const kartuKosong = (): KartuAduan => ({ foto: [] });

const TEMPAT: HasilLokasi = {
  lintang: -5.147,
  bujur: 119.432,
  nama_jalan: 'Jl. Veteran Selatan',
  kelurahan: 'Mamajang Luar',
  kecamatan: 'Mamajang',
  di_makassar: true,
};

const KASUS: KasusSekitar = { id_kasus: 'K-012', judul: 'Lubang besar', status: 'diterima', jumlah_pelapor: 2, jarak_m: 40 };

function alatTiruan(ubah: Partial<AlatFungsi> = {}): AlatFungsi & { dicari: string[] } {
  const dicari: string[] = [];
  return {
    dicari,
    async cariLokasi(alamat) {
      dicari.push(alamat);
      return [TEMPAT];
    },
    async kasusSekitar() {
      return [KASUS];
    },
    ...ubah,
  };
}

const konteks = (ubah: Partial<KonteksFungsi> = {}): KonteksFungsi => ({ kartu: kartuKosong(), ingatan: INGATAN_AWAL, ...ubah });

test('isi_aduan meneruskan izin_kontak boolean ke kartu (K-28)', async () => {
  const hasil = await jalankanFungsi('isi_aduan', { kontak_pelapor: '0812-3456-7890', izin_kontak: true }, konteks());
  assert.equal(hasil.kartu?.kontak_pelapor, '081234567890');
  assert.equal(hasil.kartu?.izin_kontak, true);
});

test('isi_aduan mengabaikan izin_kontak yang bukan boolean', async () => {
  const hasil = await jalankanFungsi('isi_aduan', { izin_kontak: 'ya' }, konteks());
  assert.equal(hasil.kartu, undefined);
});

test('cari_lokasi memanggil server, merapikan alamat, dan mengingat hasilnya', async () => {
  const alat = alatTiruan();
  const hasil = await jalankanFungsi('cari_lokasi', { alamat: '  Jl.  Veteran\nSelatan ' }, konteks({ alat }));
  assert.deepEqual(alat.dicari, ['Jl. Veteran Selatan']);
  assert.ok('output' in hasil.jawaban);
  assert.equal(hasil.ingatan?.lokasi_terakhir.length, 1);
});

test('cari_lokasi gagal dijawab galat yang bisa dibaca model, tanpa melempar', async () => {
  const alat = alatTiruan({
    async cariLokasi() {
      throw new Error('503');
    },
  });
  const hasil = await jalankanFungsi('cari_lokasi', { alamat: 'Pasar Terong' }, konteks({ alat }));
  assert.ok('error' in hasil.jawaban);
});

test('cari_lokasi tanpa alat tetap meminta patokan di detail_alamat', async () => {
  const hasil = await jalankanFungsi('cari_lokasi', { alamat: 'Pasar Terong' }, konteks());
  assert.ok('error' in hasil.jawaban);
});

test('setel_lokasi disebut_warga hanya menerima titik hasil cari_lokasi, nama tempat dari server', async () => {
  const ingatan = { ...INGATAN_AWAL, lokasi_terakhir: [TEMPAT] };
  const hasil = await jalankanFungsi(
    'setel_lokasi',
    { lintang: TEMPAT.lintang, bujur: TEMPAT.bujur, sumber: 'disebut_warga', nama_jalan: 'Jl. Karangan' },
    konteks({ ingatan }),
  );
  assert.equal(hasil.kartu?.lokasi?.nama_jalan, 'Jl. Veteran Selatan');
  assert.equal(hasil.kartu?.lokasi?.sumber, 'disebut_warga');
});

test('setel_lokasi disebut_warga dengan titik karangan model ditolak', async () => {
  const ingatan = { ...INGATAN_AWAL, lokasi_terakhir: [TEMPAT] };
  const hasil = await jalankanFungsi('setel_lokasi', { lintang: -5.2, bujur: 119.5, sumber: 'disebut_warga' }, konteks({ ingatan }));
  assert.equal(hasil.kartu, undefined);
  assert.ok('error' in hasil.jawaban);
});

test('setel_lokasi gps memakai titik perangkat seperti sebelumnya', async () => {
  const hasil = await jalankanFungsi('setel_lokasi', { lintang: 0, bujur: 0, sumber: 'gps' }, konteks({ lokasi_awal: TEMPAT }));
  assert.equal(hasil.kartu?.lokasi?.lintang, TEMPAT.lintang);
});

test('cek_kasus_sekitar memakai titik dan kategori dari kartu, lalu mengingat id kasus', async () => {
  let diminta: unknown;
  const alat = alatTiruan({
    async kasusSekitar(titik, kategori) {
      diminta = { titik, kategori };
      return [KASUS];
    },
  });
  const kartu: KartuAduan = { foto: [], kategori: 'Jalan Bolong', lokasi: { lintang: -5.1, bujur: 119.4, sumber: 'gps' } };
  const hasil = await jalankanFungsi('cek_kasus_sekitar', { lintang: 1, bujur: 1 }, konteks({ alat, kartu }));
  assert.deepEqual(diminta, { titik: { lintang: -5.1, bujur: 119.4 }, kategori: 'Jalan Bolong' });
  assert.deepEqual(hasil.ingatan?.kasus_terakhir, ['K-012']);
});

test('cek_kasus_sekitar tanpa lokasi atau kategori dijawab galat', async () => {
  const hasil = await jalankanFungsi('cek_kasus_sekitar', {}, konteks({ alat: alatTiruan() }));
  assert.ok('error' in hasil.jawaban);
});

test('dukung_kasus hanya untuk id dari cek_kasus_sekitar terakhir', async () => {
  const ingatan = { ...INGATAN_AWAL, kasus_terakhir: ['K-012'] };
  const sah = await jalankanFungsi('dukung_kasus', { id_kasus: 'K-012' }, konteks({ ingatan }));
  assert.equal(sah.kartu?.dukung_id_kasus, 'K-012');
  const asing = await jalankanFungsi('dukung_kasus', { id_kasus: 'K-099' }, konteks({ ingatan }));
  assert.equal(asing.kartu, undefined);
  assert.ok('error' in asing.jawaban);
});

test('ambil_gambar mengembalikan bingkai dan menghitung jatahnya', async () => {
  const hasil = await jalankanFungsi('ambil_gambar', { alasan: 'lubang' }, konteks({ ambilGambar: async () => JPEG }));
  assert.equal(hasil.gambar, JPEG);
  assert.equal(hasil.ingatan?.gambar_diambil, 1);
});

test('ambil_gambar berhenti setelah tiga gambar', async () => {
  const ingatan = { ...INGATAN_AWAL, gambar_diambil: 3 };
  const hasil = await jalankanFungsi('ambil_gambar', {}, konteks({ ingatan, ambilGambar: async () => JPEG }));
  assert.equal(hasil.gambar, undefined);
  assert.ok('error' in hasil.jawaban);
});

test('ambil_gambar saat kamera mati dijawab galat', async () => {
  const hasil = await jalankanFungsi('ambil_gambar', {}, konteks({ ambilGambar: async () => undefined }));
  assert.ok('error' in hasil.jawaban);
});

test('fungsi asing ditolak dan kartu tidak berubah', async () => {
  const hasil = await jalankanFungsi('hapus_kasus', {}, konteks());
  assert.equal(hasil.kartu, undefined);
  assert.ok('error' in hasil.jawaban);
});
