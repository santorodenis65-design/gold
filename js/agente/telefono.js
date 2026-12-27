// L'AI dell'iPhone: llama-server, senza internet e senza costi. Modello piccolo: poche parole, pochi strumenti, molti controlli.
import { STRUMENTI, accorciaEsito } from './strumenti.js';
import { controlla } from './validatore.js';
import { citato } from './istruzioni.js';
import { errore, erroreDiLlama, leggiRisposta } from './telefono-flusso.js';
import { elencoModelli } from './telefono-modelli.js';
import { conStop, creaMotore, eStop } from './telefono-motore.js';
import { fingeDiSaperlo, parlaSenzaFare } from './telefono-parole.js';
import { adatta, chiudiSospesi, conDomande, conMessaggi, filoValido, nuovoFilo, senzaRicordi, stimaMessaggi } from './telefono-storia.js';

const INDIRIZZO = '/v1/chat/completions';
const CONTESTO = 4096;
const RISPOSTA_MASSIMA = 800;
const STRUMENTI_MASSIMI = 13;
const GIRI_MASSIMI = 6;
const ESITO_MASSIMO = 1500;
const PRONTA_TENTATIVI = 5;
const PRONTA_ATTESA = 2000;
const STRETTE_MASSIME = 2;
const PIENO = 0.75; // quanta parte del contesto può occupare la domanda, e dove si torna quando si taglia
const SGOMBRO = 0.5;

export const CAMPIONAMENTO = Object.freeze({
  gemma: { temperature: 0.3, top_p: 0.95, top_k: 64 }, // a 1.0, il valore consigliato, sul telefono sbagliava uno strumento su tre
  altri: { temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0 }, // Qwen senza ragionamento
});
const FANTASIA = 0.8; // temperatura per inventare i giochi: due richieste uguali non devono dare lo stesso gioco

const SENZA_RAGIONARE = Object.freeze({ chat_template_kwargs: { enable_thinking: false } });
const conStrumenti = (tools, obbliga = false) => (tools.length ? { tools, tool_choice: obbliga ? 'required' : 'auto', parallel_tool_calls: false } : {});

const FRASI = Object.freeze({
  fermata: 'Risposta fermata.',
  rifiuti: 'Hai detto di no tre volte, quindi mi sono fermata. Dimmi come preferisci continuare.',
  tagliata: 'La risposta era troppo lunga e si è fermata qui. Se vuoi il resto, scrivi: continua.',
  ripetuta: "L'AI dell'iPhone si ripeteva senza fine, quindi l'ho fermata. Prova a chiederlo con altre parole.",
  passi: 'Ho già fatto molti passaggi e mi sono fermata. Scrivi "continua" se vuoi che vada avanti.',
  vuota: "L'AI dell'iPhone non ha scritto niente. Riprova, magari con altre parole.",
  nonFatta: 'Non sono riuscita a farlo. Prova a dirlo con altre parole.',
  nonSa: 'Questo non lo so fare, quindi non ho toccato niente.',
  sbagliata: "L'AI dell'iPhone non è riuscita a usare lo strumento giusto. Prova a dirlo con altre parole, oppure scegli Claude o ChatGPT.",
  preparando: "L'AI dell'iPhone si sta ancora preparando.",
  spenta: "L'AI dell'iPhone è stata spenta dalle opzioni, quindi la risposta si è fermata.",
  lunga: "La richiesta è troppo lunga per l'AI dell'iPhone. Accorciala, oppure scegli Claude o ChatGPT.",
  tolti: 'La conversazione è lunga: lascio da parte i messaggi più vecchi.',
  domanda: "Il tuo messaggio è troppo lungo per l'AI dell'iPhone: ne ha letto l'inizio e la fine.",
  interno: 'Qualcosa non ha funzionato dentro GOLD. Riprova.',
});
/** A un grazie da solo non segue mai un'azione: se l'AI ne chiede una sta rifacendo quella di prima. «ok grazie» invece può essere un sì. */
export const soloGrazie = (domanda) => /^(?:grazie|ti ringrazio)(?: (?:mille|tante|infinite|a te|gold))*$/.test(domanda.toLowerCase().replace(/[^\p{L}]+/gu, ' ').trim());
const FATTA = Object.freeze({ motivo: 'fatta', avviso: null });
const schemi = new Map(STRUMENTI.map((s) => [s.nome, s]));

const dormi = (ms) => new Promise((bene) => { setTimeout(bene, ms); });

// ---- argomenti ----

function comeJson(testo) {
  try {
    return { valore: JSON.parse(testo) };
  } catch (e) {
    return { sbaglio: `Non è JSON valido (${e.message}).` };
  }
}

/** → {argomenti, sbaglio}: sbaglio è '' oppure la frase che dice all'AI come correggere. */
function leggiArgomenti({ nome, argomenti }, offerti) {
  const offerto = offerti.find((s) => s.function.name === nome);
  if (!offerto) return { argomenti: {}, sbaglio: `Non esiste lo strumento "${nome}". Ci sono: ${offerti.map((s) => s.function.name).join(', ')}.` };
  const { valore, sbaglio } = comeJson(argomenti.trim() || '{}');
  if (sbaglio) return { argomenti: {}, sbaglio };
  // lo schema neutro conosce anche le lunghezze, che all'AI non vengono mandate
  const problema = controlla(schemi.get(nome)?.schema ?? offerto.function.parameters, valore);
  return { argomenti: problema ? {} : valore, sbaglio: problema };
}

// ---- il fornitore ----

/**
 * Oltre alle dipendenze della specifica: aspetta(ms) → Promise; motoreSpento({stato, modello}) → false per non accendere il motore da soli
 * (se manca, si accende sempre); contesto = gettoni del motore; avvisa = dove finiscono i guasti che il proprietario non deve leggere.
 * Un esito di usa() con `detto`, la frase già pronta per il proprietario, chiude la risposta.
 */
export function creaTelefono({ nativo, fetchLocale, istruzioni, strumenti, nuovoId = () => crypto.randomUUID(), aspetta = dormi, motoreSpento,
  contesto = CONTESTO, avvisa = console.warn }) {
  const primi = strumenti.slice(0, STRUMENTI_MASSIMI);
  const inizio = JSON.stringify({ messages: [{ role: 'system', content: istruzioni }, { role: 'user', content: 'Ciao' }], ...conStrumenti(primi), ...SENZA_RAGIONARE });
  const motore = creaMotore({ nativo, inizio, motoreSpento, avvisa });

  /** Ciò che cambia durante una richiesta del proprietario; vive solo finché dura. */
  function nuovoTurno(segnale, su, altro = {}) {
    const racconta = (evento) => {
      try {
        su?.(evento);
      } catch (e) {
        avvisa(`Chi ascolta la risposta si è guastato: ${e.message}`);
      }
    };
    return { segnale, racconta, modello: null, gettoni: { entrata: 0, uscita: 0, totale: 0 }, testi: [], nomi: new Set(), fatte: new Map(), sbagli: 0, strette: 0, riaccesa: false, vuota: false,
      domanda: '', prima: '', agito: false, obbliga: false, ...altro };
  }

  async function spiega(e) {
    if (e instanceof TypeError && e.codice) { // linea caduta: spesso il motore sa dire perché
      try {
        const { motore: { stato, messaggio, voluto } } = await motore.stato();
        if (stato === 'errore' && messaggio) return messaggio;
        if (voluto) return FRASI.spenta;
      } catch (altro) {
        return altro.message;
      }
    }
    if (e?.codice) return e.italiano ?? e.message;
    avvisa(`Guasto imprevisto nell'AI dell'iPhone: ${e?.stack ?? e}`);
    return FRASI.interno;
  }

  const conclusione = async (e) => (eStop(e) ? { motivo: 'fermata', avviso: FRASI.fermata } : { motivo: 'guasto', avviso: await spiega(e) });

  // -- una richiesta --

  const componi = (t, messaggi, massimo, altro) => ({
    model: 'locale', messages: messaggi, stream: true, stream_options: { include_usage: true }, return_progress: true, cache_prompt: true, max_tokens: massimo,
    ...(/gemma/i.test(t.modello ?? '') ? CAMPIONAMENTO.gemma : CAMPIONAMENTO.altri), ...SENZA_RAGIONARE, ...altro,
  });

  async function manda(t, corpo) {
    for (let prova = 1; ; prova += 1) {
      const r = await fetchLocale(INDIRIZZO, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo), signal: t.segnale });
      if (r.ok) return leggiRisposta(r.body, t.racconta, { conversazione: Boolean(t.usa) });
      const { valore } = comeJson(await r.text());
      if (r.status !== 503 || prova >= PRONTA_TENTATIVI) throw erroreDiLlama(valore?.error);
      t.racconta({ tipo: 'lavoro', testo: FRASI.preparando });
      await conStop(aspetta(PRONTA_ATTESA), t.segnale);
    }
  }

  function segnaUso(t, { entrata, uscita }) {
    t.gettoni = { entrata: t.gettoni.entrata + entrata, uscita: t.gettoni.uscita + uscita, totale: t.gettoni.totale + entrata + uscita };
    t.racconta({ tipo: 'uso', usd: 0, gettoni: t.gettoni });
  }

  /** Manda la richiesta fatta da `crea()`; finché non è arrivato niente rimedia da sola: motore caduto, contesto pieno, risposta vuota. */
  async function domanda(t, crea, puoStringere) {
    for (;;) {
      const r = await manda(t, crea()).catch((e) => ({ testo: '', pensiero: '', chiamate: [], fine: null, gettoni: null, ripetuta: false, errore: e }));
      if (r.gettoni) segnaUso(t, r.gettoni);
      const niente = !r.testo && !r.chiamate.length;
      if (!niente || r.ripetuta || r.fine === 'length' || eStop(r.errore)) return r;
      if (r.pensiero) t.racconta({ tipo: 'butta' });
      if (!r.errore) {
        if (t.vuota) return r;
        t.vuota = true;
      } else if (r.errore.codice === 'contesto' && puoStringere && t.strette < STRETTE_MASSIME) t.strette += 1;
      else if (!await motore.riaccendi(t, r.errore)) return r;
    }
  }

  function comeFinisce(r) {
    if (r.errore) throw r.errore;
    if (r.ripetuta) return { motivo: 'tagliata', avviso: FRASI.ripetuta };
    if (r.fine === 'length') return { motivo: 'tagliata', avviso: FRASI.tagliata };
    return r.testo ? FATTA : { motivo: 'vuota', avviso: FRASI.vuota };
  }

  // -- rispondere, con gli strumenti --

  function richiestaDi(t) {
    const spazio = contesto / 2 ** t.strette;
    const { filo, tolti, tagliata } = adatta(t.filo, { limite: spazio * PIENO, obiettivo: spazio * SGOMBRO });
    t.filo = filo;
    if (tolti) t.racconta({ tipo: 'lavoro', testo: FRASI.tolti });
    if (tagliata) t.racconta({ tipo: 'avviso', testo: FRASI.domanda });
    return componi(t, [{ role: 'system', content: filo.istruzioni }, ...filo.messaggi], RISPOSTA_MASSIMA, conStrumenti(filo.strumenti, t.obbliga));
  }

  function preparaChiamate(t, grezze) {
    const usati = new Set(t.filo.messaggi.flatMap((m) => (m.tool_calls ?? []).map((c) => c.id)));
    return grezze.slice(0, STRUMENTI_MASSIMI).map((c) => {
      const id = c.id && !usati.has(c.id) ? c.id : nuovoId();
      usati.add(id);
      const letti = leggiArgomenti(c, t.filo.strumenti);
      // argomenti illeggibili non possono tornare a llama-server: rifiuterebbe tutta la conversazione
      const oggetto = comeJson(c.argomenti).valore;
      return { id, nome: c.nome || 'sconosciuto', ...letti, grezzi: typeof oggetto === 'object' && oggetto && !Array.isArray(oggetto) ? c.argomenti : '{}' };
    });
  }

  async function esegui(t, { id, nome, argomenti }) {
    const chiave = JSON.stringify([nome, argomenti]);
    const prima = t.fatte.get(chiave);
    const evento = (stato, testo) => t.racconta({ tipo: 'strumento', chiamata: id, nome, argomenti, stato, testo });
    if (prima) evento(prima.ok ? 'fatto' : 'rifiutato', 'Già chiesto in questa risposta: non è stato ripetuto.'); // separa anche il testo di prima da quello che segue
    if (prima) return { ...prima, testo: `Già fatto in questa risposta: ${prima.testo} Non ripeterlo, rispondi al proprietario.` };
    evento('in_corso', '');
    const esito = await conStop(t.usa({ id, nome, argomenti }), t.segnale).catch((e) => {
      if (!eStop(e)) return { ok: false, testo: e.message, codice: 'interno' };
      evento('errore', 'Interrotto.');
      throw e;
    });
    const no = ['rifiutato', 'troppi_rifiuti'].includes(esito.codice);
    evento(esito.ok ? 'fatto' : no ? 'rifiutato' : 'errore', esito.testo);
    if ((esito.ok || no) && !schemi.get(nome)?.sola_lettura) t.fatte.set(chiave, esito);
    return esito;
  }

  async function salvaPrima(t) {
    try {
      await t.salva(t.filo);
    } catch (e) {
      throw errore('archivio', `Non riesco a salvare la conversazione, quindi mi sono fermata. ${e.message}`, e);
    }
  }

  /** → la fine del turno, oppure null se l'AI deve continuare */
  async function agisci(t, testo, chiamate) {
    Object.assign(t, { agito: true, obbliga: false });
    for (const c of chiamate) t.nomi.add(c.nome);
    const sbagliata = chiamate.some((c) => c.sbaglio);
    t.sbagli = sbagliata ? t.sbagli + 1 : 0;
    if (!sbagliata && testo) t.testi.push(testo);
    if (sbagliata && testo) t.racconta({ tipo: 'butta' });
    t.filo = conMessaggi(t.filo, { role: 'assistant', content: testo,
      tool_calls: chiamate.map((c) => ({ id: c.id, type: 'function', function: { name: c.nome, arguments: c.grezzi } })) });
    if (t.sbagli > 1) return { motivo: 'guasto', avviso: FRASI.sbagliata };
    await salvaPrima(t);
    let detto = '';
    for (const c of chiamate) {
      const esito = c.sbaglio ? { ok: false, testo: `${c.sbaglio} Correggi e riprova una volta sola.` } : await esegui(t, c);
      const breve = citato(accorciaEsito(String(esito.testo || (esito.ok ? 'Fatto.' : 'errore')), ESITO_MASSIMO - 20));
      t.filo = conMessaggi(t.filo, { role: 'tool', tool_call_id: c.id, content: esito.ok ? breve : `Non riuscito: ${breve}` });
      if (esito.codice === 'troppi_rifiuti') return { motivo: 'fermata', avviso: FRASI.rifiuti };
      if (esito.codice === 'annullato') return { motivo: 'fermata', avviso: FRASI.fermata };
      detto = esito.ok ? esito.detto ?? '' : '';
    }
    if (detto && t.nomi.size === 1 && chiamate.length === 1) return dice(t, detto); // rileggere tutta la conversazione per dirlo con parole sue costa più di dieci secondi; se ha usato anche altro, lo deve raccontare lei
    await salvaPrima(t); // se il telefono si spegne adesso, si sa che cosa è già stato fatto
    return null;
  }

  /** Chiude con una frase scritta da GOLD al posto dell'AI, che la trova nella sua storia. */
  function dice(t, frase) {
    t.racconta({ tipo: 'testo', testo: frase });
    t.testi.push(frase);
    t.filo = conMessaggi(t.filo, { role: 'assistant', content: frase });
    return FATTA;
  }

  /** Dice di aver fatto qualcosa, ma in questa risposta non ha usato nessuno strumento. */
  const siVanta = (t, testo) => !t.agito && t.filo.strumenti.length > 0 && parlaSenzaFare(testo, t.filo.strumenti.map((s) => s.function.name), t.domanda, t.prima);

  async function svolgi(t, opzioni) {
    await motore.prepara(t, opzioni?.modello ?? null);
    const giri = Math.max(1, Math.min(opzioni?.passiMassimi ?? GIRI_MASSIMI, GIRI_MASSIMI));
    for (let giro = 1; giro <= giri; giro += 1) {
      const r = await domanda(t, () => richiestaDi(t), true);
      const intere = !r.errore && !r.ripetuta && r.fine !== 'length';
      const continua = intere && r.chiamate.length > 0;
      if (continua && !t.agito && soloGrazie(t.domanda)) {
        t.racconta({ tipo: 'butta' });
        return dice(t, 'Prego!');
      }
      if (continua && giro < giri) {
        const fine = await agisci(t, r.testo, preparaChiamate(t, r.chiamate));
        if (fine) return fine;
        continue;
      }
      const finta = intere && !continua && !t.agito && t.filo.strumenti.length > 0 && fingeDiSaperlo(r.testo, t.domanda);
      const falsa = finta || (intere && !continua && siVanta(t, r.testo));
      if (falsa) t.racconta({ tipo: 'butta' });
      if (falsa && !finta && !t.obbliga) {
        t.obbliga = true;
        continue;
      }
      const detto = finta ? FRASI.nonSa : falsa ? FRASI.nonFatta : r.testo;
      if (falsa) t.racconta({ tipo: 'testo', testo: detto });
      if (detto) {
        t.testi.push(detto);
        t.filo = conMessaggi(t.filo, { role: 'assistant', content: detto });
      }
      if (!continua) return comeFinisce(r);
    }
    return { motivo: 'troppi_passi', avviso: FRASI.passi };
  }

  /** Il filo di prima se è leggibile, altrimenti uno nuovo con una copia di istruzioni e strumenti. */
  function apriFilo(filo) {
    if (filoValido(filo)) return filo;
    if (filo) avvisa("La storia dell'AI dell'iPhone non si legge: ne comincio una nuova.");
    return nuovoFilo({ istruzioni, strumenti: primi });
  }

  async function rispondi({ filo, nuovi, opzioni, usa, salva = async () => {}, segnale, su }) {
    const t = nuovoTurno(segnale, su, { usa, salva, filo: apriFilo(filo), domanda: senzaRicordi(nuovi?.at(-1)?.testo ?? '') });
    let fine;
    try {
      t.filo = conDomande(t.filo, nuovi);
      t.prima = t.filo.messaggi.at(-2)?.content ?? '';
      fine = await svolgi(t, opzioni);
    } catch (e) {
      fine = await conclusione(e);
    }
    t.filo = chiudiSospesi(t.filo);
    try {
      await salvaPrima(t);
    } catch (e) {
      if (fine.motivo === 'fatta') fine = { motivo: 'guasto', avviso: `La risposta c'è, ma non riesco a salvare la conversazione. ${e.cause.message}` };
    }
    return { filo: t.filo, ...fine, testo: t.testi.join('\n\n'), usd: 0, gettoni: t.gettoni, web: false, modello: t.modello };
  }

  // -- scrivere e basta (serve a creare i giochi) --

  async function scriviTesto(t, messaggi, { grammatica, temperatura, massimo }) {
    const spazio = contesto - stimaMessaggi(messaggi) - 64;
    if (spazio < Math.min(massimo, 256)) throw errore('contesto', FRASI.lunga);
    const altro = { temperature: temperatura, ...(grammatica ? { grammar: grammatica } : {}) };
    const r = await domanda(t, () => componi(t, messaggi, Math.min(massimo, spazio), altro), false);
    t.testi = [r.testo];
    return comeFinisce(r);
  }

  /** grammatica: GBNF di llama.cpp; l'AI può scrivere solo ciò che le regole permettono, quindi non c'è niente da correggere dopo. */
  async function scrivi({ istruzioni: guida, messaggi, grammatica = '', temperatura = FANTASIA, massimo = RISPOSTA_MASSIMA, modello = null, segnale, su }) {
    const t = nuovoTurno(segnale, su);
    let fine;
    try {
      await motore.prepara(t, modello);
      const tutti = [...(guida ? [{ role: 'system', content: guida }] : []),
        ...messaggi.map((m) => ({ role: m.ruolo === 'assistente' ? 'assistant' : 'user', content: m.testo }))];
      fine = await scriviTesto(t, tutti, { grammatica, temperatura, massimo });
    } catch (e) {
      fine = await conclusione(e);
    }
    return { testo: t.testi[0] ?? '', ...fine, usd: 0, modello: t.modello };
  }

  return { nome: 'telefono', rispondi, scrivi, modelli: async () => elencoModelli(await motore.stato()), scalda: motore.scalda, accendi: motore.accendi };
}
