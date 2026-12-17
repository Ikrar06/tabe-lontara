import './gaya/tabe-token.css';
import './gaya/tabe-komponen.css';
import './gaya/tabe-layar.css';
import { el } from './alat/elemen';
import { mulaiRouter } from './router';

const akar = document.getElementById('akar');
if (!akar) throw new Error('Elemen #akar tidak ada di index.html');

akar.classList.add('tl-bingkai');
if (import.meta.env.VITE_LINGKUNGAN === 'staging') {
  document.body.append(el('div', { class: 'tl-pita-uji', role: 'note' }, 'Uji coba'));
}
mulaiRouter(akar);
