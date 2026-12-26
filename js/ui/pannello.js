// Il pannello LED in cima: collega il volto alla tela e dice a voce ciò che si vede.

import { creaMatrice, creaPennello } from './led.js';
import { creaCiclo, creaVolto, RIGHE } from './volto.js';
import { nomeAi } from './nomi.js';

const FRASI = { pensa: (chi) => `${nomeAi(chi)} sta pensando`, parla: (chi) => `${nomeAi(chi)} risponde`, riposo: () => '' };

/** annuncio: letto a voce quando cambia. ora: ciò che i LED mostrano, per chi li ascolta invece di guardarli. */
export function creaPannello({ tela, annuncio, ora, caratteri }) {
  const pennello = creaPennello(tela, RIGHE);
  const matrice = creaMatrice(RIGHE, pennello.dipingi);
  const pocoMovimento = matchMedia('(prefers-reduced-motion: reduce)');
  const volto = creaVolto({ matrice, caratteri, fermo: pocoMovimento.matches });
  const ciclo = creaCiclo({ volto, chiedi: (f) => requestAnimationFrame(f), aspetta: (f, ms) => setTimeout(f, ms), annulla: (id) => clearTimeout(id) });

  const misura = () => {
    if (pennello.misura((tela.parentElement.clientWidth || innerWidth) * devicePixelRatio)) matrice.dimentica();
    ciclo.subito();
  };
  addEventListener('resize', misura);
  misura();
  pocoMovimento.addEventListener('change', (e) => {
    volto.fermo(e.matches);
    ciclo.subito();
  });

  const mostra = (nome, dati) => {
    if (nome !== volto.scena()) annuncio.textContent = FRASI[nome]?.(dati?.chi) ?? '';
    volto.mostra(nome, dati);
    ciclo.subito();
  };

  return Object.freeze({
    riposo: () => mostra('riposo'),
    /** conOra: sui LED resta l'ora, perché che cosa succede lo mostra già il serpente attorno allo schermo. */
    pensa: (chi, conOra = false) => mostra('pensa', { chi, conOra }),
    parla(chi, quanti) {
      volto.sente(quanti, performance.now());
      mostra('parla', { chi });
    },
    messaggio(testo, tinta = 'verde') {
      mostra('messaggio', { testo, tinta });
      annuncio.textContent = testo;
    },
    /** Una frase per chi ascolta: sullo schermo non cambia niente. */
    annuncia(testo) {
      annuncio.textContent = testo;
    },
    batteria({ batteria, in_carica: inCarica }) {
      volto.batteria(batteria ?? null, Boolean(inCarica));
      const adesso = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
      ora.textContent = `Ore ${adesso}${typeof batteria === 'number' ? `, batteria ${batteria}%${inCarica ? ', in carica' : ''}` : ''}`;
      ciclo.subito();
    },
    basso(si) {
      document.body.classList.toggle('basso', si);
      volto.basso(si);
      ciclo.subito();
    },
    visibile: ciclo.visibile,
  });
}
