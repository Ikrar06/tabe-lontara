/*
 * Service worker web warga (Lapis C, C6): cangkang offline.
 *
 * Aturan docs/KEAMANAN.md: hanya cangkang (HTML, JS, CSS, ikon) yang disimpan. Jawaban /api/**, data
 * Firestore, dan semua permintaan ke asal lain tidak pernah disentuh, jadi langsung ke jaringan.
 *  - Halaman (navigasi): jaringan dulu, supaya versi terbaru selalu dipakai saat ada sinyal. Bila jaringan
 *    gagal, cangkang terakhir dipakai; layar sendiri menampilkan keadaan sinyal lemah.
 *  - /assets/** (nama berkas berhash, tidak pernah berubah): cache dulu, lalu disimpan saat pertama dimuat.
 *  - Ikon dan manifest: cache dulu, diperbarui di belakang.
 * /petugas berada di luar cangkang ini dan selalu langsung ke jaringan.
 * Header no-cache untuk /sw.js sudah diatur di firebase.json.
 */

const CANGKANG = 'tabe-cangkang-v1';
const KUNCI_HALAMAN = '/';
const BATAS_ASET = 80;
const AWAL = [KUNCI_HALAMAN, '/manifest.webmanifest', '/ikon/icon-192.png'];

self.addEventListener('install', (kejadian) => {
  kejadian.waitUntil(
    caches
      .open(CANGKANG)
      .then((cache) => cache.addAll(AWAL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (kejadian) => {
  kejadian.waitUntil(
    caches
      .keys()
      .then((nama) => Promise.all(nama.filter((n) => n.startsWith('tabe-') && n !== CANGKANG).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

/** Jalur yang tidak pernah dilayani dari cache. */
function dilewati(jalur) {
  return jalur.startsWith('/api/') || jalur.startsWith('/petugas') || jalur.startsWith('/__/') || jalur === '/sw.js';
}

/** Buang entri paling lama bila cache melewati batas (urutan kunci mengikuti urutan simpan). */
async function pangkas(cache) {
  const kunci = await cache.keys();
  const lebih = kunci.length - BATAS_ASET;
  for (let i = 0; i < lebih; i += 1) await cache.delete(kunci[i]);
}

async function halaman(permintaan) {
  const cache = await caches.open(CANGKANG);
  try {
    const jawaban = await fetch(permintaan);
    const jenis = jawaban.headers.get('content-type') ?? '';
    if (jawaban.ok && jenis.includes('text/html')) await cache.put(KUNCI_HALAMAN, jawaban.clone());
    return jawaban;
  } catch {
    const tersimpan = await cache.match(KUNCI_HALAMAN);
    if (tersimpan) return tersimpan;
    return new Response('Tidak ada sambungan internet. Coba lagi saat sinyal kembali.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

async function aset(permintaan) {
  const cache = await caches.open(CANGKANG);
  const tersimpan = await cache.match(permintaan);
  if (tersimpan) return tersimpan;
  const jawaban = await fetch(permintaan);
  if (jawaban.ok && jawaban.type === 'basic') {
    await cache.put(permintaan, jawaban.clone());
    await pangkas(cache);
  }
  return jawaban;
}

async function ikon(permintaan) {
  const cache = await caches.open(CANGKANG);
  const tersimpan = await cache.match(permintaan);
  const segar = fetch(permintaan)
    .then(async (jawaban) => {
      if (jawaban.ok && jawaban.type === 'basic') await cache.put(permintaan, jawaban.clone());
      return jawaban;
    })
    .catch(() => undefined);
  if (tersimpan) return tersimpan;
  const jawaban = await segar;
  return jawaban ?? Response.error();
}

self.addEventListener('fetch', (kejadian) => {
  const permintaan = kejadian.request;
  if (permintaan.method !== 'GET') return;
  const alamat = new URL(permintaan.url);
  if (alamat.origin !== self.location.origin || dilewati(alamat.pathname)) return;

  if (permintaan.mode === 'navigate') {
    kejadian.respondWith(halaman(permintaan));
  } else if (alamat.pathname.startsWith('/assets/')) {
    kejadian.respondWith(aset(permintaan));
  } else if (alamat.pathname.startsWith('/ikon/') || alamat.pathname === '/manifest.webmanifest') {
    kejadian.respondWith(ikon(permintaan));
  }
});
