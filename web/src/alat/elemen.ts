/**
 * Pembuat elemen DOM kecil. Semua isi ditulis sebagai teks (textContent), tidak pernah sebagai HTML,
 * sehingga data dari warga, Firestore, atau model tidak bisa menyisipkan markah.
 */

type Anak = Node | string | number | null | undefined | false;
type NilaiAtribut = string | number | boolean | undefined | ((kejadian: Event) => void);
export type Atribut = Record<string, NilaiAtribut>;

function pasangAtribut(elemen: Element, atribut: Atribut): void {
  for (const [nama, nilai] of Object.entries(atribut)) {
    if (nilai === undefined || nilai === false) continue;
    if (typeof nilai === 'function') {
      elemen.addEventListener(nama.replace(/^on/, '').toLowerCase(), nilai);
    } else if (nilai === true) {
      elemen.setAttribute(nama, '');
    } else {
      elemen.setAttribute(nama, String(nilai));
    }
  }
}

function pasangAnak(elemen: Element, anak: readonly Anak[]): void {
  for (const satu of anak) {
    if (satu === null || satu === undefined || satu === false) continue;
    elemen.append(satu instanceof Node ? satu : document.createTextNode(String(satu)));
  }
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, atribut: Atribut = {}, ...anak: Anak[]): HTMLElementTagNameMap[K] {
  const elemen = document.createElement(tag);
  pasangAtribut(elemen, atribut);
  pasangAnak(elemen, anak);
  return elemen;
}

/** Mengganti seluruh isi wadah. */
export function isi(wadah: Element, ...anak: Anak[]): void {
  wadah.replaceChildren();
  pasangAnak(wadah, anak);
}

/** Menyalin teks ke papan klip. false bila browser menolak. */
export async function salin(teks: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(teks);
    return true;
  } catch {
    return false;
  }
}
