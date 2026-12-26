// Claude per GOLD: rispondi (con strumenti e storia), scrivi (una richiesta sola), modelli.
import { STRUMENTI, perClaude } from './strumenti.js';
import { nasce, testoDi } from './claude-storia.js';
import { AVVISI, spiega } from './claude-errori.js';
import { comeFormato, OPZIONI_CLIENTE, PREDEFINITO, SPAZIO_MASSIMO, WEB } from './claude-richiesta.js';
import { creaConto, creaInvio, creaScrittore } from './claude-flusso.js';
import { daRendere } from './claude-prezzi.js';
import { giraTurno } from './claude-turno.js';
import { elencoModelli } from './claude-modelli.js';

export { OPZIONI_CLIENTE };

const PREDEFINITE = Object.freeze({ modello: PREDEFINITO, impegno: null, web: true, spesaMassima: 2, passiMassimi: 40 });
const conPredefinite = (opzioni = {}) => ({ ...PREDEFINITE, ...Object.fromEntries(Object.entries(opzioni).filter(([, v]) => v !== undefined && v !== null)) });

/** Aspetta, ma si sveglia subito se il proprietario ferma. */
const attesaVera = (ms, segnale) => new Promise((bene) => {
  if (segnale?.aborted) { bene(); return; }
  const sveglia = () => { clearTimeout(orologio); segnale?.removeEventListener('abort', sveglia); bene(); };
  const orologio = setTimeout(sveglia, ms);
  segnale?.addEventListener('abort', sveglia, { once: true });
});

const comeMessaggi = (messaggi) => {
  const pronti = messaggi.map(({ ruolo, testo }) => ({ role: ruolo === 'assistente' ? 'assistant' : 'user', content: [{ type: 'text', text: String(testo).toWellFormed() }] }));
  // Claude non accetta di continuare una risposta scritta da altri: serve sempre una domanda in fondo
  return pronti.at(-1)?.role === 'user' ? pronti : [...pronti, { role: 'user', content: [{ type: 'text', text: 'Continua.' }] }];
};

function eJson(testo) {
  try {
    JSON.parse(testo);
    return true;
  } catch {
    return false; // a metà: chi chiama riprova
  }
}

/**
 * creaCliente() → { cliente, Errori } (anche con una Promise). istruzioni: testo. strumenti: l'elenco neutro di strumenti.js.
 * aspetta(ms, segnale) → Promise. avvisa(testo): registro dei guasti, senza testi del proprietario.
 */
export function creaClaude({ creaCliente, istruzioni, strumenti = STRUMENTI, aspetta = attesaVera, avvisa = console.warn }) {
  if (typeof istruzioni !== 'string' || !istruzioni.trim()) throw new TypeError('creaClaude: servono le istruzioni, come testo');
  const nomi = new Set(strumenti.map((s) => s.nome));
  const forme = () => perClaude().filter((s) => nomi.has(s.name));

  const creaManda = (su) => (evento) => {
    try {
      su?.(evento);
    } catch (e) {
      avvisa(`Chi ascolta Claude si è guastato: ${e?.message ?? e}`);
    }
  };

  async function creaNucleo(segnale, manda) {
    const { cliente, Errori } = await creaCliente();
    const conto = creaConto(manda);
    return { Errori, conto, invia: creaInvio({ cliente, Errori, segnale, aspetta, avvisa, conto }) };
  }
  const nonParte = (e) => {
    avvisa(`Il cliente di Claude non si prepara: ${e?.message ?? e}`);
    return { motivo: 'guasto', avviso: AVVISI.avvio, testo: '', usd: 0, gettoni: { ingresso: 0, riletti: 0, uscita: 0, totale: 0 }, web: false };
  };

  async function rispondi({ filo, nuovi, opzioni, usa, salva = async () => {}, segnale, su }) {
    const scelte = conPredefinite(opzioni);
    const { modello, impegno } = scelte;
    const manda = creaManda(su);
    let nucleo;
    try {
      nucleo = await creaNucleo(segnale, manda);
    } catch (e) {
      return { filo, ...nonParte(e), modello };
    }
    manda({ tipo: 'inizio', modello });
    let ultimo = filo; // il più recente salvato davvero: contiene anche le azioni già fatte
    const salvaERicorda = async (f) => { await salva(f); ultimo = f; };
    const storia = filo ?? nasce({ istruzioni, strumenti: [...forme(), ...WEB], modello });
    try {
      return await giraTurno({ filo: { ...storia, modello, impegno }, nuovi, opzioni: scelte, strumenti, nucleo, usa, salva: salvaERicorda, segnale, manda, avvisa });
    } catch (e) { // un errore nostro: l'ultimo filo salvato è ancora buono
      avvisa(`Guasto nel turno di Claude: ${e?.stack ?? e}`);
      return { filo: ultimo, motivo: 'guasto', avviso: AVVISI.incompleta, testo: '', ...daRendere(nucleo.conto.ora()), web: true, modello };
    }
  }

  async function scrivi({ istruzioni: proprie, messaggi, schema, massimo = SPAZIO_MASSIMO, impegno, modello = PREDEFINITO, segnale, su }) {
    const manda = creaManda(su);
    let nucleo;
    try {
      nucleo = await creaNucleo(segnale, manda);
    } catch (e) {
      return { ...nonParte(e), modello };
    }
    const { invia, conto, Errori } = nucleo;
    const rendi = (motivo, avviso, testo, chi = modello) => ({ testo, motivo, avviso, ...daRendere(conto.ora()), modello: chi });
    const scrittore = creaScrittore(manda);
    let filo = { ...nasce({ istruzioni: proprie, strumenti: [], modello }), impegno, messaggi: comeMessaggi(messaggi) };
    manda({ tipo: 'inizio', modello });

    for (let tentativo = 0; ; tentativo += 1) {
      const r = await invia(filo, scrittore, { massimo, ...(schema && { formato: comeFormato(schema) }) });
      ({ filo } = r);
      if (r.fermata !== undefined) return rendi('fermata', AVVISI.fermata, r.fermata);
      if (r.errore) return rendi('guasto', spiega(r.errore, Errori), '');
      const { stop_reason: motivo, content, model } = r.messaggio;
      const testo = testoDi(content);
      if (motivo === 'max_tokens' || motivo === 'model_context_window_exceeded') return rendi('tagliata', AVVISI.tagliata, testo, model);
      if (motivo === 'refusal') {
        scrittore.butta();
        return rendi('rifiutata', AVVISI.rifiutata, '', model);
      }
      const intera = motivo === 'end_turn' || motivo === 'stop_sequence';
      if (intera && !testo) return rendi('vuota', AVVISI.vuota, '', model);
      if (intera && (!schema || eJson(testo))) return rendi('fatta', null, testo, model);
      scrittore.butta();
      if (tentativo > 0) return rendi('guasto', AVVISI.incompleta, '', model);
    }
  }

  return Object.freeze({ nome: 'claude', rispondi, scrivi, modelli: () => elencoModelli(creaCliente, avvisa) });
}
