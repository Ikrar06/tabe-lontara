/*
 * Tabe': pengisi form "Buat Aduan Baru" Lontara+
 *
 * Cara pakai: buka https://lontaraplus.go.id/complaint/form dalam keadaan login,
 * tempel seluruh berkas ini di console browser (atau jalankan lewat
 * page.evaluate di Playwright), lalu panggil:
 *
 *   await isiAduanLontara({
 *     cariAlamat: 'Jalan Sultan Alauddin Gunung Sari Makassar',
 *     pilihSaran: 'Jalan Sultan Alauddin, Gunung Sari, Rappocini',
 *     detailAlamat: 'Jl. Sultan Alauddin, depan minimarket, Kel. Gunung Sari, Kec. Rappocini',
 *     detailAduan: 'Ada lubang besar di depan minimarket, kalau hujan tergenang.',
 *     judul: 'Jalan berlubang dan tergenang depan minimarket',
 *     kategori: 'Jalan Bolong',
 *     foto: [{ url: 'https://.../tl-0418.jpg', nama: 'tl-0418.jpg' }], // boleh lebih dari satu
 *   });
 *
 * Lontara+ web dibuat dengan Flutter, jadi tidak ada <input> biasa. Skrip ini
 * menyalakan lapisan aksesibilitas Flutter (flt-semantics), lalu mengisi kolom
 * dan menekan tombol berdasarkan labelnya, bukan berdasarkan koordinat layar.
 *
 * Teruji 13 Des 2026: unggah foto, seluruh isian, "Simpan Draft", dan
 * penekanan "Kirim Aduan" berikut pertanyaan izin WhatsApp.
 * Catatan uji kirim 13 Des 2026 12.55 WITA: form menerima Kirim, tetapi
 * permintaan aplikasi Lontara+ sendiri (POST api-lontara.makassarkota.go.id
 * /v1/aduan) ditolak di tahap preflight CORS, sehingga tiket tidak terbentuk.
 * Itu terjadi di sisi server Lontara+, bukan di skrip ini.
 * Kategori wajib diisi untuk mengirim (untuk draft tidak).
 *
 * Foto: form memakai <input type="file" accept="image/*" multiple>. Skrip
 * mencegat pembukaan jendela pilih berkas, lalu menyerahkan berkas langsung.
 * Tiap foto boleh berupa { url, nama } (server asal harus mengizinkan CORS)
 * atau { berkas: File }. Batas Lontara+: JPG/PNG, maksimal 10 MB per berkas.
 */

async function isiAduanLontara(paket, { akhir = 'draft', padaSaranPertama = null } = {}) {
  const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
  const simpul = () => [...document.querySelectorAll('flt-semantics')];
  const teks = (n) =>
    (n.getAttribute('aria-label') || (n.childElementCount ? '' : n.textContent) || '').trim();
  const kolom = () => [...document.querySelectorAll('flt-semantics textarea, flt-semantics input')];
  const tunggu = async (cari, ms = 8000) => {
    const mulai = Date.now();
    while (Date.now() - mulai < ms) {
      const hasil = cari();
      if (hasil) return hasil;
      await tidur(200);
    }
    return null;
  };
  const gagal = (pesan) => {
    throw new Error("Tabe': " + pesan);
  };

  // 1. Nyalakan lapisan aksesibilitas Flutter bila belum aktif.
  const pemicu = document.querySelector('flt-semantics-placeholder');
  if (pemicu) pemicu.click();
  if (!(await tunggu(() => simpul().length > 5))) gagal('lapisan aksesibilitas tidak aktif');

  const gulir = async (y) => {
    // Flutter kadang mengembalikan posisi gulir, jadi dipastikan dan diulang.
    for (let i = 0; i < 4; i++) {
      const wadah = simpul()
        .filter((n) => /scroll|auto/.test(getComputedStyle(n).overflowY))
        .sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
      if (wadah) wadah.scrollTop = y;
      await tidur(900);
      if (wadah && wadah.isConnected) {
        const tujuan = Math.min(y, wadah.scrollHeight - wadah.clientHeight);
        if (Math.abs(wadah.scrollTop - tujuan) < 50) return;
      }
    }
  };
  const ketik = async (label, isi) => {
    const el = await tunggu(() =>
      kolom().find((k) => (k.getAttribute('aria-label') || '').startsWith(label)),
    );
    if (!el) gagal('kolom "' + label + '" tidak ditemukan');
    el.focus();
    await tidur(300);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, isi);
    el.setSelectionRange(isi.length, isi.length);
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: isi }));
    await tidur(400);
    el.blur(); // tanpa ini isi kolom terakhir bisa hilang saat halaman digulir
    await tidur(300);
  };
  const tekan = async (label, { persis = false, peran = null } = {}) => {
    const el = await tunggu(() =>
      simpul().find(
        (n) =>
          (persis ? teks(n) === label : teks(n).startsWith(label)) &&
          (!peran || n.getAttribute('role') === peran),
      ),
    );
    if (!el) gagal('tombol "' + label + '" tidak ditemukan');
    el.click();
    await tidur(1200);
  };

  // 2. Foto: serahkan berkas tanpa membuka jendela pilih berkas.
  if (paket.foto && paket.foto.length) {
    const berkas = [];
    for (const f of paket.foto) {
      if (f.berkas) berkas.push(f.berkas);
      else {
        const blob = await (await fetch(f.url)).blob();
        berkas.push(new File([blob], f.nama || 'foto.jpg', { type: blob.type || 'image/jpeg' }));
      }
    }
    const klikAsli = HTMLInputElement.prototype.click;
    let tercegat = false;
    HTMLInputElement.prototype.click = function () {
      if (this.type !== 'file') return klikAsli.call(this);
      tercegat = true;
      const el = this;
      setTimeout(() => {
        const dt = new DataTransfer();
        berkas.forEach((b) => dt.items.add(b));
        el.files = dt.files;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }, 150);
    };
    try {
      await gulir(0);
      await tekan('Tap disini untuk unggah foto');
      await tidur(2500);
    } finally {
      HTMLInputElement.prototype.click = klikAsli;
    }
    if (!tercegat) gagal('jendela unggah foto tidak tercegat');
  }

  // 3. Lokasi: cari alamat, pilih saran, pastikan titik.
  // Lontara+ mencari alamat lewat Nominatim (OpenStreetMap), yang kadang lambat
  // atau menolak dengan 429 (teramati 20 Des 2026). Pencarian diulang sekali;
  // bila saran tetap tidak muncul, isian lain tetap diisi dan draf tidak
  // disimpan, supaya petugas cukup memilih lokasi lalu menekan Simpan Draft.
  await gulir(450);
  const tombol = () => simpul().filter((n) => n.getAttribute('role') === 'button');
  const tombolAwal = new Set(tombol().map((n) => n.id));
  const saranBaru = () => tombol().find((n) => !tombolAwal.has(n.id) && teks(n).includes(','));
  const cariSaran = async (teksCari) => {
    await ketik('Cari alamat', teksCari);
    return tunggu(() => simpul().find((n) => teks(n).startsWith(paket.pilihSaran)) || saranBaru(), 12000);
  };
  let lokasiTerisi = false;
  if ((await cariSaran(paket.cariAlamat)) || (await cariSaran(paket.cariAlamat + ' '))) {
    const diminta = simpul().find((n) => teks(n).startsWith(paket.pilihSaran));
    const dipilih = diminta || saranBaru();
    // Saran yang diminta tidak ada: pakai saran pertama dan laporkan.
    if (!diminta && padaSaranPertama) padaSaranPertama(teks(dipilih));
    dipilih.click();
    await tidur(2700);
    await tekan('Titik Koordinat Sudah Sesuai', { persis: true });
    lokasiTerisi = true;
  }
  await ketik('Masukkan detail lokasi', paket.detailAlamat.slice(0, 200));

  // 4. Detail aduan, judul, kategori.
  await gulir(1300);
  await ketik('Ceritakan aduan', paket.detailAduan.slice(0, 1000));
  await ketik('Masukkan judul aduan', paket.judul);
  if (paket.kategori) {
    await tekan('Pilih kategori aduan', { persis: true });
    await ketik('Cari', paket.kategori);
    await tidur(800);
    await tekan(paket.kategori, { persis: true, peran: 'radio' });
    await tekan('Terapkan', { persis: true });
  }

  // 5. Akhir: simpan draft (bawaan) atau kirim. Tanpa lokasi, berhenti di sini.
  if (!lokasiTerisi) return 'tanpa lokasi';
  if (akhir === 'draft') {
    await gulir(99999); // tombol ada di bawah pilihan izin WhatsApp (form 18 Des 2026)
    await tekan('Simpan Draft', { persis: true });
  } else if (akhir === 'kirim') {
    if (!paket.kategori) gagal('kategori wajib diisi untuk mengirim');
    await gulir(99999);
    await tekan('Kirim Aduan', { persis: true });
    // Lontara+ bertanya: "Apakah anda setuju untuk bisa dihubungi melalui WA
    // oleh petugas teknis?" Bawaan: Tidak. Setel paket.izinWA = true untuk Setuju.
    await tidur(1500);
    await tekan(paket.izinWA ? 'Setuju' : 'Tidak', { persis: true });
    await tidur(5000);
    if (simpul().some((n) => teks(n) === 'Mengerti')) gagal('Lontara+ menolak kiriman (Terjadi Kesalahan)');
  }
  return 'selesai: ' + akhir;
}
