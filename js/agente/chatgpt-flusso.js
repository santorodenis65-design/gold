// Una richiesta a OpenAI: legge gli eventi mentre arrivano, e riprova da sola quando ha senso.
import { attesaPrimaDiRiprovare, eColpaDellaDomanda, eIlRiassunto, erroreChatgpt, spiega } from './chatgpt-errori.js';

const FINALI = new Set(['response.completed', 'response.incomplete', 'response.failed']);
const TENTATIVI = 2;

const indirizzoBuono = (url) => URL.canParse(url) && /^https?:$/.test(new URL(url).protocol);

/** Trasforma gli eventi dell'SDK in quelli di GOLD e ricorda che cosa è già arrivato. */
export function creaLettore(su) {
  let testo = '';
  let mostrato = false;
  let web = false;
  let ultimo = {};
  let fonti = []; // si mostrano alla fine: in mezzo impedirebbero di togliere un testo bloccato o rifatto

  // due messaggi, o due pezzi di ragionamento, non devono finire attaccati
  const scrivi = (tipo, chiave, delta) => {
    if (!delta) return;
    const stacco = ultimo.tipo === tipo && ultimo.chiave !== chiave ? '\n\n' : '';
    ultimo = { tipo, chiave };
    mostrato = true;
    if (tipo === 'testo') testo += stacco + delta;
    su({ tipo, testo: stacco + delta });
  };
  const cerca = () => {
    if (!web) su({ tipo: 'lavoro', testo: 'Cerco sul web', web: true });
    web = true;
  };
  const suVoce = (voce) => {
    if (voce.type === 'web_search_call') cerca();
    else if (voce.type === 'function_call') su({ tipo: 'lavoro', testo: `Preparo: ${voce.name.replaceAll('_', ' ')}` });
    else if (voce.type === 'compaction') su({ tipo: 'lavoro', testo: 'Riassumo la conversazione' });
  };
  const cita = (nota) => {
    if (nota?.type !== 'url_citation' || !indirizzoBuono(nota.url)) return;
    web = true;
    fonti = [...fonti, { tipo: 'fonte', titolo: nota.title ?? '', url: nota.url, citato: '' }];
  };

  return {
    leggi(ev) {
      switch (ev.type) {
        case 'response.output_text.delta':
        case 'response.refusal.delta': return scrivi('testo', `${ev.item_id}.${ev.content_index}`, ev.delta);
        case 'response.reasoning_summary_text.delta': return scrivi('pensiero', `${ev.item_id}.${ev.summary_index}`, ev.delta);
        case 'response.output_text.annotation.added': return cita(ev.annotation);
        case 'response.web_search_call.in_progress':
        case 'response.web_search_call.searching': return cerca();
        case 'response.output_item.added': return suVoce(ev.item);
        default: return undefined; // "keepalive" e i tipi che verranno
      }
    },
    /** Le voci finali fanno fede: se una ricerca è sfuggita agli eventi, qui si vede. */
    concludi: (output) => { if (output.some((v) => v.type === 'web_search_call')) cerca(); },
    stato: () => ({ testo, web, mostrato, fonti }),
  };
}

/** Una sola richiesta. Non lancia mai: {risposta, errore, testo, web, mostrato, fonti}. */
async function ascolta(cliente, richiesta, segnale, su) {
  const lettore = creaLettore(su);
  const esito = (risposta, errore = null) => ({ risposta, errore, ...lettore.stato() });
  try {
    for await (const ev of await cliente.responses.create(richiesta, { signal: segnale })) {
      lettore.leggi(ev);
      if (ev.type === 'error') throw erroreChatgpt(ev.code ?? 'stream_interrupted', ev.message);
      if (FINALI.has(ev.type)) {
        const { response } = ev;
        lettore.concludi(response.output ?? []);
        return esito(response, ev.type === 'response.failed' ? erroreChatgpt(response.error?.code ?? 'stream_interrupted', response.error?.message) : null);
      }
    }
    // il flusso può finire in silenzio, anche dopo uno stop dato dall'avviso di Android: non si riparte da soli
    return esito(null, erroreChatgpt('stream_interrupted'));
  } catch (errore) {
    return esito(null, errore);
  }
}

const secondi = (ms) => {
  const n = Math.max(1, Math.round(ms / 1000));
  return n === 1 ? '1 secondo' : `${n} secondi`;
};

/** aspetta() è di chi ci chiama e può ignorare il segnale: lo stop deve valere subito lo stesso. */
async function attendi(aspetta, ms, segnale) {
  let togli = () => {};
  const stop = new Promise((bene) => {
    if (segnale?.aborted) bene();
    segnale?.addEventListener('abort', bene, { once: true });
    togli = () => segnale?.removeEventListener('abort', bene);
  });
  try {
    await Promise.race([aspetta(ms, segnale), stop]);
  } finally {
    togli();
  }
}

/**
 * Manda la richiesta e, solo se il guasto è passeggero e non è ancora arrivato testo, riprova al massimo due volte.
 * prepara({riassunto}) → richiesta. → {risposta, spiegazione (null se è andata), colpa (true se la domanda non andrà mai bene), testo, web, prove:[risposte non riuscite che sono state pagate]}
 */
export async function chiedi({ cliente, Errori, prepara, segnale, su, aspetta, adesso, caso, riassunto, avvisa }) {
  let web = false;
  let prove = [];
  for (let tentativo = 0; ; tentativo += 1) {
    const r = await ascolta(cliente, prepara({ riassunto: riassunto.vuole() }), segnale, su);
    web ||= r.web;
    const fine = (spiegazione) => {
      if (r.risposta?.incomplete_details?.reason !== 'content_filter') r.fonti.forEach(su);
      return { risposta: r.risposta, spiegazione, colpa: spiegazione !== null && eColpaDellaDomanda(r.errore), testo: r.testo, web, prove };
    };
    if (!r.errore) return fine(null);
    if (segnale?.aborted) return fine(spiega({ name: 'AbortError' }));
    const senza = riassunto.vuole() && eIlRiassunto(r.errore);
    const spiegazione = spiega(r.errore, Errori);
    avvisa(`ChatGPT: ${r.errore.status ?? ''} ${r.errore.code ?? r.errore.name} ${r.errore.requestID ?? ''}`.trim());
    const attesa = spiegazione.riprova && !r.testo && tentativo < TENTATIVI ? attesaPrimaDiRiprovare(r.errore.headers, tentativo, adesso(), caso) : null;
    if (!senza && attesa === null) return fine(spiegazione);
    if (r.risposta) prove = [...prove, r.risposta];
    if (r.mostrato) su({ tipo: 'butta' });
    if (senza) {
      riassunto.rinuncia();
      tentativo -= 1; // non è un guasto: si rifà subito, una volta sola
      continue;
    }
    su({ tipo: 'lavoro', testo: `${spiegazione.breve} Riprovo tra ${secondi(attesa)}.` });
    await attendi(aspetta, attesa, segnale);
    if (segnale?.aborted) return fine(spiega({ name: 'AbortError' }));
  }
}
