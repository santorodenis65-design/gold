// Le uniche strade verso internet: Claude e ChatGPT. La chiave si aggiunge qui, il resto della pagina non la vede.
import { ASSENTE, DATI_NON_VALIDI, Errore, RETE, interrotta } from './comune.js';
import { CHI } from './chiavi.js';

const CASE = { claude: 'https://api.anthropic.com', openai: 'https://api.openai.com' };
const DOMANDA = String.raw`(\?[A-Za-z0-9_=&.,%\[\]-]{0,400})?$`;
const PERCORSI = {
  claude: new RegExp(String.raw`^/v1/(messages|messages/count_tokens|models|models/[A-Za-z0-9._-]{1,80})${DOMANDA}`),
  openai: new RegExp(String.raw`^/v1/(responses|responses/[A-Za-z0-9_-]{1,200}|responses/[A-Za-z0-9_-]{1,200}/cancel|models|models/[A-Za-z0-9._:-]{1,80})${DOMANDA}`),
  locale: /^\/v1\/(chat\/completions|models)$/,
};
const MANDATE = new Set(['content-type', 'accept', 'anthropic-version', 'anthropic-beta', 'openai-beta', 'idempotency-key']);
const RIPORTATE = ['content-type', 'request-id', 'x-request-id', 'retry-after', 'retry-after-ms', 'x-should-retry'];

/** locale(corpo, segnale) → Response: l'AI dentro l'iPhone. */
export function creaRete({ chiavi, locale, evento, prendi = (...a) => fetch(...a) }) {
  const fili = new Map();
  async function apri({ filo, servizio, metodo = 'GET', percorso, intestazioni = {}, corpo }) {
    if (typeof filo !== 'string' || !filo || !Object.hasOwn(PERCORSI, servizio) || !['GET', 'POST'].includes(metodo)) throw new Errore(DATI_NON_VALIDI, 'Richiesta di rete non valida.');
    if (typeof percorso !== 'string' || percorso.includes('..') || !PERCORSI[servizio].test(percorso)) throw new Errore(DATI_NON_VALIDI, 'GOLD non usa questo indirizzo.');
    const stop = new AbortController();
    fili.set(filo, stop);
    try {
      let r;
      if (servizio === 'locale') r = await locale(corpo, stop.signal);
      else {
        const segreta = await chiavi.leggi(servizio);
        if (!segreta) throw new Errore(ASSENTE, `Manca la chiave di ${CHI[servizio]}: inseriscila nelle Opzioni.`);
        const testa = Object.fromEntries(Object.entries(intestazioni).filter(([k]) => MANDATE.has(k.toLowerCase())));
        r = await prendi(CASE[servizio] + percorso, { method: metodo, body: metodo === 'POST' ? corpo : undefined, signal: stop.signal, redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
          headers: { ...testa, ...(servizio === 'claude' ? { 'x-api-key': segreta, 'anthropic-dangerous-direct-browser-access': 'true' } : { authorization: `Bearer ${segreta}` }) } });
      }
      const riportate = Object.fromEntries(RIPORTATE.map((k) => [k, r.headers.get(k)]).filter(([, v]) => v !== null));
      evento('rete', { filo, tipo: 'testa', stato: r.status, intestazioni: riportate });
      if (!r.body) return;
      const lettore = r.body.getReader(), decodifica = new TextDecoder();
      for (;;) {
        const { value, done } = await lettore.read();
        const testo = done ? decodifica.decode() : decodifica.decode(value, { stream: true });
        if (testo) evento('rete', { filo, tipo: 'pezzo', testo });
        if (done) return;
      }
    } catch (e) {
      if (stop.signal.aborted) throw interrotta();
      if (e instanceof Errore) throw e;
      throw new Errore(RETE, navigator.onLine === false ? 'Non c’è internet.' : 'La connessione è caduta.');
    } finally {
      fili.delete(filo);
    }
  }
  return Object.freeze({ apri, ferma: (filo) => fili.get(filo)?.abort() });
}
