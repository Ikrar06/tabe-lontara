/**
 * Service worker ekstensi Teruskan ke Lontara+.
 *
 * Dasbor petugas mengirim { jenis: 'teruskan', paket }. Ekstensi mencari jendela Lontara+ yang sudah
 * login, membuka form Buat Aduan, lalu menjalankan adaptor (isi-form-lontara.js + teruskan-paket.js,
 * salinan persis dari adaptor/) di halaman itu sampai Simpan Draft. Kirim Aduan tidak pernah ditekan.
 * Tidak memanggil API Lontara+, tidak membaca kuki atau sesi, tidak mencatat isi aduan.
 */
import { ALAMAT_FORM, BATAS_BYTE_FOTO, asalSah, diFormLontara, hasil, periksaPesan, tabLontara } from './pesan.js';

const BATAS_SELURUH_MS = 90_000;
const BATAS_MUAT_MS = 30_000;
const POLA_TAB = ['https://lontaraplus.go.id/*', 'https://www.lontaraplus.go.id/*'];

let sibuk = false;

const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

async function denganBatas(janji, ms, pesan) {
  let pewaktu;
  const habis = new Promise((_, tolak) => {
    pewaktu = setTimeout(() => tolak(new Error(pesan)), ms);
  });
  try {
    return await Promise.race([janji, habis]);
  } finally {
    clearTimeout(pewaktu);
  }
}

function keBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let biner = '';
  for (let i = 0; i < bytes.length; i += 0x8000) biner += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(biner);
}

/** Foto diunduh di sini: izin host ekstensi tidak terkena CORS bucket. */
async function unduhFoto(foto) {
  const hasilUnduh = [];
  for (const f of foto) {
    const jawaban = await fetch(f.url, { credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
    if (!jawaban.ok) throw new Error('foto: unduh gagal ' + jawaban.status);
    const buffer = await jawaban.arrayBuffer();
    if (buffer.byteLength > BATAS_BYTE_FOTO) throw new Error('foto: terlalu besar');
    hasilUnduh.push({ url: f.url, base64: keBase64(buffer), jenis: jawaban.headers.get('content-type') || 'image/jpeg' });
  }
  return hasilUnduh;
}

function tungguMuat(tabId) {
  return denganBatas(
    new Promise((selesai) => {
      const dengar = (id, ubah) => {
        if (id === tabId && ubah.status === 'complete') {
          chrome.tabs.onUpdated.removeListener(dengar);
          selesai();
        }
      };
      chrome.tabs.onUpdated.addListener(dengar);
      chrome.tabs.get(tabId).then((tab) => {
        if (tab.status === 'complete') {
          chrome.tabs.onUpdated.removeListener(dengar);
          selesai();
        }
      });
    }),
    BATAS_MUAT_MS,
    'persiapan: halaman Lontara+ tidak selesai dimuat',
  );
}

/** Tab Lontara+ di jendela mana pun; form diutamakan. Tanpa tab: jendela baru. */
async function siapkanTab() {
  const semua = (await chrome.tabs.query({ url: POLA_TAB })).filter((t) => tabLontara(t.url));
  let tab = semua.find((t) => diFormLontara(t.url)) || semua[0];
  if (!tab) {
    const jendela = await chrome.windows.create({ url: ALAMAT_FORM, focused: true });
    tab = jendela.tabs[0];
  } else {
    // Tab yang dipakai ulang selalu dimuat ulang: form harus kosong dan di posisi atas.
    // Form yang sudah tergulir menyembunyikan kolom "Cari alamat" dari lapisan aksesibilitas
    // Flutter, dan sisa isian percobaan sebelumnya bisa ikut tersimpan (20 Des 2026).
    if (diFormLontara(tab.url)) await chrome.tabs.reload(tab.id);
    else tab = await chrome.tabs.update(tab.id, { url: ALAMAT_FORM });
    // Sesaat sesudah perintah muat, status tab masih 'complete' milik halaman lama.
    await tidur(1200);
  }
  await tungguMuat(tab.id);
  // Kerangka Flutter muncul jauh sebelum form selesai digambar. Form dianggap
  // siap bila kolom "Cari alamat" sudah ada di lapisan aksesibilitas, yang
  // dinyalakan di sini (aman diulang). Tanpa ini adaptor bisa mulai terlalu
  // dini dan gagal dengan 'kolom "Cari alamat" tidak ditemukan' (20 Des 2026).
  const mulai = Date.now();
  let kerangka = 0;
  while (Date.now() - mulai < BATAS_MUAT_MS) {
    const kini = await chrome.tabs.get(tab.id);
    const [{ result: keadaan } = {}] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: 'MAIN',
      func: () => {
        if (!document.querySelector('flutter-view, flt-glass-pane')) return 'muat';
        document.querySelector('flt-semantics-placeholder')?.click();
        return document.querySelector('flt-semantics input[aria-label^="Cari alamat"], flt-semantics textarea[aria-label^="Cari alamat"]') ? 'form' : 'kerangka';
      },
    });
    if (keadaan === 'form' && diFormLontara(kini.url)) {
      await tidur(800);
      return kini;
    }
    if (keadaan !== 'muat') kerangka += 1;
    // Flutter sudah jalan cukup lama tetapi alamatnya bukan form: biasanya diarahkan ke halaman login.
    if (kerangka >= 10 && !diFormLontara(kini.url)) throw new Error('login: form Lontara+ tidak terbuka');
    await tidur(500);
  }
  throw new Error('persiapan: form Lontara+ tidak muncul');
}

/** Dijalankan di halaman (dunia MAIN): fetch alamat foto paket dijawab dari bytes yang sudah diunduh. */
function pasangPembungkusFetch(daftar) {
  const peta = new Map(daftar.map((f) => [f.url, f]));
  const asli = window.fetch;
  window.__tabeFetchAsli = asli;
  window.fetch = function (masukan, opsi) {
    const alamat = typeof masukan === 'string' ? masukan : masukan && masukan.url;
    const foto = peta.get(alamat);
    if (!foto) return asli.call(this, masukan, opsi);
    const biner = atob(foto.base64);
    const bytes = new Uint8Array(biner.length);
    for (let i = 0; i < biner.length; i++) bytes[i] = biner.charCodeAt(i);
    return Promise.resolve(new Response(new Blob([bytes], { type: foto.jenis }), { status: 200 }));
  };
}

/** Dijalankan di halaman: adaptor asli, lalu fetch asli dikembalikan apa pun hasilnya. */
async function jalankanAdaptor(paket) {
  try {
    if (typeof teruskanPaket !== 'function') return { berhasil: false, langkah: 'periksa', pesan: 'Adaptor tidak termuat di tab Lontara+.' };
    // eslint-disable-next-line no-undef
    return await teruskanPaket(paket, { beriTahu: () => undefined, cetak: () => undefined });
  } finally {
    if (window.__tabeFetchAsli) {
      window.fetch = window.__tabeFetchAsli;
      delete window.__tabeFetchAsli;
    }
  }
}

function pesanGagal(galat) {
  const mentah = String((galat && galat.message) || galat);
  if (mentah.startsWith('login:')) return hasil(false, 'persiapan', 'Form Lontara+ belum terbuka. Login Lontara+ dulu di jendela itu, lalu tekan Coba lagi.');
  if (mentah.startsWith('foto:')) return hasil(false, 'foto', 'Foto aduan tidak bisa diunduh untuk Lontara+. Unggah foto sendiri di form, atau pakai Salin paket.');
  if (mentah.startsWith('persiapan:')) return hasil(false, 'persiapan', 'Form Lontara+ tidak siap. Periksa jendela Lontara+, lalu tekan Coba lagi.');
  if (mentah.startsWith('habis:')) return hasil(false, 'draft', 'Pengisian terlalu lama. Periksa daftar draf di Lontara+ sebelum mengulang.');
  return hasil(false, 'persiapan', 'Ekstensi tidak bisa mengisi form Lontara+. Pakai Salin paket.');
}

async function teruskan(paket, tabDasbor) {
  const foto = await unduhFoto(paket.foto);
  const tab = await siapkanTab();
  await chrome.windows.update(tab.windowId, { focused: true });
  await chrome.tabs.update(tab.id, { active: true });
  const target = { tabId: tab.id };
  try {
    await chrome.scripting.executeScript({ target, world: 'MAIN', files: ['isi-form-lontara.js', 'teruskan-paket.js'] });
    if (foto.length) await chrome.scripting.executeScript({ target, world: 'MAIN', func: pasangPembungkusFetch, args: [foto] });
    const [{ result } = {}] = await chrome.scripting.executeScript({ target, world: 'MAIN', func: jalankanAdaptor, args: [paket] });
    if (!result || typeof result.berhasil !== 'boolean') return hasil(false, 'draft', 'Hasil dari form Lontara+ tidak terbaca. Periksa daftar draf di Lontara+.');
    return hasil(result.berhasil, String(result.langkah || ''), String(result.pesan || '').slice(0, 600));
  } finally {
    // Kembali ke tab dashboard, juga bila form Lontara+ dibuka di jendela yang sama.
    if (tabDasbor && typeof tabDasbor.id === 'number') {
      await chrome.windows.update(tabDasbor.windowId, { focused: true }).catch(() => undefined);
      await chrome.tabs.update(tabDasbor.id, { active: true }).catch(() => undefined);
    }
  }
}

chrome.runtime.onMessageExternal.addListener((mentah, pengirim, jawab) => {
  if (!asalSah(pengirim.origin)) {
    jawab(hasil(false, 'periksa', 'Asal permintaan tidak dikenal.'));
    return false;
  }
  const pesan = periksaPesan(mentah);
  if (!pesan) {
    jawab(hasil(false, 'periksa', 'Paket tidak sah. Salin ulang dari dasbor.'));
    return false;
  }
  if (pesan.jenis === 'ping') {
    jawab({ ada: true, versi: chrome.runtime.getManifest().version });
    return false;
  }
  if (sibuk) {
    jawab(hasil(false, 'periksa', 'Masih mengisi form Lontara+. Tunggu sampai selesai.'));
    return false;
  }
  sibuk = true;
  denganBatas(teruskan(pesan.paket, pengirim.tab), BATAS_SELURUH_MS, 'habis: lewat batas waktu')
    .then(jawab, (galat) => jawab(pesanGagal(galat)))
    .finally(() => {
      sibuk = false;
    });
  return true;
});
