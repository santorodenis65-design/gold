// La console Python: ciò che si scrive e ciò che risponde, con le variabili che restano.

import { el, tasto } from './dom.js';
import { messaggioDi } from './guasti.js';

const RIGHE_MASSIME = 1500;

/** Tiene il conto di che cosa sta facendo Python, dagli eventi del servizio. Senza grafica. */
export function dopoConsole(stato, evento) {
  switch (evento.tipo) {
    case 'scritto': return { ...stato, lavora: true, chiede: null };
    case 'pronto': return { aperta: true, lavora: false, continua: Boolean(evento.continua), chiede: evento.chiede ?? null };
    case 'chiusa': return { aperta: false, lavora: false, continua: false, chiede: null };
    default: return stato;
  }
}

export const CONSOLE_FERMA = Object.freeze({ aperta: false, lavora: false, continua: false, chiede: null });

/** Che cosa scrivere nella riga vuota quando non è una riga qualunque: null se lo è. */
export function aiutoConsole({ chiede, continua }) {
  if (chiede !== null) return 'Rispondi a Python';
  return continua ? 'Invio a vuoto per finire' : null;
}

/** azioni: { spiega(testo), occupata(si) } */
export function creaConsole({ nativo, azioni, versione = '3.14' }) {
  const uscita = el('div.uscita', { role: 'log', 'aria-label': 'Uscita di Python' });
  const scorre = el('div.scorre', {}, uscita);
  const spiega = tasto('Spiegami l’errore', () => azioni.spiega(ultimoErrore));
  let stato = CONSOLE_FERMA;
  let ultimoErrore = '';
  let riparte = false; // l'ha chiusa chi guarda: non c'è niente da spiegare

  const inFondo = () => { scorre.scrollTop = scorre.scrollHeight; };
  const riga = (classe, testo) => {
    const ultima = uscita.lastElementChild;
    // i pezzi della stessa uscita restano nello stesso nodo, così una riga non si spezza
    if (classe && ultima?.className === classe && !classe.includes('mio')) ultima.append(testo);
    else uscita.append(el('div', classe ? { class: classe } : {}, testo));
    while (uscita.children.length > RIGHE_MASSIME) uscita.firstElementChild.remove();
  };
  const nota = (testo) => {
    riga('nota-console', `${testo}\n`);
    inFondo();
  };
  /** Ciò che si risponde a input() sta sulla stessa riga della domanda, come in un terminale. */
  const rispondi = (testo) => {
    const detto = el('span.risposta-mia', {}, `${testo}\n`);
    const ultima = uscita.lastElementChild;
    if (ultima?.className === 'out') ultima.append(detto);
    else uscita.append(el('div.out', {}, detto));
  };

  // mentre Python aspetta una risposta la riga serve per rispondere, quindi per fermarlo c'è un tasto in alto
  const ferma = () => nativo.chiama('console.interrompi').catch((errore) => nota(messaggioDi(errore)));
  const smetti = tasto('Ferma', ferma, { hidden: true });
  const cambia = (evento) => {
    stato = dopoConsole(stato, evento);
    smetti.hidden = stato.chiede === null;
    azioni.occupata(stato.lavora);
  };
  const benvenuto = () => nota(`Python ${versione} in questo iPhone. Scrivi una riga e premi Invio: le variabili restano finché non riparti da capo.`);

  async function riparti() {
    riparte = stato.aperta || stato.lavora;
    try {
      await nativo.chiama('console.chiudi');
    } catch (errore) {
      riparte = false;
      nota(messaggioDi(errore));
      return;
    }
    uscita.replaceChildren();
    ultimoErrore = '';
    benvenuto();
  }

  const chiusa = ({ testo }) => {
    if (testo) nota(testo);
    else if (!riparte) nota('Python si è chiuso. Scrivi una riga per riaprirlo.');
    riparte = false;
  };

  nativo.su('console', (e) => {
    if (e.tipo === 'uscita') {
      riga(e.flusso === 'err' ? 'err' : 'out', e.testo);
      if (e.flusso === 'err') ultimoErrore = (ultimoErrore + e.testo).slice(-6000);
    } else if (e.tipo === 'chiusa') chiusa(e);
    else if (e.tipo === 'pronto') {
      if (e.chiede) riga('out', e.chiede);
      if (ultimoErrore.includes('Error')) uscita.append(spiega);
    }
    cambia(e);
    inFondo();
  });
  benvenuto();

  return Object.freeze({
    nodo: el('div.sopra', {}, el('div.testata', {}, el('span.quieto', {}, 'Console Python'), el('div.destra', {}, smetti, tasto('Riparti da capo', riparti))), scorre),
    scrivi(testo) {
      if (stato.chiede !== null) rispondi(testo);
      else riga(stato.continua ? 'mio segue' : 'mio', `${testo}\n`);
      ultimoErrore = '';
      spiega.remove();
      cambia({ tipo: 'scritto' });
      inFondo();
      nativo.chiama('console.scrivi', { testo }).catch((errore) => {
        nota(messaggioDi(errore));
        cambia({ tipo: 'chiusa' });
      });
    },
    ferma,
    stato: () => stato,
    aiuto: () => aiutoConsole(stato),
    inFondo,
  });
}
