// ChatGPT come fornitore di GOLD: Responses API, storia tutta sul telefono, strumenti uno alla volta.
import { ISTRUZIONI } from './istruzioni.js';
import { perChatgpt } from './strumenti.js';
import { FERMATA, INTERROTTA, erroreChatgpt, spiega } from './chatgpt-errori.js';
import { PREDEFINITO, costo, elencoFisso, gettoniDi, scegliModelli, somma, stima } from './chatgpt-prezzi.js';
import { chiudiAperte, conDomande, conEsito, conInterruzione, conModello, conRisposta, controllaFilo, nuovoFilo, richiestaScritto, richiestaTurno } from './chatgpt-storia.js';
import { chiedi } from './chatgpt-flusso.js';
import { NON_ESEGUITA, NON_SALVATA, creaContaErrori, eseguiChiamata } from './chatgpt-azioni.js';

/** Le impostazioni per `new OpenAI({ ...OPZIONI_CLIENTE, fetch: creaFetch(nativo, 'openai') })`. La chiave vera la mette Java. */
export const OPZIONI_CLIENTE = Object.freeze({
  baseURL: 'https://api.openai.com/v1',
  apiKey: 'set-by-native-layer', // il costruttore non la vuole vuota
  dangerouslyAllowBrowser: true, // qui la pagina non ha mai la chiave
  defaultHeaders: Object.freeze({ Authorization: null }),
  maxRetries: 0, // riproviamo noi
  timeout: 120_000, // vale solo fino all'arrivo delle intestazioni
  logLevel: 'off',
});

const PASSI = 10;
const SPESA = 2;
const SPAZIO_GIOCO = 64_000;
const ORA_ZERO = Object.freeze({ ingresso: 0, riletti: 0, uscita: 0, totale: 0 });
const AVVISI = Object.freeze({
  tagliata: 'La risposta è troppo lunga e si è fermata. Vuoi che continui?',
  senzaSpazio: 'ChatGPT ha ragionato a lungo e si è fermato prima di scrivere la risposta. Puoi farlo continuare, oppure fare una domanda più precisa.',
  filtro: 'La risposta è stata bloccata dal filtro di sicurezza di OpenAI. Prova a scrivere la richiesta in un altro modo.',
  rifiutata: 'ChatGPT non vuole rispondere a questa richiesta. Prova a scriverla in un altro modo, oppure chiedi a un’altra AI.',
  vuota: 'Non è arrivata nessuna risposta. Riprova.',
  troppi_passi: 'Ho già fatto molti passaggi e mi sono fermato. Vuoi che continui?',
  stesso_errore: 'Lo stesso errore è tornato tre volte, quindi mi sono fermato. Dimmi come preferisci continuare.',
  spesa: 'Questa risposta ha raggiunto la spesa massima. Vuoi che continui?',
  no: 'Hai detto di no più volte, quindi mi sono fermato. Dimmi come preferisci continuare.',
  nonSalvata: 'La risposta è arrivata, ma non riesco a salvare la conversazione. Libera un po’ di spazio sul telefono.',
  forma: 'ChatGPT ha risposto in una forma che non riesco a usare. Riprova.',
});

const attesaVera = (ms, segnale) => new Promise((bene) => {
  if (segnale?.aborted) { bene(); return; }
  const sveglia = () => { clearTimeout(orologio); segnale?.removeEventListener('abort', sveglia); bene(); };
  const orologio = setTimeout(sveglia, ms);
  segnale?.addEventListener('abort', sveglia, { once: true });
});

/** Somma i costi delle risposte. usd diventa null se il prezzo di un modello non si conosce: allora si rende anche la stima. */
function creaConto(modello, su) {
  let tutto = { usd: 0, gettoni: ORA_ZERO };
  let stimato = 0;
  let usato = modello;
  return {
    aggiungi(risposta) {
      usato = risposta.model ?? usato;
      const usd = costo(risposta, usato) ?? costo(risposta, modello);
      tutto = { usd: tutto.usd === null || usd === null ? null : tutto.usd + usd, gettoni: somma(tutto.gettoni, gettoniDi(risposta.usage)) };
      stimato += usd ?? stima(risposta, usato);
      su({ tipo: 'uso', ...tutto });
    },
    leggi: () => ({ ...tutto, ...(tutto.usd === null ? { stima: stimato } : {}), modello: usato }),
    stimato: () => stimato,
  };
}

const messaggi = (output) => output.filter((v) => v.type === 'message');
const contenuti = (voci) => voci.flatMap((v) => v.content ?? []);
const rifiutato = (output) => contenuti(messaggi(output)).some((c) => c.type === 'refusal');
/** Il testo della risposta: senza i commenti di passaggio, se c'è anche quella finale. */
function testoDi(output) {
  const finali = messaggi(output).filter((v) => v.phase !== 'commentary');
  const scritto = (voci) => voci.map((v) => (v.content ?? []).map((c) => c.text ?? c.refusal ?? '').join('')).filter(Boolean).join('\n\n');
  return scritto(finali) || scritto(messaggi(output));
}

/** Una risposta "incomplete": troppo lunga, oppure bloccata dal filtro. */
function incompleta({ incomplete_details: dettagli }, testo) {
  if (dettagli?.reason === 'content_filter') return { motivo: 'rifiutata', avviso: AVVISI.filtro };
  if (dettagli?.reason === 'max_output_tokens') return { motivo: 'tagliata', avviso: testo.trim() ? AVVISI.tagliata : AVVISI.senzaSpazio };
  return { motivo: 'guasto', avviso: INTERROTTA };
}

const PERCHE = Object.freeze({ fermata: 'l’ha fermata il proprietario', tagliata: 'era troppo lunga', guasto: 'c’è stato un guasto' });

export function creaChatgpt({
  creaCliente, istruzioni = ISTRUZIONI.chatgpt, strumenti = perChatgpt(), aspetta = attesaVera, adesso = Date.now, caso = Math.random, avvisa = console.warn,
}) {
  if (typeof istruzioni !== 'string' || !strumenti.every((s) => s.type === 'function' && s.name && s.parameters)) {
    throw new TypeError('creaChatgpt: servono istruzioni (testo) e strumenti nella forma di perChatgpt()');
  }
  let pronto = null;
  const prendi = async () => { pronto ??= await creaCliente(); return pronto; };
  let conRiassunto = true;
  const riassunto = { vuole: () => conRiassunto, rinuncia: () => { conRiassunto = false; } };
  let ricordati = null;

  /** Chi guarda può sbagliare: la risposta va avanti lo stesso. */
  const sicuro = (su) => (evento) => {
    try {
      su?.(evento);
    } catch (e) {
      avvisa(`Un evento di ChatGPT non è stato mostrato: ${e.message}`);
    }
  };
  const domanda = (sdk, t, prepara) => chiedi({ ...sdk, prepara, segnale: t.segnale, su: t.su, aspetta, adesso, caso, riassunto, avvisa });

  // ---- un turno ----

  /** Il turno finisce prima della risposta: il testo già arrivato resta nel filo come nota. */
  function finisci(t, { motivo, avviso, testo }) {
    t.filo = conInterruzione(t.filo, testo, PERCHE[motivo] ?? PERCHE.guasto);
    return { motivo, avviso };
  }

  function nonRiuscita(t, { spiegazione, colpa, testo }) {
    // se dopo la domanda non è successo niente si toglie; se c'era solo quella, la conversazione rinasce con i ricordi
    if (colpa && t.filo === t.conDomanda) return { motivo: spiegazione.motivo, avviso: spiegazione.testo, tolta: true };
    if (spiegazione.blocca) t.filo = { ...t.filo, bloccato: true };
    return finisci(t, { motivo: spiegazione.motivo, avviso: spiegazione.riprova && testo ? INTERROTTA : spiegazione.testo, testo });
  }

  function nonIntera(t, risposta, testo) {
    const esito = incompleta(risposta, testo);
    if (esito.motivo !== 'rifiutata') return finisci(t, { ...esito, testo });
    t.su({ tipo: 'butta' });
    t.testo = '';
    return esito;
  }

  const conserva = async (t) => {
    try {
      await t.salva(t.filo);
      return true;
    } catch (e) {
      avvisa(`Conversazione con ChatGPT non salvata: ${e.message}`);
      return false;
    }
  };
  const chiudiTutte = (t, chiamate, esito) => { t.filo = chiamate.reduce((filo, c) => conEsito(filo, c, esito), t.filo); };

  /** → null se si continua, altrimenti {motivo, avviso}. */
  async function agisci(t, chiamate) {
    if (t.basta) {
      chiudiTutte(t, chiamate, NON_ESEGUITA);
      return { motivo: 'fermata', avviso: AVVISI.no };
    }
    // senza la chiamata al sicuro sul telefono, dopo uno spegnimento l'azione potrebbe essere ripetuta
    if (!t.segnale?.aborted && !await conserva(t)) {
      chiudiTutte(t, chiamate, NON_SALVATA);
      return { motivo: 'guasto', avviso: spiega({ code: 'non_salvata' }).testo };
    }
    let fermo = null;
    for (const chiamata of chiamate) {
      const salta = fermo || t.segnale?.aborted;
      const esito = salta ? NON_ESEGUITA : await eseguiChiamata(chiamata, { strumenti: t.filo.strumenti, usa: t.usa, su: t.su });
      t.filo = conEsito(t.filo, chiamata, esito);
      if (!salta) await conserva(t);
      if (esito.codice === 'troppi_rifiuti') t.basta = true;
      if (esito.codice === 'annullato') fermo = { motivo: 'fermata', avviso: FERMATA };
      else if (!fermo && t.ripetuto(chiamata.name, esito)) fermo = { motivo: 'troppi_passi', avviso: AVVISI.stesso_errore };
    }
    return t.segnale?.aborted ? { motivo: 'fermata', avviso: FERMATA } : fermo;
  }

  async function passo(sdk, t) {
    t.testo = '';
    if (t.segnale?.aborted) return { motivo: 'fermata', avviso: FERMATA };
    const r = await domanda(sdk, t, (scelte) => richiestaTurno(t.filo, { web: t.web, ...scelte }));
    t.lettoWeb ||= r.web;
    t.testo = r.testo;
    for (const pagata of [...r.prove, ...(r.risposta ? [r.risposta] : [])]) t.conto.aggiungi(pagata);
    if (r.spiegazione) return nonRiuscita(t, r);
    if (r.risposta.status !== 'completed') return nonIntera(t, r.risposta, r.testo);

    const { output } = r.risposta;
    if (JSON.stringify(r.risposta.input_transformations ?? '').includes('prefix_mismatch')) avvisa('ChatGPT ha scartato vecchi ragionamenti: la storia mandata non è uguale a prima.');
    const chiamate = output.filter((v) => v.type === 'function_call');
    t.testo = testoDi(output);
    if (!chiamate.length && !t.testo.trim()) return { motivo: 'vuota', avviso: AVVISI.vuota };
    try {
      t.filo = conRisposta(t.filo, output, sdk.aiuti.toResponseInputItems);
    } catch (e) {
      avvisa(`ChatGPT: ${e.message}`);
      return nonRiuscita(t, { spiegazione: spiega(e, sdk.Errori), testo: r.testo });
    }
    if (chiamate.length) return agisci(t, chiamate);
    return rifiutato(output) ? { motivo: 'rifiutata', avviso: AVVISI.rifiutata } : { motivo: 'fatta', avviso: null };
  }

  async function svolgi(t, { passiMassimi = PASSI, spesaMassima = SPESA }) {
    const sdk = await prendi();
    for (let n = 0; n < passiMassimi; n += 1) {
      const fine = await passo(sdk, t);
      if (fine) return fine;
      if (t.conto.stimato() >= spesaMassima) return { motivo: 'spesa', avviso: AVVISI.spesa };
    }
    return { motivo: 'troppi_passi', avviso: AVVISI.troppi_passi };
  }

  const guasto = (e) => {
    avvisa(`ChatGPT: ${e.stack ?? e.message}`);
    const { motivo, testo } = spiega(e, pronto?.Errori);
    return { motivo, avviso: testo };
  };

  async function rispondi({ filo = null, nuovi, opzioni = {}, usa, salva = async () => {}, segnale, su }) {
    const modello = opzioni.modello ?? PREDEFINITO;
    const evento = sicuro(su);
    const t = {
      filo: null, conDomanda: null, testo: '', web: opzioni.web === true, lettoWeb: false, basta: false,
      usa, salva, segnale, su: evento, conto: creaConto(modello, evento), ripetuto: creaContaErrori(),
    };
    let fine;
    try {
      const mio = filo === null ? nuovoFilo({ istruzioni, strumenti, modello, impegno: opzioni.impegno }) : chiudiAperte(controllaFilo(filo));
      if (mio.bloccato) throw erroreChatgpt('misalignment_policy_violation'); // OpenAI ha chiuso questa conversazione: non si riapre
      t.filo = conDomande(conModello(mio, modello, opzioni.impegno), nuovi);
      t.conDomanda = t.filo;
      evento({ tipo: 'inizio', modello });
      const { tolta, ...esito } = await svolgi(t, opzioni);
      if (tolta) t.filo = filo && { ...mio }; // un oggetto nuovo: chi salva capisce che la domanda è stata vista e tolta
      fine = esito;
    } catch (e) {
      fine = guasto(e);
    }
    if (t.filo) {
      t.filo = chiudiAperte(t.filo);
      if (!await conserva(t)) evento({ tipo: 'avviso', testo: AVVISI.nonSalvata });
    }
    return { filo: t.conDomanda ? t.filo : filo, ...fine, testo: t.testo, ...t.conto.leggi(), web: t.lettoWeb };
  }

  // ---- una richiesta sola ----

  function esitoScritto(r, schema) {
    if (r.spiegazione) return { motivo: r.spiegazione.motivo, avviso: r.spiegazione.riprova && r.testo ? INTERROTTA : r.spiegazione.testo, testo: r.testo };
    if (r.risposta.status !== 'completed') {
      const esito = incompleta(r.risposta, r.testo);
      return { ...esito, testo: esito.motivo === 'rifiutata' ? '' : r.testo };
    }
    const testo = testoDi(r.risposta.output);
    if (rifiutato(r.risposta.output)) return { motivo: 'rifiutata', avviso: AVVISI.rifiutata, testo };
    if (!testo.trim()) return { motivo: 'vuota', avviso: AVVISI.vuota, testo: '' };
    if (schema && !eJson(testo)) return { motivo: 'guasto', avviso: AVVISI.forma, testo };
    return { motivo: 'fatta', avviso: null, testo };
  }

  async function scrivi({ istruzioni: proprie, messaggi: scambio, schema, massimo = SPAZIO_GIOCO, impegno, modello = PREDEFINITO, segnale, su }) {
    const evento = sicuro(su);
    const conto = creaConto(modello, evento);
    let fine;
    try {
      const sdk = await prendi();
      evento({ tipo: 'inizio', modello });
      const r = await domanda(sdk, { segnale, su: evento }, (scelte) => richiestaScritto({ istruzioni: proprie, messaggi: scambio, schema, massimo, modello, impegno }, scelte));
      for (const pagata of [...r.prove, ...(r.risposta ? [r.risposta] : [])]) conto.aggiungi(pagata);
      fine = esitoScritto(r, schema);
    } catch (e) {
      fine = { ...guasto(e), testo: '' };
    }
    return { ...fine, ...conto.leggi() };
  }

  /** L'elenco vero, chiesto al massimo una volta al giorno; se non arriva, quello che GOLD conosce già. */
  async function modelli() {
    const oggi = new Date(adesso()).toISOString().slice(0, 10);
    if (ricordati?.oggi === oggi) return ricordati.elenco;
    try {
      const { cliente } = await prendi();
      const elenco = scegliModelli((await cliente.models.list()).data, oggi);
      if (!elenco.length) return elencoFisso();
      ricordati = { oggi, elenco };
      return elenco;
    } catch (e) {
      avvisa(`Elenco dei modelli di OpenAI non arrivato: ${e.message}`);
      return elencoFisso();
    }
  }

  return Object.freeze({ nome: 'chatgpt', rispondi, scrivi, modelli });
}

function eJson(testo) {
  try {
    JSON.parse(testo);
    return true;
  } catch {
    return false;
  }
}
