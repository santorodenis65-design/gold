// Le app del telefono, con la ricerca scritta nella riga del prompt.

import { el, riempi, tasto } from './dom.js';
import { messaggioDi } from './guasti.js';

const semplice = (t) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Le app che corrispondono, prima quelle che cominciano così. Senza testo, tutte nell'ordine di partenza. */
export function cerca(app, testo) {
  const q = semplice(testo);
  if (!q) return app;
  const punteggio = ({ nome }) => {
    const n = semplice(nome);
    if (n.startsWith(q)) return 0;
    if (n.split(' ').some((parola) => parola.startsWith(q))) return 1;
    return n.replaceAll(' ', '').includes(q.replaceAll(' ', '')) ? 2 : 3;
  };
  return app.map((a) => [punteggio(a), a]).filter(([p]) => p < 3).sort((a, b) => a[0] - b[0]).map(([, a]) => a);
}

const TENUTO = 550; // millisecondi di pressione che aprono la scheda dell'app

/** azioni: { elenco() → Promise<app[]>, apri(app), scheda(app) } */
export function creaVistaProgrammi(azioni) {
  const griglia = el('div.griglia');
  const vuoto = el('p.vuoto', { role: 'status', hidden: true });
  const riprova = tasto('Riprova', () => aggiorna(), { hidden: true });
  const nodo = el('div.scorre', {}, griglia, vuoto, riprova);
  let tutte = null; // finché l'elenco non è arrivato
  let viste = [];
  let cercato = '';

  const icona = (app) => {
    let attesa = null;
    let aperta = false;
    const lascia = () => clearTimeout(attesa);
    return el('button.app', { type: 'button', su: {
      pointerdown: () => { aperta = false; attesa = setTimeout(() => { aperta = true; azioni.scheda(app); }, TENUTO); },
      pointerup: lascia, pointercancel: lascia, pointerleave: lascia,
      click: () => { if (!aperta) azioni.apri(app); },
      contextmenu: (e) => e.preventDefault(),
    } }, el('img', { src: `/icona/${encodeURIComponent(app.pacchetto)}`, alt: '', loading: 'lazy', decoding: 'async', width: 56, height: 56 }), el('span', {}, app.nome));
  };

  const dici = (testo, siPuoRiprovare = false) => {
    vuoto.textContent = testo;
    vuoto.hidden = !testo;
    riprova.hidden = !siPuoRiprovare;
  };

  const disegna = () => {
    viste = cerca(tutte, cercato);
    riempi(griglia, viste.map(icona));
    dici(viste.length ? '' : cercato.trim() ? 'Nessuna app con questo nome.' : 'Nessuna app da aprire.');
  };

  /** Rilegge le app: possono essere cambiate mentre non si guardava. Ciò che si stava cercando resta. */
  async function aggiorna() {
    if (!tutte) dici('Sto leggendo le app…');
    try {
      const app = await azioni.elenco();
      if (JSON.stringify(app) === JSON.stringify(tutte)) return;
      tutte = app;
      disegna();
    } catch (errore) {
      console.error(errore);
      if (!tutte) dici(`Non riesco a leggere le app. ${messaggioDi(errore)}`, true);
    }
  }

  return Object.freeze({
    nodo,
    aggiorna,
    filtra(testo) {
      cercato = testo;
      if (!tutte) return;
      disegna();
      nodo.scrollTop = 0;
    },
    prima: () => viste[0] ?? null,
  });
}
