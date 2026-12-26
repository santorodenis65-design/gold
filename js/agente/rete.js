// Un fetch per gli SDK che passa dal telefono: la pagina non vede mai le chiavi e non apre connessioni sue.

const VIETATE = ['authorization', 'x-api-key', 'cookie', 'origin'];
const SENZA_CORPO = new Set([204, 205, 304]);
const SENZA_CHIAVE = JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'no key saved' } });
const INTERROTTA = 'Il collegamento si è interrotto.';

const fermato = (altro = {}) => Object.assign(new DOMException('Aborted', 'AbortError'), altro);

/** Per gli SDK un TypeError è una linea caduta, un AbortError è uno stop voluto (anche dall'avviso di Android). */
function traduci(e) {
  const codice = e?.codice ?? 'interno';
  const italiano = e?.message || INTERROTTA;
  if (codice === 'annullato') return fermato({ codice, italiano });
  return Object.assign(new TypeError(`native network: ${codice}`), { codice, italiano });
}

function preparaRichiesta(input, init, servizio, filo) {
  const corpo = init.body ?? null;
  if (corpo !== null && typeof corpo !== 'string') throw new TypeError('only text bodies are supported');
  const indirizzo = new URL(String(input?.url ?? input), 'https://gold.invalid');
  const intestazioni = new Headers(init.headers ?? input?.headers);
  for (const nome of VIETATE) intestazioni.delete(nome);
  return {
    filo, servizio, metodo: (init.method ?? input?.method ?? 'GET').toUpperCase(), percorso: indirizzo.pathname + indirizzo.search,
    intestazioni: Object.fromEntries(intestazioni), corpo: corpo ?? '',
  };
}

/** Da testo a byte, senza rompere un carattere capitato a cavallo di due pezzi. */
function creaCodifica() {
  const codifica = new TextEncoder();
  let resto = '';
  return (testo) => {
    const tutto = resto + testo;
    const aMeta = /[\ud800-\udbff]$/.test(tutto);
    resto = aMeta ? tutto.slice(-1) : '';
    return codifica.encode(aMeta ? tutto.slice(0, -1) : tutto);
  };
}

export function creaFetch(nativo, servizio, { nuovoId = () => crypto.randomUUID(), avvisa = console.warn } = {}) {
  const ferma = (filo) => Promise.resolve(nativo.chiama('ferma', { filo }))
    .catch((e) => avvisa(`Non riesco a fermare la richiesta ${filo}: ${e.message}`));

  function apri(richiesta, segnale) {
    const { filo } = richiesta;
    return new Promise((risolvi, rifiuta) => {
      const byte = creaCodifica();
      let regolo; let conTesta = false; let finita = false;

      const concludi = () => { finita = true; togliAscolto(); segnale?.removeEventListener('abort', suStop); };
      const fallisci = (errore) => {
        if (finita) return;
        concludi();
        if (conTesta) regolo.error(errore); else rifiuta(errore);
      };
      const suStop = () => { if (!finita) { fallisci(fermato()); ferma(filo); } };
      const flusso = new ReadableStream({
        start(c) { regolo = c; },
        cancel() { if (!finita) { concludi(); return ferma(filo); } return undefined; },
      });

      const suTesta = ({ stato, intestazioni }) => {
        try {
          risolvi(new Response(SENZA_CORPO.has(stato) ? null : flusso, { status: stato, headers: intestazioni ?? {} }));
          conTesta = true;
        } catch (e) { // stato o intestazioni impossibili
          fallisci(traduci({ codice: 'rete', message: `La risposta non si capisce (${e.message}).` }));
          ferma(filo);
        }
      };
      const togliAscolto = nativo.su('rete', (m) => {
        if (finita || m.filo !== filo) return;
        if (m.tipo === 'testa') suTesta(m);
        else if (m.tipo === 'pezzo') { const b = byte(m.testo); if (b.length) regolo.enqueue(b); }
      });

      const suFine = () => {
        if (finita) return;
        if (!conTesta) { fallisci(traduci({ codice: 'rete', message: INTERROTTA })); return; }
        concludi();
        regolo.close();
      };
      const suErrore = (e) => {
        const senzaChiave = !finita && !conTesta && e?.codice === 'non_disponibile' && servizio !== 'locale';
        if (!senzaChiave) { fallisci(traduci(e)); return; }
        concludi();
        risolvi(new Response(SENZA_CHIAVE, { status: 401, headers: { 'content-type': 'application/json' } }));
      };
      segnale?.addEventListener('abort', suStop, { once: true });
      Promise.resolve(nativo.chiama('rete.apri', richiesta)).then(suFine, suErrore);
    });
  }

  return async (input, init = {}) => {
    const segnale = init.signal ?? input?.signal;
    if (segnale?.aborted) throw fermato();
    return apri(preparaRichiesta(input, init, servizio, nuovoId()), segnale);
  };
}
