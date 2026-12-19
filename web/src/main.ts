import './gaya/tabe-token.css';
import './gaya/tabe-komponen.css';
import './gaya/tabe-layar.css';
import './gaya/tabe-setelan.css';
import { daftarkanCangkang } from './alat/cangkang';
import { el } from './alat/elemen';
import { mulaiRouter } from './router';
import { terapkanTampilan } from './simpan/setelan';

const akar = document.getElementById('akar');
if (!akar) throw new Error('Elemen #akar tidak ada di index.html');

terapkanTampilan();
akar.classList.add('tl-bingkai');
if (import.meta.env.VITE_LINGKUNGAN === 'staging') {
  document.body.append(el('div', { class: 'tl-pita-uji', role: 'note' }, 'Uji coba'));
}
mulaiRouter(akar);
daftarkanCangkang();
