// Quanto costa una risposta di Claude e quanta storia contiene. Funzioni pure.

// dollari per milione di gettoni: ingresso, scrittura in memoria breve, in memoria lunga (1 ora), rilettura, uscita — controllati il 25/12/2026
const PREZZI = Object.freeze({
  'claude-opus-5-6': [4, 5, 8, 0.2, 20], 'claude-opus-5-5': [4, 5, 8, 0.2, 20], 'claude-opus-5': [5, 6.25, 10, 0.5, 25], 'claude-opus-4-8': [5, 6.25, 10, 0.5, 25],
  'claude-sonnet-5-6': [2, 2.5, 4, 0.1, 10], 'claude-sonnet-5-5': [2, 2.5, 4, 0.1, 10], 'claude-sonnet-5': [2, 2.5, 4, 0.2, 10],
  'claude-fable-5-2': [8, 10, 16, 0.2, 40], 'claude-fable-5-1': [10, 12.5, 20, 0.25, 50],
  'claude-haiku-5-5': [0.1, 0.125, 0.2, 0.01, 0.5],
});
const HAIKU_LUNGO = 100_000; // oltre questa misura Haiku costa cinque volte
const PIU_CARO = PREZZI['claude-fable-5-1'];
const RICERCA = 0.01;

const n = (v) => (Number.isFinite(v) ? v : 0);
const ingresso = (u) => n(u.input_tokens) + n(u.cache_creation_input_tokens) + n(u.cache_read_input_tokens);
/** Con iterations ci sono anche i tentativi rifiutati e i riassunti, che il totale in cima non conta. */
const righe = (usage) => (usage.iterations?.length ? usage.iterations : [usage]);

function costoRiga(u, [entra, breve, lunga, riletta, esce], volte) {
  const scritti = n(u.cache_creation_input_tokens);
  const unOra = Math.min(scritti, n(u.cache_creation?.ephemeral_1h_input_tokens));
  return (volte * (n(u.input_tokens) * entra + (scritti - unOra) * breve + unOra * lunga + n(u.cache_read_input_tokens) * riletta + n(u.output_tokens) * esce)) / 1e6;
}

/** {usd, stima}: usd è null se il prezzo di un modello non si conosce; stima allora usa il più caro, per i tetti di spesa. */
export function costo(messaggio) {
  const usage = messaggio.usage ?? {};
  const ricerche = n(usage.server_tool_use?.web_search_requests) * RICERCA;
  return righe(usage).reduce((prima, riga) => {
    const modello = riga.model ?? messaggio.model;
    const prezzi = PREZZI[modello];
    const spesa = costoRiga(riga, prezzi ?? PIU_CARO, modello === 'claude-haiku-5-5' && ingresso(riga) > HAIKU_LUNGO ? 5 : 1);
    return { usd: prezzi && prima.usd !== null ? prima.usd + spesa : null, stima: prima.stima + spesa };
  }, { usd: ricerche, stima: ricerche });
}

/** Quanta conversazione c'è adesso, risposta compresa. */
export function contesto(messaggio) {
  const ultima = righe(messaggio.usage ?? {}).at(-1);
  return ingresso(ultima) + n(ultima.output_tokens);
}

export const CONTO_VUOTO = Object.freeze({ usd: 0, stima: 0, gettoni: Object.freeze({ ingresso: 0, riletti: 0, uscita: 0, totale: 0 }) });

/** Ciò che si rende a chi ha chiesto: la stima solo se il prezzo vero non si conosce. */
export const daRendere = ({ usd, stima, gettoni }) => (usd === null ? { usd, stima, gettoni } : { usd, gettoni });

/** Il conto dopo un'altra risposta. gettoni.totale è la somma da mostrare; riletti sono compresi in ingresso. */
export function conta(conto, messaggio) {
  const { usd, stima } = costo(messaggio);
  const somma = (f) => righe(messaggio.usage ?? {}).reduce((s, u) => s + f(u), 0);
  const entrati = conto.gettoni.ingresso + somma(ingresso);
  const usciti = conto.gettoni.uscita + somma((u) => n(u.output_tokens));
  return {
    usd: usd === null || conto.usd === null ? null : conto.usd + usd, stima: conto.stima + stima,
    gettoni: { ingresso: entrati, riletti: conto.gettoni.riletti + somma((u) => n(u.cache_read_input_tokens)), uscita: usciti, totale: entrati + usciti },
  };
}

/** Il prezzo a parole, confrontato con il modello consigliato. */
export function prezzoAParole(modello, riferimento) {
  if (!PREZZI[modello]) return 'prezzo non ancora noto';
  const volte = PREZZI[modello][4] / PREZZI[riferimento][4];
  if (volte < 0.1) return 'costa pochissimo';
  if (volte <= 0.6) return 'costa la metà';
  return volte < 1.6 ? 'prezzo normale' : 'costa almeno il doppio';
}
