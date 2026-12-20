import type { KeadaanSesi, SesiTabe } from '@kontrak/tipe';
import { nilaiFoto } from '../api';
import { el, isi } from '../alat/elemen';
import { kompresBerkas, kompresBingkai, kompresDataUrl } from '../alat/foto';
import { mintaSelesai } from '../alat/minta-selesai';
import { menitDetik } from '../alat/waktu';
import { ikon } from '../komponen/ikon';
import type { NamaIkon } from '../komponen/ikon';
import { buatKartuSusun } from '../komponen/kartu-aduan';
import { bukaKameraDitolak } from '../komponen/lapis-kamera-ditolak';
import { pitaGalat } from '../komponen/label';
import { maskotLayar } from '../komponen/maskot';
import { alamatSetelahSusun, ambilKartu, keAduanBaru, kosongkanKartu, pantauKartu, perluLayarDarurat, tambahFoto, terapkanIsian, terapkanIsianModel } from '../keadaan/kartu';
import { samarkan } from '../keadaan/samarkan';
import { gantiAlamat, pindah } from '../router';

/** Percakapan suara (acuan docs/layar/w02-bicara.png dan w03-kamera.png). Ucapan Tabe' selalu tampil sebagai teks. */

export interface PenanganSesi {
  terputus(): void;
  tutup(): void;
}

const KETERANGAN: Record<KeadaanSesi, string> = { menyambung: 'Menyambung...', mendengar: "Tabe' mendengarkan", bicara: "Tabe' sedang bicara", terputus: 'Sambungan terputus' };
const UCAPAN_WARGA_TAMPIL = 2;
/** Jeda sebelum menutup percakapan setelah warga meminta aduannya dikirim. */
const JEDA_SELESAI_MS = 1500;
/** Setelah selama ini masih menyambung, warga ditawari mengetik (acuan w15). */
const SAMBUNG_LAMBAT_MS = 8000;
/** Setelah Tabe' selesai bicara dan warga diam 10 detik, percakapan ditutup sendiri bila warga tetap diam
 * selama hitungan ini. Hasilnya sama dengan menekan Selesai: yang sudah dicatat tetap tersimpan. */
const TUTUP_OTOMATIS_DETIK = 8;
/** Batas panjang satu percakapan suara, supaya sesi yang terlupa tidak terus berjalan. */
const BATAS_SESI_MS = 8 * 60_000;
/** Tekanan pada tombol mik yang lebih lama dari ini dianggap ditahan (bicara selama ditahan), bukan ketukan. */
const TAHAN_MS = 300;

function aksi(gambar: NamaIkon, label: string, utama = false): HTMLButtonElement {
  return el('button', { type: 'button', class: utama ? 'tl-aksi tl-aksi--utama' : 'tl-aksi' }, el('span', { class: 'tl-aksi__bulat' }, ikon(gambar, 24)), label);
}

function gantiAksi(tombol: HTMLButtonElement, gambar: NamaIkon, label: string): void {
  isi(tombol, el('span', { class: 'tl-aksi__bulat' }, ikon(gambar, 24)), label);
}

export function tampilSesi(akar: HTMLElement, sesi: SesiTabe, penangan: PenanganSesi): () => void {
  const utama = el('main', { class: 'tl-bicara', 'data-keadaan': 'menyambung' });
  /** Pewaktu baru berjalan setelah tersambung (acuan w15: layar menyambung tanpa pewaktu). */
  let mulaiPada = 0;
  const maskot = maskotLayar('berpikir', 'tl-maskot--bicara');
  const pil = el('span', { class: 'tl-waktu-pil', role: 'timer', 'aria-label': 'Lama percakapan' }, '0:00');
  const status = el('span', { class: 'tl-chip tl-chip--kaca', role: 'status' }, ikon('suara', 16), el('span', {}, KETERANGAN.menyambung));
  const video = el('video', { class: 'tl-bicara__video', playsinline: true, muted: true, 'aria-label': 'Tampilan kamera' });
  video.hidden = true;
  const wadahWarga = el('div', { class: 'tl-ucapan' });
  const ucapanTabe = el('div', { class: 'tl-ucapan__tabe tl-teks-tabe-bicara', 'aria-live': 'polite' }, "Sebentar, Tabe' sedang bersiap. Biasanya hanya beberapa detik.");
  const pilihGaleri = el('input', { type: 'file', accept: 'image/*', hidden: true, 'aria-hidden': 'true', tabindex: '-1' });
  const wadahGalat = el('div', {});
  const kartu = buatKartuSusun(ambilKartu());
  const tombolKamera = aksi('kamera', 'Kamera');
  const tombolSelesai = el('button', { type: 'button', class: 'tl-tombol tl-tombol--sedang' }, ikon('centang', 20), el('span', { class: 'tl-tombol__label' }, 'Selesai'));
  // Ketuk: mik menyala atau mati. Tahan: mik menyala selama ditahan, mati saat dilepas.
  const tombolMik = aksi('mikrofon', 'Mik nyala', true);
  tombolMik.classList.add('tl-aksi--mik');
  tombolMik.setAttribute('aria-pressed', 'true');
  tombolMik.setAttribute('aria-label', 'Mikrofon. Ketuk untuk menyalakan atau mematikan, tahan untuk bicara');
  const tombolKetik = aksi('papanKetik', 'Ketik');
  // Acuan w03: selama kamera menyala, Ketik diganti Potret manual.
  const tombolPotret = aksi('bidik', 'Potret manual');
  tombolPotret.hidden = true;
  let ucapanWarga: string[] = [];
  let kameraNyala = false;
  let aktif = true;

  const tulisWarga = (): void => {
    const tampil = ucapanWarga.slice(-UCAPAN_WARGA_TAMPIL);
    isi(wadahWarga, ...tampil.map((teks, i) => el('div', { class: 'tl-ucapan__warga', ...(i < tampil.length - 1 ? { 'data-lama': true } : {}) }, teks)));
  };

  const galat = (judul: string, pesan: string): void => isi(wadahGalat, pitaGalat(judul, pesan));

  const simpanFoto = async (dataUrl: string | undefined): Promise<void> => {
    if (!aktif) return;
    if (!dataUrl || !tambahFoto(dataUrl)) {
      galat('Foto belum tersimpan', 'Coba ambil lagi. Paling banyak tiga foto untuk satu aduan.');
      return;
    }
    try {
      const taksiran = await nilaiFoto(dataUrl);
      if (aktif && ambilKartu().foto.includes(dataUrl)) terapkanIsian({ nilai_foto: taksiran });
    } catch {
      /* Taksiran foto hanya pelengkap; aduan tetap bisa dikirim tanpanya. */
    }
  };

  const aturKamera = (nyala: boolean): void => {
    kameraNyala = nyala;
    video.hidden = !nyala;
    utama.toggleAttribute('data-kamera', nyala);
    tombolKetik.hidden = nyala;
    tombolPotret.hidden = !nyala;
    gantiAksi(tombolKamera, 'kamera', nyala ? 'Kamera mati' : 'Kamera');
    tombolKamera.setAttribute('aria-pressed', String(nyala));
  };

  let tutupLapis: (() => void) | undefined;
  const tekanKamera = async (): Promise<void> => {
    if (kameraNyala) {
      sesi.matikanKamera();
      aturKamera(false);
      return;
    }
    tombolKamera.disabled = true;
    try {
      await sesi.nyalakanKamera(video);
      if (!aktif) {
        sesi.matikanKamera();
        return;
      }
      aturKamera(true);
    } catch {
      // Acuan w21: lapisan menggantikan jendela kamera; percakapan suara tetap berjalan.
      if (aktif) tutupLapis = bukaKameraDitolak(utama, { galeri: () => pilihGaleri.click(), cobaLagi: () => void tekanKamera(), fokusKembali: tombolKamera });
    } finally {
      tombolKamera.disabled = false;
    }
  };

  const keluar = (alamat: string, kosongkan: boolean): void => {
    penangan.tutup();
    if (kosongkan) kosongkanKartu();
    if (alamat === '/') gantiAlamat('/');
    else pindah(alamat);
  };

  tombolKamera.addEventListener('click', () => void tekanKamera());
  tombolPotret.addEventListener('click', () => void simpanFoto(kompresBingkai(video)));
  pilihGaleri.addEventListener('change', () => {
    const berkas = pilihGaleri.files?.[0];
    pilihGaleri.value = '';
    if (!berkas) return;
    isi(wadahGalat);
    void kompresBerkas(berkas).then(simpanFoto);
  });
  const lambat = setTimeout(() => {
    if (!aktif) return;
    isi(
      wadahGalat,
      el(
        'button',
        { type: 'button', class: 'tl-kartu tl-kartu--kaca tl-butir', onclick: () => keluar('/ketik', false) },
        el('span', { class: 'tl-butir__ikon tl-butir__ikon--kaca' }, ikon('papanKetik', 24)),
        el('span', {}, el('span', { class: 'tl-butir__judul' }, 'Sambungan lambat?'), el('br', {}), el('span', { class: 'tl-hero__redup tl-teks-label-reguler' }, 'Lanjut dengan mengetik, lebih hemat kuota')),
        ikon('kanan', 20),
      ),
    );
  }, SAMBUNG_LAMBAT_MS);
  tombolSelesai.addEventListener('click', () => keluar(alamatSetelahSusun(), false));

  // "Kirim saja" dari warga sama dengan menekan Selesai, asal kartu sudah cukup untuk dikirim. Jeda singkat
  // memberi waktu isian dari kalimat yang sama ("lubangnya di depan masjid, kirim saja") masuk ke kartu dulu.
  let tundaSelesai: ReturnType<typeof setTimeout> | undefined;
  const selesaiAtasPermintaan = (): void => {
    clearTimeout(tundaSelesai);
    tundaSelesai = setTimeout(() => {
      if (!aktif || !keAduanBaru()) return;
      keluar(alamatSetelahSusun(), false);
    }, JEDA_SELESAI_MS);
  };

  let mikNyala = true;
  const setelMik = (nyala: boolean): void => {
    mikNyala = nyala;
    sesi.setelMikrofon(nyala);
    gantiAksi(tombolMik, nyala ? 'mikrofon' : 'mikrofonMati', nyala ? 'Mik nyala' : 'Mik mati');
    tombolMik.setAttribute('aria-pressed', String(nyala));
    utama.toggleAttribute('data-mik-mati', !nyala);
  };
  let tekanPada = 0;
  let nyalaSebelumTekan = true;
  let ditekan = false;
  tombolMik.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    ditekan = true;
    tekanPada = performance.now();
    nyalaSebelumTekan = mikNyala;
    tombolMik.setPointerCapture(e.pointerId);
    tombolMik.classList.add('tl-aksi--ditahan');
    batalHitungTutup();
    if (!mikNyala) setelMik(true);
  });
  const lepasTekan = (batal: boolean): void => {
    if (!ditekan) return;
    ditekan = false;
    tombolMik.classList.remove('tl-aksi--ditahan');
    if (batal) return setelMik(nyalaSebelumTekan);
    const ditahan = performance.now() - tekanPada >= TAHAN_MS;
    setelMik(ditahan ? false : !nyalaSebelumTekan);
  };
  tombolMik.addEventListener('pointerup', () => lepasTekan(false));
  tombolMik.addEventListener('pointercancel', () => lepasTekan(true));
  tombolMik.addEventListener('contextmenu', (e) => e.preventDefault());
  // Enter atau Spasi dari papan ketik memicu click tanpa pointer (detail 0): ketukan biasa.
  tombolMik.addEventListener('click', (e) => {
    if (e.detail !== 0) return;
    batalHitungTutup();
    setelMik(!mikNyala);
  });

  let hitungTutup: ReturnType<typeof setInterval> | undefined;
  const batalHitungTutup = (): void => {
    if (hitungTutup === undefined) return;
    clearInterval(hitungTutup);
    hitungTutup = undefined;
  };
  const tulisHitungTutup = (sisa: number): void => {
    ucapanTabe.textContent = `Kalau sudah selesai, percakapan saya tutup dalam ${sisa} detik. Bicara saja bila masih mau lanjut.`;
  };
  function mulaiHitungTutup(): void {
    batalHitungTutup();
    let sisa = TUTUP_OTOMATIS_DETIK;
    tulisHitungTutup(sisa);
    hitungTutup = setInterval(() => {
      sisa -= 1;
      if (sisa > 0) return tulisHitungTutup(sisa);
      batalHitungTutup();
      if (aktif) keluar(alamatSetelahSusun(), false);
    }, 1000);
  }
  const batasSesi = setTimeout(() => {
    if (aktif) keluar(alamatSetelahSusun(), false);
  }, BATAS_SESI_MS);
  tombolKetik.addEventListener('click', () => keluar('/ketik', false));

  const lepas = [
    sesi.pada('keadaan', (keadaan) => {
      status.lastChild?.remove();
      status.append(el('span', {}, KETERANGAN[keadaan]));
      utama.dataset.keadaan = keadaan;
      if (keadaan !== 'menyambung' && mulaiPada === 0) mulaiPada = Date.now();
      maskot.setelKeadaan(keadaan === 'bicara' ? 'bicara' : keadaan === 'mendengar' ? 'mendengar' : 'berpikir');
      if (keadaan !== 'menyambung') {
        clearTimeout(lambat);
        if (wadahGalat.querySelector('.tl-kartu--kaca')) isi(wadahGalat);
      }
      if (keadaan === 'bicara') batalHitungTutup();
      if (keadaan === 'terputus') penangan.terputus();
    }),
    sesi.pada('tingkatSuara', (tingkat) => maskot.setelTingkatSuara(tingkat)),
    sesi.pada('teks', (ucapan) => {
      const aman = samarkan(ucapan.teks.slice(0, 600)).teks;
      batalHitungTutup();
      if (ucapan.peran === 'tabe') {
        ucapanTabe.textContent = aman;
      } else if (ucapan.akhir) {
        ucapanWarga = [...ucapanWarga, aman];
        tulisWarga();
        if (mintaSelesai(ucapan.teks)) selesaiAtasPermintaan();
      }
    }),
    sesi.pada('kartuBerubah', (baru) => {
      terapkanIsianModel({ ...baru }, true);
      // dukung_kasus hanya menerima id dari cek_kasus_sekitar (live/fungsi.ts); gabungIsian memeriksa bentuknya lagi.
      if (baru.dukung_id_kasus) terapkanIsian({ dukung_id_kasus: baru.dukung_id_kasus });
    }),
    sesi.pada('gambarDiambil', (dataUrl) => void kompresDataUrl(dataUrl).then(simpanFoto)),
    sesi.pada('diam', mulaiHitungTutup),
    sesi.pada('galat', (sebab) => galat('Ada kendala', typeof sebab.pesan === 'string' ? sebab.pesan.slice(0, 200) : 'Coba lagi sebentar.')),
    pantauKartu((terkini, berubah) => {
      kartu.perbarui(terkini, berubah);
      if (perluLayarDarurat(terkini)) {
        penangan.tutup();
        gantiAlamat('/darurat');
      }
    }),
  ];
  const detak = setInterval(() => {
    if (mulaiPada > 0) pil.textContent = menitDetik(Math.floor((Date.now() - mulaiPada) / 1000));
  }, 1000);

  isi(
    utama,
    el('div', { class: 'tl-kepala' }, el('button', { type: 'button', class: 'tl-tombol-ikon tl-tombol-ikon--kaca', 'aria-label': 'Tutup dan batalkan aduan', onclick: () => keluar('/', true) }, ikon('tutup', 20)), pil, el('div', { class: 'tl-kepala__kanan' }, tombolSelesai)),
    video,
    el('div', { class: 'tl-bicara__tengah' }, maskot.elemen, status),
    wadahWarga,
    ucapanTabe,
    wadahGalat,
    kartu.elemen,
    el('div', { class: 'tl-aksi-bawah' }, tombolKamera, tombolMik, tombolKetik, tombolPotret),
    pilihGaleri,
  );
  isi(akar, utama);

  return () => {
    aktif = false;
    tutupLapis?.();
    maskot.hancurkan();
    clearInterval(detak);
    clearTimeout(lambat);
    clearTimeout(batasSesi);
    clearTimeout(tundaSelesai);
    batalHitungTutup();
    lepas.forEach((l) => l());
  };
}
