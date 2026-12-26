// La risposta di llama-server mentre arriva: eventi SSE, ragionamento tolto dal testo, chiamate ricomposte, giri a vuoto fermati.

const APRE = '<think>';
const CHIUDE = '</think>';
const LETTURA_LUNGA = 300; // gettoni da leggere: sotto, l'attesa non si nota
const PASSO = 10; // percento
const RIPETUTI_MINIMI = 600; // caratteri uguali di fila prima di dire che gira a vuoto
const GIRI_MINIMI = 5;
const PERIODO_MASSIMO = 400;
const OGNI = 64; // ogni quanti caratteri nuovi si controlla

export const errore = (codice, messaggio, causa) => Object.assign(new Error(messaggio, { cause: causa }), { codice });

const MEMORIA = "Non c'è abbastanza memoria per l'AI dell'iPhone. Chiudi qualche app e riprova.";
const LUNGA = "La conversazione è troppo lunga per l'AI dell'iPhone. Aprine una nuova, oppure scegli Claude o ChatGPT.";
const MOTORE = "L'AI dell'iPhone ha avuto un problema mentre scriveva. Riprova; se succede ancora, spegnila e riaccendila dalle opzioni.";
const INTERROTTA = "La risposta dell'AI dell'iPhone si è interrotta a metà. Riprova.";

/** L'errore di llama-server, con parole nostre: i suoi messaggi sono in inglese. Quelli passati dal custode (con `dettaglio`) sono già tradotti. */
export function erroreDiLlama(grezzo) {
  const { type = '', message = '', dettaglio } = grezzo ?? {};
  const tutto = `${type} ${message} ${dettaglio ?? ''}`;
  if (type === 'exceed_context_size_error') return errore('contesto', LUNGA);
  if (/alloc|out of memory/i.test(tutto)) return errore('memoria', MEMORIA);
  return errore('motore', dettaglio === undefined || !message ? MOTORE : message);
}

/** I campi `data:` di un flusso SSE, uno per evento. Chi smette di leggere chiude il collegamento, e il motore smette di scrivere. */
async function* eventi(corpo) {
  const lettore = corpo.getReader();
  const decodifica = new TextDecoder();
  let resto = '';
  let dati = [];
  try {
    for (let finito = false; !finito;) {
      const { value, done } = await lettore.read();
      finito = done;
      resto += done ? `${decodifica.decode()}\n\n` : decodifica.decode(value, { stream: true });
      const righe = resto.split('\n');
      resto = righe.pop();
      for (const riga of righe.map((r) => r.replace(/\r$/, ''))) {
        if (riga.startsWith('data:')) dati.push(riga.slice(5).trimStart());
        if (riga !== '' || !dati.length) continue; // i commenti ':' tengono solo aperta la linea
        yield dati.join('\n');
        dati = [];
      }
    }
  } finally {
    lettore.cancel().catch(() => {}); // se la linea è già caduta, l'errore vero è già arrivato da read()
  }
}

/** Quanti caratteri in fondo al testo potrebbero essere l'inizio di un segno. */
function inSospeso(testo, segni) {
  for (let n = Math.min(testo.length, CHIUDE.length - 1); n > 0; n -= 1) {
    if (segni.some((s) => s.startsWith(testo.slice(-n)))) return n;
  }
  return 0;
}

/** Separa il testo da ciò che sta tra <think> e </think>. → (pezzo, ultimo?) → [{tipo:'testo'|'pensiero'|'orfano', testo}] */
export function creaSetaccio() {
  let dentro = false;
  let coda = '';
  return (pezzo, ultimo = false) => {
    coda += pezzo;
    const fuori = [];
    const metti = (testo) => { if (testo) fuori.push({ tipo: dentro ? 'pensiero' : 'testo', testo }); };
    const segni = () => (dentro ? [CHIUDE] : [APRE, CHIUDE]);
    for (;;) {
      const [primo] = segni().map((segno) => ({ segno, dove: coda.indexOf(segno) })).filter((x) => x.dove >= 0).sort((a, b) => a.dove - b.dove);
      if (!primo) break;
      metti(coda.slice(0, primo.dove));
      if (!dentro && primo.segno === CHIUDE) fuori.push({ tipo: 'orfano', testo: '' });
      dentro = primo.segno === APRE;
      coda = coda.slice(primo.dove + primo.segno.length);
    }
    const taglio = coda.length - (ultimo ? 0 : inSospeso(coda, segni()));
    metti(coda.slice(0, taglio));
    coda = coda.slice(taglio);
    return fuori;
  };
}

/** Se il testo finisce con lo stesso brano ripetuto molte volte, quanti caratteri sono di troppo; altrimenti 0. */
export function ripetizione(testo) {
  const n = testo.length;
  for (let periodo = 1; n >= RIPETUTI_MINIMI && periodo <= PERIODO_MASSIMO; periodo += 1) {
    let uguali = 0;
    while (uguali < n - periodo && testo[n - 1 - uguali] === testo[n - 1 - uguali - periodo]) uguali += 1;
    if (uguali + periodo >= Math.max(RIPETUTI_MINIMI, GIRI_MINIMI * periodo)) return uguali;
  }
  return 0;
}

/** Controlla un testo che cresce, senza rileggerlo a ogni lettera. */
function creaSpia() {
  let visto = 0;
  return (testo) => {
    if (Math.abs(testo.length - visto) < OGNI) return 0;
    visto = testo.length;
    return ripetizione(testo);
  };
}

const COSA_PREPARA = Object.freeze({ python: 'Scrivo un programma Python', crea_gioco: "Preparo l'idea del gioco" });

function creaChiamate(su) {
  const elenco = [];
  const spia = creaSpia();
  return {
    /** → true se gli argomenti girano a vuoto */
    aggiungi({ index = 0, id, function: f = {} }) {
      const prima = elenco[index] ?? { id: '', nome: '', argomenti: '' };
      if (f.name && !prima.nome) su({ tipo: 'lavoro', testo: COSA_PREPARA[f.name] ?? "Preparo l'azione" });
      elenco[index] = { id: prima.id || (id ?? ''), nome: prima.nome || (f.name ?? ''), argomenti: prima.argomenti + (f.arguments ?? '') };
      return spia(elenco[index].argomenti) > 0;
    },
    tutte: () => elenco.filter(Boolean),
  };
}

/** "Leggo la conversazione: 40%", solo quando c'è molto da leggere. */
function creaAvanzamento(su) {
  let detto = -PASSO;
  return ({ total, cache, processed }) => {
    const daLeggere = total - cache;
    if (!(daLeggere >= LETTURA_LUNGA)) return;
    const percento = Math.min(100, Math.max(0, Math.round(((processed - cache) / daLeggere) * 100)));
    if (percento < detto + PASSO && percento !== 100) return;
    detto = percento;
    su({ tipo: 'lavoro', testo: percento === 100 ? 'Preparo la risposta' : `Leggo la conversazione: ${percento}%` });
  };
}

function contaGettoni({ usage, timings }, prima) {
  if (usage) return { entrata: usage.prompt_tokens ?? 0, uscita: usage.completion_tokens ?? 0 };
  if (timings) return { entrata: (timings.cache_n ?? 0) + (timings.prompt_n ?? 0), uscita: timings.predicted_n ?? 0 };
  return prima;
}

function creaRaccolta(su, { conversazione }) {
  const setaccio = creaSetaccio();
  const chiamate = creaChiamate(su);
  const avanza = conversazione ? creaAvanzamento(su) : () => {}; // chi scrive un gioco racconta già i suoi passi
  const spie = { testo: creaSpia(), pensiero: creaSpia() };
  let testo = '';
  let pensiero = '';
  let fine = null;
  let gettoni = { entrata: 0, uscita: 0 };
  let ripetuta = false;

  function pensa(pezzo) {
    pensiero += pezzo;
    su({ tipo: 'pensiero', testo: pezzo });
    if (spie.pensiero(pensiero)) ripetuta = true;
  }
  function orfano() { // il modello ha chiuso un ragionamento mai aperto: quello già uscito non era la risposta
    if (!testo) return;
    su({ tipo: 'butta' });
    pensa(testo);
    testo = '';
  }
  function scrivi(grezzo) {
    const pezzo = testo ? grezzo : grezzo.trimStart();
    if (!pezzo) return;
    testo += pezzo;
    su({ tipo: 'testo', testo: pezzo });
    const troppi = spie.testo(testo);
    if (!troppi) return;
    ripetuta = true;
    testo = testo.slice(0, testo.length - troppi).toWellFormed().trimEnd();
    su({ tipo: 'butta' });
    su({ tipo: 'testo', testo });
  }
  function passa(pezzo, ultimo = false) {
    for (const x of setaccio(pezzo, ultimo)) {
      if (ripetuta) return;
      if (x.tipo === 'orfano') orfano();
      else if (x.tipo === 'pensiero') pensa(x.testo);
      else scrivi(x.testo);
    }
  }

  return {
    /** → true se bisogna smettere di leggere */
    accetta(pezzo) {
      if (pezzo.error) throw erroreDiLlama(pezzo.error);
      if (pezzo.prompt_progress) avanza(pezzo.prompt_progress);
      gettoni = contaGettoni(pezzo, gettoni);
      const scelta = pezzo.choices?.[0];
      const { content, reasoning_content: ragiona, tool_calls: pezzi } = scelta?.delta ?? {};
      if (ragiona) pensa(ragiona);
      if (content) passa(content);
      for (const c of pezzi ?? []) if (chiamate.aggiungi(c)) ripetuta = true;
      fine = scelta?.finish_reason ?? fine;
      return ripetuta;
    },
    chiudi(guasto) {
      if (!ripetuta) passa('', true);
      return { testo: testo.trimEnd(), pensiero, chiamate: ripetuta ? [] : chiamate.tutte(), fine, gettoni, ripetuta, errore: guasto };
    },
    finita: () => fine !== null,
  };
}

function interpreta(dati) {
  try {
    return JSON.parse(dati);
  } catch (e) {
    throw errore('interrotta', INTERROTTA, e);
  }
}

/**
 * Legge tutta la risposta raccontandola a su(); conversazione: dice anche a che punto è la lettura. Non lancia: un guasto o uno stop finiscono in `errore`, accanto a ciò che era già arrivato.
 * → {testo, pensiero, chiamate:[{id, nome, argomenti (testo)}], fine, gettoni:{entrata, uscita}, ripetuta, errore}
 */
export async function leggiRisposta(corpo, su = () => {}, { conversazione = true } = {}) {
  const raccolta = creaRaccolta(su, { conversazione });
  try {
    for await (const dati of eventi(corpo)) {
      if (dati === '[DONE]') return raccolta.chiudi(raccolta.finita() ? null : errore('interrotta', INTERROTTA));
      if (raccolta.accetta(interpreta(dati))) return raccolta.chiudi(null);
    }
    return raccolta.chiudi(errore('interrotta', INTERROTTA));
  } catch (e) {
    return raccolta.chiudi(e);
  }
}
