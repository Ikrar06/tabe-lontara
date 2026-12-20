import { el, isi } from '../alat/elemen';
import { ikon } from '../komponen/ikon';
import { keadaan } from '../komponen/label';
import { pindah } from '../router';
import type { PetaGoogle } from '../peta-google';
import type { KasusSekitar } from '../sekitar-firestore';

/**
 * Peta sekitar (C3): masalah yang sudah dilaporkan warga dalam 1 km dari HP ini.
 * Jangkauan peta dikunci sekitar 1,3 km dan zoom tidak bisa dijauhkan, jadi warga hanya
 * melihat sekitarnya. Kasus digambar sebagai lingkaran petak 150 m, bukan titik persis.
 */

const RADIUS_M = 1000;
const BATAS_DERAJAT = 0.012;
const ZOOM_AWAL = 16;
const ZOOM_MIN = 15;
const ZOOM_MAKS = 18;
const RADIUS_PETAK_M = 80;

const NAMA_STATUS: Readonly<Record<KasusSekitar['status'], string>> = {
  diterima: 'Diterima',
  diperiksa: 'Diperiksa',
  diteruskan: 'Diteruskan',
  selesai: 'Selesai',
};

function warna(nama: string, cadangan: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(nama).trim() || cadangan;
}

function titikHp(): Promise<{ lintang: number; bujur: number }> {
  return new Promise((selesai, gagal) => {
    if (!('geolocation' in navigator)) {
      gagal(new Error('tanpa geolokasi'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => selesai({ lintang: p.coords.latitude, bujur: p.coords.longitude }),
      gagal,
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
    );
  });
}

function rincian(kasus: KasusSekitar): HTMLElement {
  const tempat = [kasus.nama_jalan, kasus.kelurahan && `Kel. ${kasus.kelurahan}`].filter(Boolean).join(', ') || 'Sekitar sini';
  return el(
    'div',
    { class: 'tl-sekitar__rincian', role: 'status' },
    el('span', { class: 'tl-teks-isi-besar-tebal' }, kasus.kategori || 'Aduan warga'),
    el('span', { class: 'tl-sekitar__sub' }, tempat),
    el('span', { class: 'tl-sekitar__sub' }, `${NAMA_STATUS[kasus.status]}, ${kasus.jumlah_pelapor} warga melapor`),
  );
}

export function tampil(akar: HTMLElement): () => void {
  let berhenti = false;
  const wadahPeta = el('div', { class: 'tl-sekitar__peta', 'aria-label': 'Peta masalah di sekitar Anda' });
  const ringkas = el('p', { class: 'tl-sekitar__sub' }, 'Mencari lokasi Anda...');
  const wadahRincian = el('div', {});
  const isiLayar = el('div', { class: 'tl-sekitar__isi' }, ringkas, wadahPeta, wadahRincian);

  const gagal = (judul: string, pesan: string): void => {
    if (!berhenti) isi(isiLayar, keadaan('pin', judul, pesan, el('button', { type: 'button', class: 'tl-tombol', onclick: () => location.reload() }, 'Coba lagi')));
  };

  isi(
    akar,
    el(
      'main',
      { class: 'tl-sekitar' },
      el(
        'div',
        { class: 'tl-kepala' },
        el('button', { type: 'button', class: 'tl-tombol-ikon', 'aria-label': 'Kembali ke Beranda', onclick: () => pindah('/') }, ikon('kiri', 20)),
        el('h1', { class: 'tl-teks-judul-3' }, 'Masalah di sekitar'),
      ),
      el('p', { class: 'tl-sekitar__sub' }, 'Yang sudah dilaporkan warga dalam 1 km. Lokasi dibulatkan sekitar 150 m.'),
      isiLayar,
    ),
  );

  void (async () => {
    let titik: { lintang: number; bujur: number };
    try {
      titik = await titikHp();
    } catch {
      gagal('Lokasi belum diizinkan', 'Peta sekitar butuh lokasi HP. Izinkan lokasi, lalu coba lagi. Melapor tetap bisa tanpa lokasi.');
      return;
    }
    let maps: PetaGoogle;
    let daftar: KasusSekitar[];
    try {
      const [{ muatPetaGoogle }, { ambilKasusSekitar }] = await Promise.all([import('../peta-google'), import('../sekitar-firestore')]);
      [maps, daftar] = await Promise.all([muatPetaGoogle(), ambilKasusSekitar(titik, RADIUS_M)]);
    } catch {
      gagal('Peta belum bisa dibuka', 'Periksa internet Anda, lalu coba lagi.');
      return;
    }
    if (berhenti) return;
    const pusat = { lat: titik.lintang, lng: titik.bujur };
    const peta = new maps.Map(wadahPeta, {
      center: pusat,
      zoom: ZOOM_AWAL,
      minZoom: ZOOM_MIN,
      maxZoom: ZOOM_MAKS,
      restriction: {
        latLngBounds: { north: titik.lintang + BATAS_DERAJAT, south: titik.lintang - BATAS_DERAJAT, east: titik.bujur + BATAS_DERAJAT, west: titik.bujur - BATAS_DERAJAT },
        strictBounds: true,
      },
      disableDefaultUI: true,
      zoomControl: true,
      gestureHandling: 'greedy',
      clickableIcons: false,
    });
    new maps.Circle({ map: peta, center: pusat, radius: RADIUS_M, strokeColor: warna('--tl-aksen', '#e8541c'), strokeOpacity: 0.5, strokeWeight: 1, fillOpacity: 0, clickable: false });
    new maps.Marker({ map: peta, position: pusat, title: 'Posisi Anda', clickable: false });
    const aktif = warna('--tl-aksen', '#e8541c');
    const selesai = warna('--tl-status-selesai', '#16a34a');
    for (const kasus of daftar) {
      const lingkaran = new maps.Circle({
        map: peta,
        center: { lat: kasus.tengah.lintang, lng: kasus.tengah.bujur },
        radius: RADIUS_PETAK_M,
        strokeColor: kasus.status === 'selesai' ? selesai : aktif,
        strokeWeight: 2,
        fillColor: kasus.status === 'selesai' ? selesai : aktif,
        fillOpacity: 0.3,
      });
      lingkaran.addListener('click', () => isi(wadahRincian, rincian(kasus)));
    }
    const aktifJumlah = daftar.filter((k) => k.status !== 'selesai').length;
    ringkas.textContent = daftar.length === 0
      ? 'Belum ada masalah yang dilaporkan dalam 1 km dari sini.'
      : `${aktifJumlah} masalah sedang ditangani, ${daftar.length - aktifJumlah} sudah selesai. Ketuk lingkaran untuk melihat.`;
  })();

  return () => {
    berhenti = true;
  };
}
