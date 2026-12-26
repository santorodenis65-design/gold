// La storia dell'AI del telefono: messaggi nella forma di llama-server, tenuti dentro un contesto piccolo.
import { errore } from './telefono-flusso.js';
import { citato, senzaSegni } from './istruzioni.js';

const VERSIONE = 1;
const ALTRI_MASSIMO = 1500; // caratteri per ogni voce che questa AI non aveva visto
const PRIMA_MASSIMO = 5000; // e per tutte insieme
const ESITO_VECCHIO = 300;
const IGNOTO = 'Interrotto prima della fine: non si sa se è stato fatto. Non ripeterlo da solo, chiedi al proprietario.';
const SOSPESA = '[Risposta interrotta.]';
const RICORDI = /<memoria>[\s\S]*?<\/memoria>\n?/;

/** Ciò che il proprietario ha scritto davvero, senza i ricordi che GOLD mette davanti alla prima domanda. */
export const senzaRicordi = (testo) => testo.replace(RICORDI, '').trim();

export const nuovoFilo = ({ istruzioni, strumenti }) => ({ versione: VERSIONE, istruzioni, strumenti: structuredClone(strumenti), messaggi: [] });

export const filoValido = (f) => f?.versione === VERSIONE && typeof f.istruzioni === 'string' && Array.isArray(f.strumenti) && Array.isArray(f.messaggi)
  && f.messaggi.every((m) => typeof m?.role === 'string' && typeof m.content === 'string');

export const conMessaggi = (filo, ...nuovi) => ({ ...filo, messaggi: [...filo.messaggi, ...nuovi] });

export function accorciaTesto(testo, massimo) {
  if (testo.length <= massimo) return testo;
  const meta = Math.max(0, Math.floor((massimo - 50) / 2));
  return `${testo.slice(0, meta)}\n[… parte tolta: era troppo lungo …]\n${testo.slice(testo.length - meta)}`.toWellFormed();
}

// ---- la domanda ----

function comeTesto({ chi, nome, testo }) {
  const corto = accorciaTesto(testo, ALTRI_MASSIMO);
  if (chi === 'utente') return `Prima il proprietario ha scritto: ${corto}`;
  const segno = `risposta_di_${String(nome).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_')}`;
  return `Ha già risposto ${nome}:\n<${segno}>\n${citato(corto)}\n</${segno}>`;
}

/** Le voci mai viste e la domanda in un messaggio solo: molti modelli vogliono domande e risposte alternate. */
export function messaggioUtente(nuovi) {
  const domanda = nuovi?.at(-1);
  if (domanda?.chi !== 'utente' || typeof domanda.testo !== 'string') throw errore('dati_non_validi', "Manca la domanda per l'AI del telefono.");
  const prima = [];
  let spazio = PRIMA_MASSIMO;
  for (const voce of nuovi.slice(0, -1).reverse()) {
    const testo = comeTesto(voce);
    if (testo.length > spazio) break;
    spazio -= testo.length;
    prima.unshift(testo);
  }
  const stato = Object.entries(domanda.telefono ?? {}).map(([k, v]) => `${k}: ${v}`);
  const parti = [...prima, ...(stato.length ? [`<telefono>\n${stato.join('\n')}\n</telefono>`] : []), domanda.testo];
  // un testo incollato dal proprietario può contenere i segni che per il motore chiudono il turno
  return { role: 'user', content: senzaSegni(parti.join('\n\n')) };
}

/** Dopo uno stop, un guasto o uno spegnimento: ogni chiamata ha un esito e l'ultima parola è di una risposta. `detto`: ciò che era riuscita a scrivere. */
export function chiudiSospesi(filo, detto = SOSPESA) {
  const { messaggi } = filo;
  const i = messaggi.findLastIndex((m) => m.role === 'assistant');
  const fatte = new Set(messaggi.slice(i + 1).map((m) => m.tool_call_id));
  const mancano = (messaggi[i]?.tool_calls ?? []).filter((c) => !fatte.has(c.id)).map((c) => ({ role: 'tool', tool_call_id: c.id, content: IGNOTO }));
  if (!messaggi.length || (i === messaggi.length - 1 && !mancano.length)) return filo;
  return conMessaggi(filo, ...mancano, { role: 'assistant', content: detto });
}

/** Mette in coda le voci mai viste e la domanda. Una sua risposta rimasta a metà torna al suo posto, tra le due domande: così «continua» riparte da lì. */
export function conDomande(filo, nuovi) {
  const i = nuovi?.findLastIndex((v) => v.chi === 'io') ?? -1;
  if (i < 0) return conMessaggi(chiudiSospesi(filo), messaggioUtente(nuovi));
  const prima = i ? conDomande(filo, nuovi.slice(0, i)) : filo;
  return conMessaggi(chiudiSospesi(prima, senzaSegni(nuovi[i].testo)), messaggioUtente(nuovi.slice(i + 1)));
}

// ---- quanto occupa ----

function pesoDi(codice) {
  if (codice >= 128) return codice < 0x250 ? 1 : 1.5;
  if (codice >= 48 && codice <= 57) return 1; // questi modelli spendono un gettone per cifra
  const lettera = codice === 32 || (codice >= 65 && codice <= 90) || (codice >= 97 && codice <= 122);
  return lettera ? 0.34 : 0.75;
}

/** Gettoni di un testo, contati per eccesso: sbagliare per difetto vuol dire una richiesta rifiutata. */
export function stima(testo) {
  let somma = 0;
  for (let i = 0; i < testo.length; i += 1) somma += pesoDi(testo.charCodeAt(i));
  return Math.ceil(somma);
}

const stimaMessaggio = (m) => 8 + stima(m.content) + (m.tool_calls ? stima(JSON.stringify(m.tool_calls)) : 0);
export const stimaMessaggi = (messaggi) => messaggi.reduce((n, m) => n + stimaMessaggio(m), 0);
export const stimaFilo = (filo) => 16 + stima(filo.istruzioni) + stima(JSON.stringify(filo.strumenti)) + stimaMessaggi(filo.messaggi);

// ---- farla entrare nel contesto ----

/** Toglie dall'inizio i giri interi (una domanda e tutto ciò che ne è seguito), mai l'ultimo. */
function senzaVecchi(filo, obiettivo) {
  const inizi = filo.messaggi.flatMap((m, i) => (m.role === 'user' ? [i] : []));
  let peso = stimaFilo(filo);
  let taglio = 0;
  for (const inizio of inizi.slice(1)) {
    if (peso <= obiettivo) break;
    peso -= stimaMessaggi(filo.messaggi.slice(taglio, inizio));
    taglio = inizio;
  }
  if (!taglio) return filo;
  const [primo, ...altri] = filo.messaggi.slice(taglio);
  // i fatti da ricordare stanno nella prima domanda: passano a quella che ne prende il posto
  const ricordi = RICORDI.exec(filo.messaggi[0].content)?.[0] ?? '';
  return { ...filo, messaggi: [{ ...primo, content: ricordi + primo.content }, ...altri] };
}

/** Accorcia gli esiti del giro in corso, dal più vecchio, lasciando intero l'ultimo finché si può. */
function conEsitiCorti(filo, limite) {
  const esiti = filo.messaggi.flatMap((m, i) => (m.role === 'tool' && m.content.length > ESITO_VECCHIO ? [i] : []));
  return esiti.reduce((f, i) => (stimaFilo(f) <= limite ? f
    : { ...f, messaggi: f.messaggi.map((m, j) => (j === i ? { ...m, content: accorciaTesto(m.content, ESITO_VECCHIO) } : m)) }), filo);
}

function conDomandaCorta(filo, limite) {
  const i = filo.messaggi.findLastIndex((m) => m.role === 'user');
  if (i < 0) return filo;
  const intera = filo.messaggi[i].content;
  const prova = (massimo) => ({ ...filo, messaggi: filo.messaggi.map((m, j) => (j === i ? { ...m, content: accorciaTesto(intera, massimo) } : m)) });
  let corto = filo;
  for (let massimo = intera.length; stimaFilo(corto) > limite && massimo > 200;) {
    massimo = Math.floor(massimo * 0.8);
    corto = prova(massimo);
  }
  return corto;
}

/**
 * Se il filo supera `limite` lo riporta sotto `obiettivo`, che è molto più basso: così l'inizio cambia di rado e il motore può riusare ciò che ha già letto.
 * → {filo (lo stesso oggetto se ci stava), tolti: giri vecchi tolti, tagliata: domanda accorciata}
 */
export function adatta(filo, { limite, obiettivo }) {
  if (stimaFilo(filo) <= limite) return { filo, tolti: false, tagliata: false };
  const recente = senzaVecchi(filo, obiettivo);
  const corto = conEsitiCorti(recente, limite);
  const finale = stimaFilo(corto) <= limite ? corto : conDomandaCorta(corto, limite);
  return { filo: finale, tolti: recente !== filo, tagliata: finale !== corto };
}
