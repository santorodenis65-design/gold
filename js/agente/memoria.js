// Ciò che il proprietario ha chiesto di ricordare, e il piccolo archivio sicuro che usa anche spesa.js.
import { ritrova, semplice } from './frase-semplice.js';
import { citato } from './istruzioni.js';
import { momentiIn } from './quando.js';
import { essenziali, utili } from './ricordi-utili.js';

const RACCOLTA = 'memoria';
const LUNGO = 200;
const TANTI = 60;
const eOggetto = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Un file JSON nella raccolta "memoria". Le modifiche vanno in fila, così due insieme non si cancellano.
 * Se il file è rovinato se ne tiene una copia (<nome>-rovinato) e si riparte da ciò che `recupera(testo)` sa salvare, oppure da `vuoto`.
 */
export function creaFoglio({ nativo, nome, vuoto, valido, avvisa, recupera = () => vuoto }) {
  let coda = Promise.resolve();
  const scrivi = (n, testo) => nativo.chiama('archivio.scrivi', { raccolta: RACCOLTA, nome: n, testo });

  async function carica() {
    const testo = await nativo.chiama('archivio.leggi', { raccolta: RACCOLTA, nome });
    if (testo === null || testo === undefined) return vuoto;
    try {
      const dati = JSON.parse(testo);
      if (valido(dati)) return dati;
      avvisa(`Il file ${nome} ha una forma sbagliata: ne tengo una copia e riparto.`);
    } catch (e) {
      avvisa(`Il file ${nome} è rovinato (${e.message}): ne tengo una copia e riparto.`);
    }
    await scrivi(`${nome}-rovinato`, testo);
    return recupera(testo);
  }
  const inFila = (lavoro) => {
    const esito = coda.then(lavoro);
    coda = esito.then(() => {}, () => {}); // l'errore arriva a chi ha chiesto; la fila va avanti
    return esito;
  };
  return {
    leggi: () => inFila(carica),
    /** funzione(dati) → {dati, esito}: salva se i dati sono cambiati e rende l'esito. */
    cambia: (funzione) => inFila(async () => {
      const prima = await carica();
      const { dati, esito } = funzione(prima);
      if (dati !== prima) await scrivi(nome, JSON.stringify(dati));
      return esito;
    }),
  };
}

const CHIAVE_DI_SERVIZIO = /\b(?:sk-|gh[a-z]_|github_pat_|xox[a-z]-|AIza)[A-Za-z0-9_-]{16,}/g;
/** Una chiave scritta in chat non deve né partire né restare nella conversazione salvata. */
export const senzaChiavi = (testo) => testo.replace(CHIAVE_DI_SERVIZIO, '[chiave tolta]');

const SEGNI_DI_SEGRETO = [
  /\bsk-[a-z0-9_-]{8,}/i,
  /\b(?:gh[a-z]_|github_pat_|xox[a-z]-|AKIA|AIza)[A-Za-z0-9_-]{8,}/,
  /\beyJ[A-Za-z0-9_-]{10,}/,
  /-----BEGIN/,
  /\b(?:password|passwd|pwd|passphrase|parola d['’]ordine|parola chiave|api[ _-]?key|chiave api|token|secret|pin|puk|cvv|cvc|otp)\b[^.\n]{0,40}?(?:[:=]|\s(?:è|e')\s)/i,
  /\b(?:password|pin|puk|cvv|cvc|otp)\b.{0,20}\d{3,}/i,
];

const sembraCarta = (testo) => (testo.match(/\d(?:[ -]?\d){12,18}/g) ?? []).some((gruppo) => {
  const cifre = [...gruppo.replace(/\D/g, '')].reverse().map(Number);
  const somma = cifre.reduce((n, c, i) => n + (i % 2 ? (c * 2 > 9 ? c * 2 - 9 : c * 2) : c), 0);
  return somma % 10 === 0;
});

const sembraCodice = (parola) => parola.length >= 32 && /\d/.test(parola) && /[a-z]/i.test(parola) && !parola.includes('://');

/** Meglio un no di troppo: ciò che è in memoria viene mandato alle AI a ogni conversazione nuova. */
export const sembraSegreto = (testo) => SEGNI_DI_SEGRETO.some((r) => r.test(testo)) || testo.split(/\s+/).some(sembraCodice) || sembraCarta(testo);

const no = (testo, codice = 'dati_non_validi') => ({ ok: false, testo, codice });
const valido = (d) => eOggetto(d) && d.versione === 1 && Array.isArray(d.fatti)
  && d.fatti.every((f) => eOggetto(f) && Number.isInteger(f.id) && typeof f.testo === 'string');
/** Quante cose GOLD ha imparato in tutto: ciò che poi dimentica resta nel conto, così il serpente non torna indietro. */
const squameDi = (d) => (Number.isInteger(d.squame) ? Math.max(d.squame, d.fatti.length) : d.fatti.length);

function conFatto(dati, testo, quando) {
  if (dati.fatti.some((f) => f.testo.toLowerCase() === testo.toLowerCase())) return { dati, esito: { ok: true, testo: `Lo sapevo già: ${testo}` } };
  const massimo = 2000; // un file che si legge in un attimo; alle AI ne arrivano comunque pochi per volta
  if (dati.fatti.length >= massimo) return { dati, esito: no(`La memoria è piena: ${massimo} cose al massimo. Prima va tolto qualcosa dalle opzioni.`) };
  const id = 1 + Math.max(0, ...dati.fatti.map((f) => f.id));
  return { dati: { ...dati, squame: squameDi(dati) + 1, fatti: [...dati.fatti, { id, testo, quando }] }, esito: { ok: true, testo: `Me lo ricorderò: ${testo}` } };
}

const SALUTI = String.raw`(?:(?:(?:ehi|hey|ok|ciao),?\s+)?gold,?\s+|per favore,?\s+|puoi\s+|vorrei che\s+)*`;
const DA_RICORDARE = new RegExp(String.raw`^\s*${SALUTI}(?:ricorda(?:t[ie]|rti)?|memorizza(?:re)?|tieni a mente|segnati|non dimenticar(?:e|ti))(?:\s*:|,?\s+che)\s+(.+)$`, 'isu');
/** «sono nato il 5 maggio 1990» non è un appuntamento */
const senzaPassato = (t, anno) => t.replace(/\b\d{1,2}[ /-]\S+[ /-](\d{4})\b/g, (data, suo) => (Number(suo) < anno ? ' ' : data));
const CONGEDO = /[\s,]+(?:per favore|per piacere|grazie(?: mille)?|ok|va bene)$/iu;

/**
 * «ricordati che mia sorella si chiama Anna» → il fatto, con le parole del proprietario; null se non è chiaro, e decide l'AI.
 * Con un giorno o un'ora («ricordati che domani parto») è più probabile che voglia un promemoria.
 */
export function fattoDetto(testo, adesso) {
  const detto = DA_RICORDARE.exec(testo)?.[1].replace(/[\s.!]+$/u, '').replace(CONGEDO, '').replace(/[\s,.!]+$/u, '');
  if (!detto || detto.length > LUNGO || detto.split(/\s+/).length < 2 || /[?\n]/.test(detto) || momentiIn(senzaPassato(semplice(detto), new Date(adesso).getFullYear()), adesso).length) return null;
  return detto[0].toLocaleUpperCase('it') + detto.slice(1);
}

const DOVE = 'L’elenco è in Opzioni, alla voce «Che cosa ricorda di te»: lì puoi togliere quello che vuoi.';
const TUTTO = /^(?:tutt[oaie]|ogni cosa|quello|quel|cio|le cose|la mia|la nostra)\b/;

export function creaMemoria({ nativo, adesso = Date.now, avvisa = console.warn }) {
  const foglio = creaFoglio({ nativo, nome: 'fatti', vuoto: { versione: 1, fatti: [] }, valido, avvisa });
  const elenco = async () => (await foglio.leggi()).fatti;
  const squame = async () => squameDi(await foglio.leggi());
  let cresciuta = () => {};
  async function blocco(scegli) {
    try {
      const fatti = await elenco(), scelti = scegli(fatti);
      if (!scelti.length) return '';
      const tutti = scelti.length === fatti.length ? '' : ` (ne ricordi ${fatti.length}, qui ci sono quelle che servono adesso)`;
      return `<memoria>\nCose che il proprietario ti ha chiesto di ricordare${tutti}:\n${scelti.map((f) => `- ${citato(f.testo)}`).join('\n')}\n</memoria>`;
    } catch (e) {
      avvisa(`Memoria non letta: ${e.message}`);
      return '';
    }
  }
  /** → true se c'era. */
  const togli = (id) => foglio.cambia((dati) => {
    const fatti = dati.fatti.filter((f) => f.id !== id);
    return fatti.length === dati.fatti.length ? { dati, esito: false } : { dati: { ...dati, squame: squameDi(dati), fatti }, esito: true };
  });

  return {
    /** → {ok, testo, codice?}; non lancia. */
    async aggiungi(fatto) {
      const testo = typeof fatto === 'string' ? fatto.replace(/\s+/gu, ' ').trim() : '';
      if (!testo) return no('Non c’è niente da ricordare: scrivi il fatto in una frase.');
      if (testo.length > LUNGO) return no(`È troppo lungo: massimo ${LUNGO} caratteri. Riscrivilo più corto.`);
      if (sembraSegreto(testo)) return no('Non salvo password, PIN, carte o chiavi: la memoria viene mandata alle AI. Tienili in un gestore di password.');
      try {
        let nuove = null;
        const esito = await foglio.cambia((dati) => {
          const fatto_ = conFatto(dati, testo, adesso());
          nuove = fatto_.dati === dati ? null : fatto_.dati.squame;
          return fatto_;
        });
        if (nuove !== null) cresciuta(nuove);
        return esito;
      } catch (e) {
        return no(e.message, e.codice ?? 'interno');
      }
    },
    togli,
    squame,
    /** funzione(squame) a ogni cosa nuova imparata. */
    quandoCresce(funzione) { cresciuta = funzione; },
    /** → [{id, testo, quando}] */
    elenco,
    /** Il blocco da mettere nella prima domanda di una conversazione nuova, '' se non c'è niente. Non lancia: senza memoria si risponde lo stesso. */
    testoPerDomanda: () => blocco((fatti) => essenziali(fatti)),
    /**
     * Il blocco per questa domanda: a inizio conversazione gli essenziali e quelli che c'entrano, poi solo quelli che c'entrano e non sono già nel filo.
     * In una conversazione ne entrano al massimo TANTI: lo spazio serve anche a ciò che ci si dice.
     */
    perQuesta: ({ domanda, filo }) => blocco((fatti) => {
      const vicini = utili(fatti, domanda);
      if (filo === null) {
        const scelti = new Set([...essenziali(fatti), ...vicini]);
        return fatti.filter((f) => scelti.has(f));
      }
      const detto = JSON.stringify(filo), gia = (f) => detto.includes(JSON.stringify(citato(f.testo)).slice(1, -1));
      return fatti.filter(gia).length >= TANTI ? [] : vicini.filter((f) => !gia(f));
    }),
    /** Un ricordo detto con le parole del proprietario. Uno alla volta: se non è chiaro quale, non tocca niente. → {ok, testo, codice?}; non lancia. */
    async dimentica(detto) {
      try {
        const fatti = await elenco();
        if (!fatti.length) return no('Non c’è niente da dimenticare: la memoria è vuota.', 'non_disponibile');
        if (TUTTO.test(semplice(detto))) return no(`Tutto insieme non lo cancello. ${DOVE}`);
        const { una, tante } = ritrova(fatti, detto);
        if (!una) return no(tante ? `Ricordo più di una cosa così: ${tante.slice(0, 5).map((f) => `«${f.testo}»`).join(', ')}. Dimmi quale.` : `Tra le cose che ricordo non trovo questa. ${DOVE}`);
        await togli(una.id);
        return { ok: true, testo: `Dimenticato: ${una.testo}` };
      } catch (e) {
        return no(e.message, e.codice ?? 'interno');
      }
    },
  };
}
