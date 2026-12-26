// Python dentro l'iPhone, in un angolo chiuso come quello dei giochi: niente internet, niente chat, niente chiavi.
import { DATI_NON_VALIDI, Errore, INTERNO, interrotta } from './comune.js';

const FILE = ['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json', 'dentro.py', 'racconto_dentro.py'];
const TEMPO = 60_000, ACCENSIONE = 45_000, MASSIMO = 40_000, SCRITTO = 200_000;
const taglia = (t) => (t.length <= MASSIMO ? t : `${t.slice(0, MASSIMO / 2)}\n[… parte centrale tolta …]\n${t.slice(-MASSIMO / 2)}`);

export function creaPython({ evento, leggiTesto, casa = new URL('../../lib/python/', import.meta.url) }) {
  let pezzi = null, console_ = null;
  const prendi = () => (pezzi ??= Promise.all([leggiTesto('gioco/python.html'), ...FILE.map(async (nome) => {
    const r = await fetch(new URL(nome, casa));
    if (!r.ok) throw new Error(nome);
    return [nome, await r.arrayBuffer()];
  })]).catch((e) => {
    pezzi = null;
    console.warn('Python non caricato', e);
    throw new Errore(INTERNO, 'La prima volta Python va scaricato (14 MB): serve internet. Poi funziona anche senza.');
  }));

  /** Una cornice chiusa con dentro il suo Python. dice(messaggio) riceve ciò che racconta. */
  async function accendi(dice) {
    const [pagina, ...file] = await prendi();
    const nodo = document.createElement('iframe');
    nodo.setAttribute('sandbox', 'allow-scripts');
    nodo.setAttribute('aria-hidden', 'true');
    nodo.tabIndex = -1;
    nodo.className = 'nascosta';
    let aperta = false;
    const attesa = [{ tipo: 'file', file }]; // finché la cornice non ascolta, i messaggi aspettano qui
    const manda = (m) => { if (aperta) nodo.contentWindow?.postMessage(m, '*'); else attesa.push(m); };
    const lenta = setTimeout(() => dice({ tipo: 'guasto' }), ACCENSIONE);
    const ascolta = (e) => {
      if (e.source !== nodo.contentWindow) return;
      if (e.data?.tipo === 'aperta') {
        aperta = true;
        attesa.splice(0).forEach(manda);
        return;
      }
      if (e.data?.tipo === 'pronto') clearTimeout(lenta);
      if (e.data?.tipo === 'guasto') console.warn('Python non è partito', e.data.testo ?? '');
      dice(e.data ?? {});
    };
    addEventListener('message', ascolta);
    nodo.srcdoc = pagina;
    document.body.append(nodo);
    return { manda, spegni() { clearTimeout(lenta); removeEventListener('message', ascolta); nodo.remove(); } };
  }

  function chiudi(testo = '') {
    const era = console_;
    console_ = null;
    if (!era) return;
    era.finita = true;
    era.stanza?.spegni();
    evento('console', { tipo: 'chiusa', testo });
  }

  return Object.freeze({
    /** Un programma dall'inizio alla fine, in un Python nuovo. */
    async esegui(codice, { segnale, uscita }) {
      let testo = '', stanza, sveglia, ferma;
      try {
        return await new Promise((bene, male) => {
          ferma = () => male(interrotta());
          if (segnale.aborted) { ferma(); return; }
          segnale.addEventListener('abort', ferma, { once: true });
          const finito = (codiceUscita, scaduto) => bene({ uscita: taglia(testo), codice_uscita: codiceUscita, scaduto });
          accendi((m) => {
            if (m.tipo === 'uscita') {
              if (testo.length < 8 * MASSIMO) testo += m.testo;
              uscita(m.testo);
            } else if (m.tipo === 'pronto') sveglia = setTimeout(() => finito(null, true), TEMPO);
            else if (m.tipo === 'fine') finito(m.codice, false);
            else if (m.tipo === 'guasto') male(new Errore(INTERNO, 'Python non è partito su questo iPhone.'));
          }).then((s) => {
            stanza = s;
            if (segnale.aborted) s.spegni(); else s.manda({ tipo: 'programma', codice });
          }).catch(male);
        });
      } finally {
        clearTimeout(sveglia);
        segnale.removeEventListener('abort', ferma);
        stanza?.spegni();
      }
    },
    async scrivi(testo) {
      if (typeof testo !== 'string' || testo.length > SCRITTO) throw new Errore(DATI_NON_VALIDI, 'Hai scritto troppo testo tutto insieme.');
      if (!console_) {
        const mia = { stanza: null, finita: false, attesa: [] };
        console_ = mia;
        evento('console', { tipo: 'uscita', flusso: 'out', testo: 'Accendo Python…\n' });
        try {
          mia.stanza = await accendi((m) => {
            if (mia.finita) return;
            if (m.tipo === 'uscita') evento('console', { tipo: 'uscita', flusso: m.flusso, testo: m.testo });
            else if (m.tipo === 'aspetta') evento('console', { tipo: 'pronto', continua: m.continua, chiede: null });
            else if (m.tipo === 'fine') chiudi();
            else if (m.tipo === 'guasto') chiudi('Python non è partito su questo iPhone.');
          });
        } catch (e) {
          if (console_ === mia) console_ = null;
          throw e;
        }
        if (mia.finita) { mia.stanza.spegni(); return; }
        mia.stanza.manda({ tipo: 'console', testo });
        mia.attesa.splice(0).forEach((riga) => mia.stanza.manda({ tipo: 'console', testo: riga }));
        return;
      }
      if (console_.stanza) console_.stanza.manda({ tipo: 'console', testo }); else console_.attesa.push(testo); // Python si sta ancora accendendo
    },
    /** Un programma che gira non si può fermare a metà senza spegnere Python: si riparte, e lo si dice. */
    interrompi() { chiudi('Python fermato: le variabili sono andate perse. Scrivi una riga per ricominciare.'); },
    chiudi: () => chiudi(),
  });
}
