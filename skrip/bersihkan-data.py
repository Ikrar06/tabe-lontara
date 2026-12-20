"""Menghapus data contoh dari Firestore (butir D2), dan hanya itu.

Pakai (dari akar repositori):
    python skrip/bersihkan-data.py staging --kering   # lihat dulu yang akan dihapus
    python skrip/bersihkan-data.py staging
    python skrip/bersihkan-data.py produksi           # minta ID project diketik ulang

Yang dihapus hanya ID yang tercantum di data/contoh/kasus.json (rentang
K-9xxx, a_9xxx, TL-9xxx) beserta jejak dan salinan kasus_publik-nya. Kasus contoh yang sudah memuat aduan
sungguhan tidak dihapus, melainkan dilaporkan, supaya aduan warga tidak
kehilangan kasusnya. Kunci sama dengan skrip isi-data-contoh.py.
"""

from data_contoh import baca_argumen, buka_firestore, daftar_id, id_project, muat_contoh, pastikan_produksi


def main() -> None:
    arg = baca_argumen("Menghapus data contoh Tabe' Lontara dari Firestore.")
    id_kasus, id_aduan, kode_lacak = daftar_id(muat_contoh())
    project = id_project(arg.lingkungan)
    print(f"Tujuan: {arg.lingkungan} ({project}). Calon dihapus: {len(id_kasus)} kasus beserta jejaknya, {len(id_aduan)} aduan, {len(kode_lacak)} lacak.")

    if arg.kering:
        for jalur in [f"kasus/{i}" for i in id_kasus] + [f"kasus_publik/{i}" for i in id_kasus] + [f"aduan/{i}" for i in id_aduan] + [f"lacak/{k}" for k in kode_lacak]:
            print("  hapus", jalur)
        print("Mode kering: tidak ada yang dihapus.")
        return
    if arg.lingkungan == "produksi":
        pastikan_produksi(project)

    db = buka_firestore(project)
    milik_contoh = set(id_aduan)
    dilewati: list[str] = []
    terhapus = 0
    for ik in id_kasus:
        ref = db.document(f"kasus/{ik}")
        ada = ref.get()
        if ada.exists and set(ada.to_dict().get("id_aduan", [])) - milik_contoh:
            dilewati.append(ik)
            continue
        for j in ref.collection("jejak").list_documents():
            j.delete()
            terhapus += 1
        if ada.exists:
            ref.delete()
            terhapus += 1
        # Salinan peta warga (kasus_publik) ikut dihapus supaya titik contoh tidak tertinggal di #/sekitar.
        publik = db.document(f"kasus_publik/{ik}")
        if publik.get().exists:
            publik.delete()
            terhapus += 1
    for jalur in [f"aduan/{i}" for i in id_aduan] + [f"lacak/{k}" for k in kode_lacak]:
        ref = db.document(jalur)
        if ref.get().exists:
            ref.delete()
            terhapus += 1

    print(f"Selesai. {terhapus} dokumen contoh dihapus dari {project}.")
    if dilewati:
        print("Tidak dihapus karena sudah memuat aduan sungguhan: " + ", ".join(dilewati) + ". Periksa di dashboard.")


if __name__ == "__main__":
    main()
