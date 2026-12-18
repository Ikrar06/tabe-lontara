import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

interface PropDialog {
  judul: string;
  keterangan?: string;
  /** Hiasan di kiri judul (maskot atau tanda centang). */
  lambang?: ReactNode;
  /** Kosongkan untuk dialog yang tidak boleh ditutup selama permintaan berjalan. */
  padaTutup?: () => void;
  children: ReactNode;
}

/** Dialog 480 px, bayangan melayang, sudut besar (spesifikasi-developer.png). */
export function Dialog({ judul, keterangan, lambang, padaTutup, children }: PropDialog) {
  const idJudul = useId();
  const kotak = useRef<HTMLDivElement>(null);

  useEffect(() => {
    kotak.current?.focus();
  }, []);

  useEffect(() => {
    if (!padaTutup) return undefined;
    const tekan = (kejadian: KeyboardEvent) => {
      if (kejadian.key === 'Escape') padaTutup();
    };
    window.addEventListener('keydown', tekan);
    return () => window.removeEventListener('keydown', tekan);
  }, [padaTutup]);

  return (
    <div className="pt-tirai">
      <div ref={kotak} className="pt-dialog" role="dialog" aria-modal="true" aria-labelledby={idJudul} tabIndex={-1}>
        <div className="pt-dialog__kepala">
          {lambang}
          <div>
            <h2 id={idJudul} className="tl-teks-judul-3 pt-rapat">{judul}</h2>
            {keterangan ? <p className="tl-teks-label-reguler pt-redup pt-rapat">{keterangan}</p> : null}
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
