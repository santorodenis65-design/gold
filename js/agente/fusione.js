// Fusione: Claude e ChatGPT scrivono insieme una bozza ciascuno, poi una delle due scrive la risposta finale.
import { applica } from '../ui/parti.js';
import { citato, primaBozza, spegniLink, unione } from './istruzioni.js';
import { comeSpesa } from './spesa.js';
import { STRUMENTI } from './strumenti.js';

const NOMI = Object.freeze({ claude: 'Claude', chatgpt: 'ChatGPT' });
const CHI = Object.freeze(['claude', 'chatgpt']); // il primo che può è chi unisce
const ALTRO = Object.freeze({ claude: 'chatgpt', chatgpt: 'claude' });
const TETTO = 2; // dollari per tutta la risposta
const PARTE = 0.25; // quanto ne può usare ogni bozza, e quanto resta sempre a chi unisce
const FONTI_MASSIME = 20;
const CON_TESTO = new Set(['fatta', 'tagliata', 'spesa', 'troppi_passi']); // finali che lasciano una risposta utile
const BASTA = new Set(['spesa', 'troppi_passi']); // qui insistere con l'altra AI costerebbe e basta
const LETTURE = new Set(STRUMENTI.filter((s) => s.sola_lettura).map((s) => s.nome));

export const AVVISI = Object.freeze({
  interno: 'Qualcosa non ha funzionato dentro GOLD. Riprova, oppure apri una conversazione nuova.',
  fermata: 'Hai fermato la risposta.',
});
// il codice è "rifiutato" perché per i fornitori non è un guasto da contare: l'azione aspetta e basta
const NON_ORA = Object.freeze({ ok: false, codice: 'rifiutato', testo: 'Non ora: scrivi la tua proposta, l’azione la decide la risposta finale.' });

const ACCAPO = '\n\n';
const breve = (testo, massimo) => (testo.length > massimo ? `${testo.slice(0, massimo).toWellFormed()}…` : testo);
const testoDi = (parti) => parti.filter((p) => p.tipo === 'testo').map((p) => p.testo).join(ACCAPO).trim();
const fontiDi = (parti) => parti.filter((p) => p.tipo === 'fonte').map(({ titolo, url, citato: frase }) => ({ titolo, url, citato: frase }));

/**
 * Una domanda a un fornitore, senza sorprese: non lancia mai e aggiunge `visto`:
 * true se il filo reso contiene ciò che gli abbiamo mandato (o l'ha tolto apposta), false se non è nemmeno partito.
 */
export async function chiedi(fornitore, { filo, salva, su, ...altro }, avvisa = console.warn) {
  let cominciata = false;
  let ultimo = filo;
  try {
    const r = await fornitore.rispondi({
      ...altro, filo,
      salva: async (f) => { await salva(f); ultimo = f; },
      su: (e) => { cominciata ||= e.tipo === 'inizio'; su(e); },
    });
    return { ...r, testo: String(r.testo ?? ''), visto: r.filo === null ? cominciata : r.filo !== filo };
  } catch (e) {
    avvisa(`Guasto imprevisto di ${fornitore?.nome}: ${e?.stack ?? e}`);
    return { filo: ultimo, visto: ultimo !== filo, motivo: 'guasto', avviso: AVVISI.interno, testo: '', usd: 0, gettoni: 0, web: false, modello: null };
  }
}

const conDomanda = (nuovi, cambia) => nuovi.with(-1, { ...nuovi.at(-1), testo: cambia(nuovi.at(-1).testo) });

function daUnire(chi, bozza, fatte) {
  const fonti = bozza.fonti.slice(0, FONTI_MASSIME).map((f) => `- ${f.titolo || 'Fonte'}: ${f.url}`);
  const testo = [bozza.testo, ...(fonti.length ? [`Fonti:\n${fonti.join('\n')}`] : [])].join(ACCAPO);
  const elenco = fatte.map((f) => `- ${citato(`${f.nome} ${breve(JSON.stringify(f.argomenti ?? {}), 300)} → ${f.stato === 'in_corso' ? 'interrotta, non si sa se è riuscita' : breve(f.testo ?? '', 300)}`)}`);
  const gia = elenco.length ? `\n<fusione>\nAzioni già fatte per questa domanda, da non ripetere:\n${spegniLink(elenco.join('\n'))}\n</fusione>` : '';
  return `${unione(NOMI[chi], testo)}${gia}`;
}

/** La spesa di tutta la Fusione: una voce per ogni giro. Un prezzo sconosciuto rende sconosciuto il totale, ma per il tetto vale la stima. */
function creaConto(su) {
  const vivi = new Map();
  const metti = (giro, { usd = null, stima = 0 }) => { vivi.set(giro, { usd, stima: usd ?? stima }); };
  const totale = () => [...vivi.values()].reduce((a, { usd }) => (a === null || usd === null ? null : a + usd), 0);
  return {
    segna(giro, spesa) {
      metti(giro, spesa);
      su({ tipo: 'uso', da: 'fusione', usd: totale() });
    },
    chiudi: metti,
    totale,
    stimato: () => [...vivi.values()].reduce((a, { stima }) => a + stima, 0),
  };
}

const comeChiave = ({ nome, argomenti }) => JSON.stringify([nome, Object.entries(argomenti ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))]);

/** Se chi unisce cade dopo un'azione riuscita, l'altra AI ricomincia da capo: la stessa azione non deve partire due volte. */
function creaUnaVolta(usa) {
  let prima = new Map(); // azioni riuscite nei giri già chiusi; dentro lo stesso giro ripetere può essere voluto
  let adesso = new Map();
  return {
    giroChiuso() { prima = new Map([...prima, ...adesso]); adesso = new Map(); },
    async usa(chiamata) {
      const chiave = comeChiave(chiamata);
      if (prima.has(chiave)) return { ok: true, testo: `Già fatto poco fa per questa stessa domanda, non l’ho ripetuto: ${prima.get(chiave)}` };
      const esito = await usa(chiamata);
      if (esito?.ok && !LETTURE.has(chiamata.nome)) adesso.set(chiave, esito.testo);
      return esito;
    },
  };
}

/**
 * fili: {claude, chatgpt}; nuovi: {claude: […], chatgpt: […]} nella forma dei fornitori; opzioni(chi) → opzioni del fornitore;
 * salva(chi, filo); mancano: {chi: 'perché'} per chi si sa già che non può rispondere.
 * Eventi: da 'claude' e 'chatgpt' le bozze (chiuse da un evento 'fine'), da 'fusione' la risposta finale.
 * → { motivo, avviso, testo, usd, web, modello, autore (chi ha scritto il testo finale, o null), bozze, spese, fili: {chi: {filo, visto}} }. Non lancia.
 */
export async function fondi({ fornitori, fili, nuovi, opzioni, usa, salva, segnale, su, mancano = {}, spesaMassima = TETTO, avvisa = console.warn }) {
  const conto = creaConto(su);
  const stato = Object.fromEntries(CHI.map((c) => [c, { filo: fili[c], visto: false }]));
  const spese = [];
  let web = false;

  /** Un giro di una delle due: aggiorna filo, spesa e web. */
  async function giro(chi, nome, { domande, tetto, usa: conUsa, ascolta }) {
    const r = await chiedi(fornitori[chi], {
      filo: stato[chi].filo, nuovi: domande, opzioni: { ...opzioni(chi), spesaMassima: tetto }, usa: conUsa, segnale,
      salva: (filo) => salva(chi, filo),
      su: (e) => { if (e.tipo === 'uso') conto.segna(`${chi}.${nome}`, { usd: e.usd ?? null }); else ascolta(e); },
    }, avvisa);
    stato[chi] = { filo: r.filo, visto: stato[chi].visto || r.visto };
    conto.chiudi(`${chi}.${nome}`, r);
    spese.push(comeSpesa(chi, r));
    web ||= r.web === true;
    return r;
  }
  const finale = (e) => su({ ...e, da: 'fusione' });
  const rendi = (parte) => ({ avviso: null, testo: '', modello: null, autore: null, ...parte, usd: conto.totale(), web, spese, fili: stato });
  const fermata = (r) => segnale?.aborted || r?.motivo === 'fermata';

  // ---- primo giro ----

  async function scriviBozza(chi) {
    let parti = [];
    let rimandate = false;
    const r = await giro(chi, 'bozza', {
      domande: conDomanda(nuovi[chi], (testo) => `${primaBozza(NOMI[ALTRO[chi]])}${ACCAPO}${testo}`), tetto: spesaMassima * PARTE,
      usa: (x) => {
        if (LETTURE.has(x.nome)) return usa(x);
        rimandate = true;
        return Promise.resolve(NON_ORA);
      },
      ascolta: (e) => { parti = applica(parti, e); su({ ...e, da: chi }); },
    });
    const buona = CON_TESTO.has(r.motivo) && r.testo.trim() !== '';
    su({ tipo: 'fine', da: chi, motivo: buona ? r.motivo : 'guasto' });
    const bozza = { da: chi, modello: r.modello, testo: buona ? r.testo : testoDi(parti) || r.testo, fonti: fontiDi(parti), stato: buona ? 'pronta' : 'guasta' };
    return { ...r, buona, rimandate, bozza };
  }

  /** La bozza di una delle due diventa la risposta. */
  function comeRisposta({ bozza, rimandate, motivo, avviso }, frasi, altro = {}) {
    finale({ tipo: 'inizio', modello: bozza.modello });
    finale({ tipo: 'testo', testo: bozza.testo });
    bozza.fonti.forEach((f) => finale({ tipo: 'fonte', ...f }));
    const nonFatte = rimandate ? `Le azioni sul telefono non sono partite: se le vuoi, scegli ${NOMI[bozza.da]} da solo e chiedile di nuovo.` : null;
    return rendi({ motivo, autore: bozza.da, modello: bozza.modello, testo: bozza.testo, ...altro, avviso: [...frasi, avviso, nonFatte].filter(Boolean).join(' ') || null });
  }

  function senzaUnione(esiti) {
    const pronta = CHI.map((c) => esiti[c]).find((e) => e.buona);
    if (pronta) {
      const altro = esiti[ALTRO[pronta.bozza.da]];
      const nome = NOMI[pronta.bozza.da];
      if (fermata(altro)) return comeRisposta(pronta, [`Hai fermato la Fusione prima della fine: questa è la risposta di ${nome}.`], { motivo: 'fermata' });
      return comeRisposta(pronta, [`Ha risposto solo ${nome}. ${NOMI[altro.bozza.da]}: ${altro.avviso}`]);
    }
    if (CHI.some((c) => fermata(esiti[c]))) return rendi({ motivo: 'fermata', avviso: AVVISI.fermata });
    const motivo = CHI.every((c) => esiti[c].motivo === 'rifiutata') ? 'rifiutata' : 'guasto';
    return rendi({ motivo, avviso: `Non ha risposto nessuna delle due. ${CHI.map((c) => `${NOMI[c]}: ${esiti[c].avviso}`).join(' ')}` });
  }

  // ---- secondo giro ----

  async function unisci(esiti) {
    const unaVolta = creaUnaVolta(usa);
    let fatte = [];
    for (const chi of CHI) {
      let parti = [];
      const altro = ALTRO[chi];
      const r = await giro(chi, 'finale', {
        domande: [{ chi: 'utente', testo: daUnire(altro, esiti[altro].bozza, fatte) }], tetto: Math.max(spesaMassima - conto.stimato(), spesaMassima * PARTE), usa: unaVolta.usa,
        ascolta: (e) => {
          parti = applica(parti, e);
          // le fonti si mostrano solo se la risposta resta: in mezzo impedirebbero di togliere un testo a metà
          finale(e.tipo === 'fonte' ? { tipo: 'lavoro', testo: 'Leggo quello che ho trovato', web: true } : e);
        },
      });
      if (fermata(r) || (CON_TESTO.has(r.motivo) && r.testo.trim())) {
        // i link trovati nelle bozze restano sotto la risposta anche se chi unisce non li ha ripetuti
        if (testoDi(parti)) [...fontiDi(parti), ...CHI.flatMap((c) => esiti[c].bozza.fonti)].forEach((f) => finale({ tipo: 'fonte', ...f }));
        return rendi({ motivo: r.motivo, avviso: r.avviso, testo: r.testo, modello: r.modello, autore: chi });
      }
      fatte = [...fatte, ...parti.filter((p) => p.tipo === 'strumento')];
      unaVolta.giroChiuso();
      finale({ tipo: 'butta' });
      if (BASTA.has(r.motivo)) return comeRisposta(esiti[chi], [`Non sono riuscito a unire le due risposte: questa è quella di ${NOMI[chi]}.`, r.avviso], { motivo: r.motivo });
      if (chi === CHI[0]) finale({ tipo: 'avviso', testo: `${NOMI[chi]} si è interrotto mentre univa le due risposte: continua ${NOMI[altro]}.` });
    }
    return comeRisposta(esiti[CHI[0]], [`Non sono riuscito a unire le due risposte: questa è quella di ${NOMI[CHI[0]]}.`]);
  }

  // ---- una sola disponibile fin dall'inizio ----

  async function daSola(chi) {
    const r = await giro(chi, 'finale', { domande: nuovi[chi], tetto: spesaMassima, usa, ascolta: finale });
    return rendi({ motivo: r.motivo, avviso: [`Ha risposto solo ${NOMI[chi]}. ${mancano[ALTRO[chi]]}`, r.avviso].filter(Boolean).join(' '),
      testo: r.testo, modello: r.modello, autore: chi, bozze: [] });
  }

  const presenti = CHI.filter((c) => !Object.hasOwn(mancano, c));
  if (!presenti.length) return rendi({ motivo: 'guasto', avviso: Object.values(mancano).join(' '), bozze: [] });
  if (presenti.length === 1) return daSola(presenti[0]);
  const fatti = await Promise.all(CHI.map(scriviBozza));
  const esiti = Object.fromEntries(fatti.map((e) => [e.bozza.da, e]));
  const insieme = !segnale?.aborted && fatti.every((e) => e.buona);
  return { ...await (insieme ? unisci(esiti) : senzaUnione(esiti)), bozze: fatti.map((e) => e.bozza) };
}
