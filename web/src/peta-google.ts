/**
 * Memuat Google Maps JavaScript API sekali, hanya saat layar peta sekitar dibuka.
 * Kunci browser dibatasi perujuk di konsol Google; tidak ada kunci server di sini.
 */

export type PetaGoogle = any;

let muat: Promise<PetaGoogle> | undefined;

export function kunciPeta(): string {
  return (import.meta.env.VITE_MAPS_API_KEY_BROWSER ?? '').trim();
}

export function muatPetaGoogle(): Promise<PetaGoogle> {
  muat ??= new Promise((selesai, gagal) => {
    const kunci = kunciPeta();
    if (!kunci) {
      gagal(new Error('kunci peta kosong'));
      return;
    }
    const w = window as any;
    if (w.google?.maps?.Map) {
      selesai(w.google.maps);
      return;
    }
    const nama = `__tabePeta${Date.now()}`;
    w[nama] = () => {
      delete w[nama];
      selesai(w.google.maps);
    };
    const skrip = document.createElement('script');
    skrip.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(kunci)}&loading=async&language=id&region=ID&callback=${nama}`;
    skrip.async = true;
    skrip.onerror = () => {
      muat = undefined;
      gagal(new Error('peta gagal dimuat'));
    };
    document.head.append(skrip);
  });
  return muat;
}
