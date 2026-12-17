import { doc, getFirestore, onSnapshot } from 'firebase/firestore';
import { aplikasiFirebase, siapkanAppCheck } from './firebase';
import { bacaLacak } from './lacak';
import type { PenanganLacak } from './lacak';

const PESAN_GALAT = 'Status belum bisa dimuat. Periksa internet Anda, lalu coba lagi.';

/** Dimuat hanya saat layar lacak dibuka, supaya pustaka Firestore tidak membebani Beranda. */
export function pantauLacakFirestore(kode: string, penangan: PenanganLacak): () => void {
  let berhenti: (() => void) | undefined;
  let dibatalkan = false;
  siapkanAppCheck()
    .then(aplikasiFirebase)
    .then((aplikasi) => {
      if (dibatalkan) return;
      berhenti = onSnapshot(
        doc(getFirestore(aplikasi), 'lacak', kode),
        (potret) => {
          if (!potret.exists()) {
            penangan({ jenis: 'tidak_ada' });
            return;
          }
          const lacak = bacaLacak(kode, potret.data());
          penangan(lacak ? { jenis: 'ada', lacak } : { jenis: 'galat', pesan: PESAN_GALAT });
        },
        () => penangan({ jenis: 'galat', pesan: PESAN_GALAT }),
      );
    })
    .catch(() => {
      if (!dibatalkan) penangan({ jenis: 'galat', pesan: PESAN_GALAT });
    });
  return () => {
    dibatalkan = true;
    berhenti?.();
  };
}
