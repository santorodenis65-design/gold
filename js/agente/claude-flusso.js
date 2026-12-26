// Una richiesta a Claude dall'inizio alla fine: eventi per lo schermo, linea caduta, impostazioni rifiutate, stop.
import { conta, CONTO_VUOTO } from './claude-prezzi.js';
import { copia, testoDi } from './claude-storia.js';
import { adatta, eCaduta, eFermata, perRegistro } from './claude-errori.js';
import { costruisci } from './claude-richiesta.js';

const CADUTE_MASSIME = 2;
const SERVER = Object.freeze({ web_search: 'Cerco sul web', web_fetch: 'Leggo una pagina web' });
const SCRIVE = Object.freeze({
  python: 'Scrivo un programma', termux: 'Preparo un comando', root: 'Preparo un comando', crea_gioco: 'Preparo il gioco', modifica_gioco: 'Preparo la modifica al gioco',
});

/** Un risultato arrivato davvero dal web, non un errore di ricerca. Il codice eseguito dal servizio serve solo a filtrare pagine: conta anche quello. */
function daWeb(b) {
  if (!b.type.endsWith('_tool_result')) return false;
  if (b.type === 'web_search_tool_result') return Array.isArray(b.content);
  return b.type !== 'web_fetch_tool_result' || b.content?.type === 'web_fetch_result';
}

function lavoroDi(b) {
  if (b.type === 'thinking') return 'Ci penso';
  if (b.type === 'server_tool_use') return SERVER[b.name] ?? 'Esamino quello che ho trovato';
  if (b.type === 'tool_use') return SCRIVE[b.name] ?? 'Preparo un’azione';
  return b.type === 'fallback' ? 'Continuo con un altro modello' : null;
}

/** Traduce gli eventi dell'SDK in eventi per lo schermo e sa rimettere a posto ciò che era valido quando un tentativo si butta. */
export function creaScrittore(manda) {
  let validi = []; // testo e pensieri già confermati dopo l'ultimo strumento, avviso o fonte
  let inVolo = [];
  let ultimo = null; // tipo dell'ultimo evento di testo
  let staccato = false;
  let bloccoPrima = null;

  function scrivi(tipo, testo) {
    if (!testo) return;
    const evento = { tipo, testo: staccato && ultimo === tipo ? `\n\n${testo}` : testo };
    ultimo = tipo;
    staccato = false;
    inVolo.push(evento);
    manda(evento);
  }
  function suBlocco(b) {
    if (b.type !== 'text' || bloccoPrima !== 'text') staccato = true;
    bloccoPrima = b.type;
    const testo = lavoroDi(b);
    if (testo) manda({ tipo: 'lavoro', testo });
    if (daWeb(b)) manda({ tipo: 'lavoro', testo: 'Leggo quello che ho trovato', web: true });
  }
  return {
    comincia() { inVolo = []; bloccoPrima = null; staccato = true; },
    evento(e) {
      if (e.type === 'content_block_start') suBlocco(e.content_block);
      if (e.type !== 'content_block_delta') return;
      if (e.delta.type === 'text_delta') scrivi('testo', e.delta.text);
      if (e.delta.type === 'thinking_delta') scrivi('pensiero', e.delta.thinking);
    },
    conferma() { validi = [...validi, ...inVolo]; inVolo = []; },
    butta() {
      if (!inVolo.length) return;
      inVolo = [];
      manda({ tipo: 'butta' });
      validi.forEach(manda);
      ultimo = validi.at(-1)?.tipo ?? null;
    },
    /** Un evento che chiude il testo scritto fin qui. */
    chiudiCon(evento) { validi = []; ultimo = null; manda(evento); },
  };
}

/** Il conto del turno: ogni risposta, anche a metà, aggiorna la spesa mostrata. */
export function creaConto(manda) {
  let conto = CONTO_VUOTO;
  return {
    ora: () => conto,
    aggiungi(messaggio) {
      if (!messaggio?.usage) return;
      conto = conta(conto, messaggio);
      manda({ tipo: 'uso', usd: conto.usd, gettoni: conto.gettoni });
    },
  };
}

/**
 * → invia(filo, scrittore, opzioni) → { filo, messaggio } | { filo, fermata: testo già letto } | { filo, errore }.
 * Il filo reso può avere un'impostazione in meno. Non lancia.
 */
export function creaInvio({ cliente, Errori, segnale, aspetta, avvisa, conto }) {
  async function tenta(filo, scrittore, opzioni) {
    let flusso;
    try {
      flusso = cliente.beta.messages.stream(costruisci(filo, opzioni), segnale ? { signal: segnale } : {});
      flusso.on('streamEvent', scrittore.evento);
      const messaggio = await flusso.finalMessage();
      conto.aggiungi(messaggio);
      return { messaggio };
    } catch (errore) {
      const parziale = flusso?.currentMessage ? copia(flusso.currentMessage) : null;
      conto.aggiungi(parziale); // quello che si sa: l'uscita vera non arriva mai
      return { errore, parziale };
    }
  }

  return async function invia(iniziale, scrittore, opzioni) {
    let filo = iniziale;
    for (let cadute = 0; ;) {
      if (segnale?.aborted) return { filo, fermata: '' };
      scrittore.comincia();
      const { messaggio, errore, parziale } = await tenta(filo, scrittore, opzioni);
      if (messaggio) return { filo, messaggio };
      if (segnale?.aborted || eFermata(errore, Errori)) return { filo, fermata: testoDi(parziale?.content ?? []) };
      scrittore.butta();
      avvisa(perRegistro(errore));
      const adattato = adatta(filo, errore);
      cadute += 1;
      if (adattato) filo = adattato;
      else if (parziale && eCaduta(errore, Errori) && cadute <= CADUTE_MASSIME) await aspetta(1000 * 2 ** cadute, segnale);
      else return { filo, errore };
    }
  };
}
