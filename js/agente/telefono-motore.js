// L'accensione dell'AI dell'iPhone: quando parte, che cosa si racconta intanto, e l'inizio delle conversazioni che il servizio le fa leggere subito.
import { errore } from './telefono-flusso.js';

const FRASI = Object.freeze({
  modello: "L'AI dell'iPhone va prima scaricata. Tocca Opzioni, poi Scarica: si fa una volta sola, è gratis e poi funziona anche senza internet.",
  spenta: "L'AI dell'iPhone è spenta. Accendila dalle opzioni e riprova.",
  accendo: "Accendo l'AI dell'iPhone: serve una decina di secondi.",
  aspetto: "L'AI dell'iPhone si sta già accendendo, aspetto che sia pronta.",
  cambio: "Cambio il modello dell'AI dell'iPhone.",
  riaccendo: "L'AI dell'iPhone si è spenta da sola: la riaccendo e riprovo.",
});

export const fermato = () => new DOMException('Aborted', 'AbortError');
export const eStop = (e) => e?.name === 'AbortError';

/** La promessa, oppure subito uno stop: ciò che sotto non si può interrompere continua da solo, ma nessuno lo aspetta. */
export function conStop(promessa, segnale) {
  if (!segnale) return promessa;
  return new Promise((bene, male) => {
    const stop = () => male(fermato());
    if (segnale.aborted) stop();
    segnale.addEventListener('abort', stop, { once: true });
    const togli = () => segnale.removeEventListener('abort', stop);
    Promise.resolve(promessa).then((v) => { togli(); bene(v); }, (e) => { togli(); male(e); });
  });
}

/**
 * inizio: JSON con la prima parte di ogni conversazione nuova, uguale a quella delle domande. Il servizio la tiene già letta: la prima risposta non la aspetta.
 * Il turno t è quello di telefono.js: {segnale, racconta(evento), modello, riaccesa}.
 */
export function creaMotore({ nativo, inizio, motoreSpento, avvisa }) {
  const stato = () => nativo.chiama('motore.stato', {});
  let scaldando = null;
  let detto = ''; // il messaggio del motore già raccontato: "Uso solo il processore" si dice una volta, non a ogni domanda

  /** racconta(testo): i passi dell'accensione. → {stato, modello, scheda_grafica, messaggio} */
  async function accendi({ modello = null, racconta = () => {}, segnale }) {
    const togli = nativo.su('motore', (m) => { if (m.tipo === 'avanzamento') racconta(m.testo); });
    try {
      return await conStop(nativo.chiama('motore.avvia', { ...(modello ? { modello } : {}), inizio }), segnale);
    } finally {
      togli();
    }
  }

  function avverti(t, messaggio) {
    if (messaggio && messaggio !== detto) t.racconta({ tipo: 'avviso', testo: messaggio });
    detto = messaggio ?? '';
  }

  async function accendiPer(t, motore, richiesto, frase) {
    const racconta = (testo) => t.racconta({ tipo: 'lavoro', testo });
    racconta(frase);
    const dopo = await accendi({ modello: richiesto, racconta, segnale: t.segnale });
    avverti(t, dopo?.messaggio);
    t.modello = dopo?.modello ?? richiesto ?? motore.modello;
  }

  /** Prima di una domanda: acceso, e con il modello giusto. */
  async function prepara(t, richiesto = null) {
    if (t.segnale?.aborted) throw fermato();
    const { motore, modelli } = await conStop(stato(), t.segnale);
    const pronto = motore.stato === 'pronto';
    if (!pronto && !modelli?.length) throw errore('non_disponibile', FRASI.modello);
    t.modello = richiesto ?? motore.modello;
    t.racconta({ tipo: 'inizio', modello: t.modello });
    if (pronto && t.modello === motore.modello) return avverti(t, motore.messaggio); // chi l'ha scaldata in silenzio non l'ha detto a nessuno
    const partendo = motore.stato === 'avvio';
    const vietato = !pronto && !partendo && motoreSpento && await conStop(motoreSpento({ stato: motore.stato, modello: t.modello }), t.segnale) === false;
    if (vietato) throw errore('non_disponibile', FRASI.spenta);
    await accendiPer(t, motore, richiesto, pronto ? FRASI.cambio : partendo ? FRASI.aspetto : FRASI.accendo);
  }

  /** Caduto, o andato a riposo proprio adesso: si riaccende, una volta sola per domanda. Se è stato spento apposta (`voluto`) resta spento. */
  async function riaccendi(t, guasto) {
    if (t.riaccesa || !(guasto instanceof TypeError)) return false;
    const { motore } = await conStop(stato(), t.segnale);
    if (motore.voluto || !['errore', 'spento'].includes(motore.stato)) return false;
    t.riaccesa = true;
    await accendiPer(t, motore, t.modello, FRASI.riaccendo);
    return true;
  }

  async function riscalda(modello) {
    try {
      const { motore, modelli } = await stato();
      // dopo un guasto, se mancava memoria o se l'ha spenta lui, decide il proprietario
      const spento = motore.stato === 'spento' && !motore.voluto && modelli?.length;
      const acceso = motore.stato === 'pronto' && (modello ?? motore.modello) === motore.modello; // il servizio così non lo mette a riposo a metà frase
      if (spento || acceso) await accendi({ modello: acceso ? motore.modello : modello });
    } catch (e) {
      avvisa(`L'AI dell'iPhone non si è scaldata: ${e.message}`);
    }
  }

  /** Mentre il proprietario sta per scrivere: in silenzio, senza guasti da leggere. */
  function scalda(modello = null) {
    scaldando ??= riscalda(modello).finally(() => { scaldando = null; });
    return scaldando;
  }

  return Object.freeze({ stato, accendi, prepara, riaccendi, scalda });
}
