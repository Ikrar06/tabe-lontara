import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@gaya/tabe-token.css';
import '@gaya/tabe-komponen.css';
import './gaya/kerangka.css';
import './gaya/panel.css';
import './gaya/rincian.css';
import './gaya/dialog.css';
import './gaya/gerak.css';
import { Aplikasi } from './Aplikasi';

const akar = document.getElementById('akar');
if (!akar) throw new Error('Elemen #akar tidak ada di index.html.');

createRoot(akar).render(
  <StrictMode>
    <Aplikasi />
  </StrictMode>,
);
