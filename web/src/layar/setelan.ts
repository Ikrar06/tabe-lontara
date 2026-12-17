import { el, isi } from '../alat/elemen';
import { BISA_MEMBACA } from '../alat/pembaca';
import { ikon } from '../komponen/ikon';
import type { NamaIkon } from '../komponen/ikon';
import { daftarAduanSaya, hapusSemuaAduanSaya } from '../simpan/aduan-saya';
import { ambilSetelan, ubahSetelan } from '../simpan/setelan';
import { UKURAN_HURUF } from '../simpan/setelan-urai';
import type { UkuranHuruf } from '../simpan/setelan-urai';

/** Layar Setelan (acuan w14-setelan). Kabar aduan lewat notifikasi belum ada di sini karena menunggu butir C4. */

const NAMA_UKURAN: Readonly<Record<UkuranHuruf, string>> = { kecil: 'Kecil', sedang: 'Sedang', besar: 'Besar' };

const PRIVASI = [
  'Tanpa login. HP ini hanya menyimpan nomor aduan Anda dan setelan tampilan.',
  'Cerita, foto, dan lokasi aduan dikirim ke petugas Kota Makassar untuk ditangani.',
  'Nomor HP yang Anda berikan hanya dilihat petugas, tidak ikut ke halaman lacak.',
  'Halaman lacak tidak memuat cerita, foto, nama, atau titik lokasi persis.',
  'NIK, nomor rekening, dan data pribadi sejenis disamarkan otomatis. Percakapan mentah tidak disimpan.',
] as const;

type NamaIzin = 'microphone' | 'geolocation' | 'camera';
type KeadaanIzin = PermissionState | 'tidak_diketahui';

const IZIN: readonly { nama: NamaIzin; label: string }[] = [
  { nama: 'microphone', label: 'Mikrofon' },
  { nama: 'geolocation', label: 'Lokasi' },
  { nama: 'camera', label: 'Kamera' },
];

const KETERANGAN_IZIN: Readonly<Record<KeadaanIzin, string>> = {
  granted: 'Diizinkan',
  denied: 'Ditolak',
  prompt: 'Ditanya saat dipakai',
  tidak_diketahui: 'Ditanya saat dipakai',
};

/** Browser yang tidak mengenal nama izin tertentu (misalnya Firefox untuk kamera) dianggap belum diketahui. */
async function bacaIzin(nama: NamaIzin): Promise<KeadaanIzin> {
  try {
    const hasil = await navigator.permissions.query({ name: nama as PermissionName });
    return hasil.state;
  } catch {
    return 'tidak_diketahui';
  }
}

function gabungLabel(daftar: readonly string[]): string {
  if (daftar.length <= 1) return daftar.join('');
  return `${daftar.slice(0, -1).join(', ')}, dan ${daftar.at(-1)}`.replace(/, dan /, daftar.length === 2 ? ' dan ' : ', dan ');
}

export function ringkasIzin(keadaan: readonly { label: string; keadaan: KeadaanIzin }[]): string {
  const diizinkan = keadaan.filter((satu) => satu.keadaan === 'granted').map((satu) => satu.label.toLowerCase());
  const ditolak = keadaan.filter((satu) => satu.keadaan === 'denied').map((satu) => satu.label.toLowerCase());
  const kapital = (teks: string): string => teks.charAt(0).toUpperCase() + teks.slice(1);
  if (ditolak.length > 0) return `${kapital(gabungLabel(ditolak))} ditolak. Ketuk untuk cara menyalakan`;
  if (diizinkan.length === keadaan.length) return `${kapital(gabungLabel(diizinkan))} diizinkan`;
  return 'Ditanya saat tombolnya ditekan';
}

function baris(gambar: NamaIkon, judul: string, isiBaris: HTMLElement | string | null, ujung: Element | null): Element[] {
  return [
    el('span', { class: 'tl-butir__ikon tl-butir__ikon--abu', 'aria-hidden': 'true' }, ikon(gambar, 24)),
    el('span', { class: 'tl-setelan__teks' }, el('span', { class: 'tl-butir__judul' }, judul), isiBaris ? el('span', { class: 'tl-butir__isi' }, isiBaris) : null),
    ujung ?? el('span', {}),
  ];
}

function sakelar(label: string, nyala: boolean, padaUbah: (nyala: boolean) => void): HTMLButtonElement {
  const tombol = el('button', { type: 'button', class: 'tl-sakelar', role: 'switch', 'aria-checked': String(nyala), 'aria-label': label });
  tombol.addEventListener('click', () => {
    const baru = tombol.getAttribute('aria-checked') !== 'true';
    tombol.setAttribute('aria-checked', String(baru));
    padaUbah(baru);
  });
  return tombol;
}

function pilihUkuran(): HTMLElement {
  const tombol = UKURAN_HURUF.map((ukuran) =>
    el('button', { type: 'button', class: `tl-ukuran__butir tl-ukuran__butir--${ukuran}`, 'aria-pressed': String(ambilSetelan().ukuran_huruf === ukuran) }, el('span', { class: 'tl-ukuran__contoh', 'aria-hidden': 'true' }, 'Aa'), NAMA_UKURAN[ukuran]),
  );
  tombol.forEach((satu, i) =>
    satu.addEventListener('click', () => {
      const ukuran = UKURAN_HURUF[i];
      if (!ukuran) return;
      ubahSetelan({ ukuran_huruf: ukuran });
      tombol.forEach((lain, j) => lain.setAttribute('aria-pressed', String(i === j)));
    }),
  );
  return el('div', { class: 'tl-ukuran', role: 'group', 'aria-label': 'Ukuran huruf' }, ...tombol);
}

/** Baris yang bisa dibuka untuk menampilkan keterangan di bawahnya. */
function barisBuka(gambar: NamaIkon, judul: string, ringkas: HTMLElement, rincian: HTMLElement): HTMLElement {
  const tombol = el('button', { type: 'button', class: 'tl-butir tl-setelan__baris', 'aria-expanded': 'false' }, ...baris(gambar, judul, ringkas, ikon('kanan', 20)));
  rincian.hidden = true;
  tombol.addEventListener('click', () => {
    const buka = tombol.getAttribute('aria-expanded') !== 'true';
    tombol.setAttribute('aria-expanded', String(buka));
    rincian.hidden = !buka;
    tombol.lastElementChild?.replaceWith(ikon(buka ? 'bawah' : 'kanan', 20));
  });
  return el('div', {}, tombol, rincian);
}

export function tampil(akar: HTMLElement): () => void {
  let aktif = true;
  const setelan = ambilSetelan();

  const ringkasIzinEl = el('span', {}, 'Memeriksa izin...');
  const daftarIzin = el('ul', { class: 'tl-setelan__rincian' });
  const rincianIzin = el('div', { class: 'tl-setelan__lipat' }, daftarIzin, el('p', { class: 'tl-butir__isi' }, 'Untuk mengubah izin, ketuk ikon gembok di samping alamat situs, lalu pilih Izin.'));
  void Promise.all(IZIN.map(async (satu) => ({ label: satu.label, keadaan: await bacaIzin(satu.nama) }))).then((hasil) => {
    if (!aktif) return;
    ringkasIzinEl.textContent = ringkasIzin(hasil);
    isi(daftarIzin, ...hasil.map((satu) => el('li', {}, el('span', {}, satu.label), el('span', { class: `tl-setelan__izin tl-setelan__izin--${satu.keadaan}` }, KETERANGAN_IZIN[satu.keadaan]))));
  });

  const jumlahAduan = el('span', {});
  const tulisJumlah = (): void => {
    const jumlah = daftarAduanSaya().length;
    jumlahAduan.textContent = jumlah === 0 ? 'Belum ada nomor aduan tersimpan' : `${jumlah} nomor aduan tersimpan, tanpa perlu login`;
  };
  tulisJumlah();

  const wadahHapus = el('div', {});
  const tombolHapus = (): HTMLElement =>
    el('button', { type: 'button', class: 'tl-butir tl-setelan__baris', onclick: tanyaHapus }, ...baris('sampah', 'Hapus riwayat aduan', 'Aduan yang sudah dikirim tetap diproses', null));
  function tanyaHapus(): void {
    const jumlah = daftarAduanSaya().length;
    if (jumlah === 0) {
      isi(wadahHapus, tombolHapus(), el('p', { class: 'tl-setelan__pesan', role: 'status' }, 'Riwayat di HP ini sudah kosong.'));
      return;
    }
    const batal = el('button', { type: 'button', class: 'tl-tombol tl-tombol--sedang tl-tombol--kedua', onclick: () => isi(wadahHapus, tombolHapus()) }, 'Batal');
    const yakin = el(
      'button',
      {
        type: 'button',
        class: 'tl-tombol tl-tombol--sedang',
        onclick: () => {
          const berhasil = hapusSemuaAduanSaya();
          tulisJumlah();
          isi(wadahHapus, tombolHapus(), el('p', { class: 'tl-setelan__pesan', role: 'status' }, berhasil ? 'Riwayat aduan di HP ini sudah dihapus.' : 'Riwayat belum bisa dihapus. Coba lagi.'));
        },
      },
      'Hapus',
    );
    isi(
      wadahHapus,
      el(
        'div',
        { class: 'tl-setelan__tanya', role: 'alertdialog', 'aria-label': 'Hapus riwayat aduan' },
        el('p', { class: 'tl-butir__judul' }, `Hapus ${jumlah} nomor aduan dari HP ini?`),
        el('p', { class: 'tl-butir__isi' }, 'Aduannya tetap diproses petugas. Anda masih bisa melacaknya bila mencatat nomornya.'),
        el('div', { class: 'tl-setelan__tanya-tombol' }, batal, yakin),
      ),
    );
    batal.focus();
  }
  isi(wadahHapus, tombolHapus());

  const kartuSuara = el(
    'div',
    { class: 'tl-kartu tl-setelan__kartu' },
    el('div', { class: 'tl-setelan__ukuran' }, el('div', { class: 'tl-butir tl-setelan__baris' }, ...baris('huruf', 'Ukuran huruf', null, null)), pilihUkuran()),
    BISA_MEMBACA
      ? el('div', { class: 'tl-butir tl-setelan__baris' }, ...baris('pengeras', "Bacakan jawaban Tabe'", 'Jawaban dibacakan juga saat mengetik', sakelar("Bacakan jawaban Tabe'", setelan.bacakan_jawaban, (nyala) => ubahSetelan({ bacakan_jawaban: nyala }))))
      : null,
    el('div', { class: 'tl-butir tl-setelan__baris' }, ...baris('dunia', 'Bahasa', null, el('span', { class: 'tl-butir__isi' }, 'Indonesia'))),
  );

  isi(
    akar,
    el(
      'main',
      { class: 'tl-layar tl-setelan' },
      el('div', { class: 'tl-setelan__kepala' }, el('a', { class: 'tl-tombol-ikon', href: '#/', 'aria-label': 'Kembali ke beranda' }, ikon('kiri', 20)), el('h1', { class: 'tl-setelan__judul' }, 'Setelan')),
      el('h2', { class: 'tl-bagian' }, 'Suara dan tampilan'),
      kartuSuara,
      el('h2', { class: 'tl-bagian' }, 'Izin'),
      el('div', { class: 'tl-kartu tl-setelan__kartu' }, barisBuka('mikrofon', 'Izin aplikasi', ringkasIzinEl, rincianIzin)),
      el('h2', { class: 'tl-bagian' }, 'Data dan privasi'),
      el(
        'div',
        { class: 'tl-kartu tl-setelan__kartu' },
        el('a', { class: 'tl-butir tl-setelan__baris', href: '#/aduan' }, ...baris('daftar', 'Aduan di HP ini', jumlahAduan, ikon('kanan', 20))),
        barisBuka('mata', 'Kebijakan privasi', el('span', {}, 'Apa yang disimpan dan siapa yang melihat'), el('ul', { class: 'tl-setelan__lipat tl-setelan__privasi' }, ...PRIVASI.map((kalimat) => el('li', {}, kalimat)))),
        wadahHapus,
      ),
    ),
  );

  return () => {
    aktif = false;
  };
}
