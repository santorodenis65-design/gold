// La catena che crea un gioco: AI grande, due correzioni, una ripartenza, AI piccola con i modelli, nessuna AI.
// A ogni gradino giudicano i robot. Un gioco esce sempre, tranne se il proprietario annulla.
import { cambioChiaro, conPezziChiari } from './cambi.js';
import { comeRichiesta, misureDette } from './misure-dette.js';
import { senzaNome, titoloDetto } from './nome-detto.js';
import { novitaPer } from './novita.js';
import { daParole, giaAlMassimo, ritocca, senzaTitolo } from './parole.js';
import { ESEMPIO, VERSIONE_API, daCapo, domanda, estraiCodice, istruzioni, riparazione } from './richiesta.js';
import { domandaScheda, estraiScheda } from './righe.js';
import { VOCI, cambiaScheda, componi, interpreta } from './scheda.js';
import { perIntero } from './sms.js';
import { TITOLO_MASSIMO, ideaPer, istruzioniPer, titoliPer, titoloNostro } from './testi.js';

const META_ESEMPIO = { title: "PIOGGIA D'ORO", how: 'Trascina il carrello, evita le bombe', controls: ['drag'] };
const CORREZIONI = 2, PEZZI_MASSIMI = 32000;
const RISPOSTA_INUTILE = new Set(['guasto', 'rifiutata', 'spesa', 'fermata', 'troppi_passi']);

/** «TRASCINA IL GATTO» → «Trascina il gatto»; il resto resta com'è. */
const discorsivo = (t) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(), b = s === s.toUpperCase() ? s.toLowerCase() : s; return b.charAt(0).toUpperCase() + b.slice(1); };
const breve = (t, n) => (t.length > n ? `${t.slice(0, n - 1).toWellFormed().trimEnd()}…` : t);
const ULTIMO = ' Ultimo cambio: ', conPunto = (t) => (/[.!?…]$/.test(t) ? t : `${t}.`);
const semplice = (s) => interpreta({ ...s, variante: 'nessuna', quando: 'mai', allora: 'niente', velocita: Math.min(3, s.velocita), densita: Math.min(3, s.densita) });
const uguali = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Un titolo che non c'è ancora: quello della scheda, un altro altrettanto adatto se l'ha fatto GOLD, e solo alla fine un numero. */
function titoloLibero(s, presenti) {
  const usati = new Set(presenti.map((t) => String(t).toUpperCase())), libero = [s.titolo, ...(s.meccanica && titoloNostro(s) ? titoliPer(s) : [])].find((t) => !usati.has(t));
  for (let k = 2; ; k++) { const t = libero ?? `${s.titolo.slice(0, TITOLO_MASSIMO - 1 - String(k).length).trimEnd()} ${k}`; if (!usati.has(t)) return t; }
}
/** Le misure che vale la pena conservare: senza immagini e senza elenchi lunghi. */
function misureBrevi(misure) {
  const { immagine, stato, scontri, tag, ...resto } = misure ?? {};
  return resto;
}

/** Una risposta di un'AI, qualunque forma abbia: testo semplice oppure { testo, motivo, avviso, modello }. */
function leggiRisposta(r) {
  const o = r !== null && typeof r === 'object' ? r : { testo: r };
  return { testo: typeof o.testo === 'string' ? o.testo : '', motivo: o.motivo ?? 'fatta', avviso: typeof o.avviso === 'string' ? o.avviso : '', modello: typeof o.modello === 'string' ? o.modello : null };
}

/**
 * dati: { richiesta, modo: 'grande'|'piccola'|'senza', difficolta, comandi, daModificare: { codice, scheda, guasto } | null, titoliPresenti: quelli degli altri giochi,
 *   ripara: true per rimettere a posto daModificare senza cambiarlo }
 * strumenti:
 *   chiediCodice({ istruzioni, messaggi, massimo, passo, segnale }) → testo oppure { testo, motivo, avviso, modello }   (al massimo 4 volte)
 *   chiediScheda({ istruzioni, messaggi, grammatica, temperatura, massimo, segnale }) → come sopra                      (al massimo 1 volta)
 *   collauda(codice, { segnale, su }) → il risultato di collaudo.js; se rifiuta vuol dire che i robot non partono
 *   sorgenti(percorso) → testo di un file di giochi/, per esempio 'motore/API.md' o 'modelli/pila.js'
 *   disegna: quella di emoji.js, per avere una figura di ogni cosa
 *   seme, data, avviso({ passo, testo }), segnale
 * Rende { codice, scheda, collaudo, percorso: [{ passo, esito, errori? }], cambiato, novita: che cosa è cambiato in un gioco dei modelli, o null,
 *   perche: se non è cambiato, il motivo a parole oppure '' }.
 * Rifiuta solo se annullata (AbortError).
 */
export async function creaGioco(dati, strumenti) {
  const { richiesta: grezza = '', modo = 'grande', difficolta = 'normale', comandi = null, daModificare = null, ripara = false } = dati;
  const { chiediCodice, chiediScheda, collauda, sorgenti, disegna = null, seme = 1, data = null, avviso = () => {}, segnale } = strumenti;
  const intera = typeof grezza === 'string' ? perIntero(grezza) : '', richiesta = daModificare && !ripara ? comeRichiesta(misureDette(intera)) : intera, titoliPresenti = Array.isArray(dati.titoliPresenti) ? dati.titoliPresenti : [];
  const percorso = [], scelte = daModificare?.scheda?.scelte ? interpreta(daModificare.scheda.scelte) : null;
  let provati = 0, bocciato = false, immutato = false;
  const segna = (passo, esito, errori) => percorso.push({ passo, esito, ...(errori ? { errori: [...new Set(errori.map((e) => e.codice))] } : {}) });

  /** Aspetta, ma smette subito se il proprietario annulla. */
  async function attendi(fai) {
    segnale?.throwIfAborted();
    let via;
    try {
      const esito = await Promise.race([Promise.resolve().then(fai), ...(segnale ? [new Promise((_, no) => { via = () => no(segnale.reason); segnale.addEventListener('abort', via, { once: true }); })] : [])]);
      segnale?.throwIfAborted();
      return esito;
    } catch (e) { segnale?.throwIfAborted(); throw e; } finally { if (via) segnale.removeEventListener('abort', via); }
  }
  /** null se i robot non partono: non è colpa del gioco. */
  async function prova(codice) {
    const passo = `prova-${++provati}`;
    let ultimo = 0;
    avviso({ passo, testo: 'I robot provano il gioco' });
    const su = (f) => { const p = Math.floor(f * 10) * 10; if (p > ultimo && p < 100) { ultimo = p; avviso({ passo, testo: `I robot provano il gioco: ${p}%` }); } };
    try { return await attendi(() => collauda(codice, { segnale, su })); } catch (e) {
      segnale?.throwIfAborted();
      avviso({ passo, testo: `Non riesco a far provare il gioco. ${e.message ?? ''}`.trim() });
      return null;
    }
  }
  function fatto(codice, collaudo, autore, scheda, meta = collaudo?.meta) {
    const vecchia = daModificare?.scheda ?? {}, titolo = meta?.title ?? scheda?.titolo ?? vecchia.titolo ?? 'GIOCO';
    /** Di un gioco scritto da un'AI si conosce solo ciò che è stato chiesto: la prima richiesta e l'ultimo cambio. */
    const chiesto = () => {
      const prima = String(vecchia.descrizione ?? '').split(ULTIMO)[0].trim(), detto = conPunto(breve(intera.replace(/\s+/g, ' ').trim(), 90));
      return prima ? `${conPunto(prima)}${ripara || detto === '.' ? '' : `${ULTIMO}${detto}`}` : breve(discorsivo(intera), 140) || 'Un gioco fatto da GOLD.';
    };
    return { codice, collaudo, percorso, cambiato: true, novita: scelte && scheda ? novitaPer(scelte, scheda, senzaNome(richiesta)) : null, scheda: {
      titolo: scheda || titolo === vecchia.titolo ? titolo : titoloLibero({ titolo }, titoliPresenti),
      descrizione: scheda ? ideaPer(scheda) : chiesto(),
      comandi: discorsivo(meta?.how ?? (scheda ? istruzioniPer(scheda) : '')), controlli: meta?.controls ? [...meta.controls] : [], richiesta: (!ripara && breve(intera.trim(), 4000)) || vecchia.richiesta || '', autore,
      taratura: collaudo?.taratura ?? null, misure: misureBrevi(collaudo?.misure), api: VERSIONE_API, creato: data, ...(scheda ? { scelte: scheda } : {}),
    } };
  }

  // ---- AI grande ----
  async function chiedi(funzione, passo, domandaIntera) {
    try {
      const r = leggiRisposta(await attendi(() => funzione({ ...domandaIntera, segnale })));
      if (!RISPOSTA_INUTILE.has(r.motivo)) return r;
      avviso({ passo: `${passo}-ko`, testo: r.avviso || 'L’AI non ha risposto.' });
    } catch (e) {
      segnale?.throwIfAborted();
      avviso({ passo: `${passo}-ko`, testo: e.message || 'L’AI non ha risposto.' });
    }
    segna(passo, 'non_disponibile');
    return null;
  }
  async function conAiGrande() {
    let fissa;
    try { const api = await attendi(() => sorgenti('motore/API.md')); fissa = istruzioni({ api }); } catch { segnale?.throwIfAborted(); segna('grande', 'non_disponibile'); return null; }
    const voluto = { richiesta: intera, comandi, difficolta, titoliPresenti: daModificare ? [] : titoliPresenti, daModificare }, sbagli = [];
    for (const [giro, correzioni] of [['grande', CORREZIONI], ['da_capo', 0]]) {
      avviso({ passo: giro, testo: daModificare ? (giro === 'da_capo' ? 'Riprovo partendo dal gioco com’era' : 'L’AI cambia il gioco') : giro === 'da_capo' ? 'Ricomincio da capo, con un gioco più semplice' : 'L’AI scrive il gioco' });
      let messaggi = [{ ruolo: 'utente', testo: giro === 'grande' ? domanda(voluto) : daCapo(voluto, sbagli) }];
      for (let k = 0; k <= correzioni; k++) {
        const passo = k ? 'riparazione' : giro, r = await chiedi(chiediCodice, passo, { istruzioni: fissa, messaggi, massimo: PEZZI_MASSIMI, passo });
        if (!r) return null;
        const codice = r.motivo === 'tagliata' ? null : estraiCodice(r.testo);
        if (!codice) { segna(passo, 'senza_codice'); sbagli.push({ codice: 'SENZA_CODICE' }); break; }
        const uguale = codice.trim() === daModificare?.codice?.trim();
        if (uguale && !ripara) { segna(passo, 'uguale'); immutato = true; return null; }
        const collaudo = await prova(codice);
        if (!collaudo) { segna(passo, 'non_provato'); return null; }
        if (collaudo.ok) {
          segna(passo, 'riuscito');
          return uguale ? { codice: daModificare.codice, scheda: daModificare.scheda, collaudo, percorso, cambiato: true, novita: null } : fatto(codice, collaudo, { modo: 'grande', modello: r.modello });   // il guasto non c'è più: resta tutto com'è
        }
        segna(passo, 'errori', collaudo.errori); sbagli.push(...collaudo.errori); bocciato = true;
        if (k < correzioni) avviso({ passo: `correggo-${k + 1}`, testo: `${collaudo.errori[0]?.messaggio ?? 'Il gioco non va ancora bene.'} L’AI lo corregge` });
        messaggi = [...messaggi, { ruolo: 'assistente', testo: r.testo }, { ruolo: 'utente', testo: riparazione(collaudo.rapporto) }];
      }
    }
    return null;
  }

  // ---- modelli pronti ----
  /** Compone e prova le schede in ordine; la prima che passa è il gioco. */
  async function conModelli(schede, passo, modello) {
    for (const s of schede) {
      let codice;
      try { codice = componi(s, { comune: await attendi(() => sorgenti('modelli/comune.js')), modello: await attendi(() => sorgenti(`modelli/${s.meccanica}.js`)) }, { disegna }); } catch { segnale?.throwIfAborted(); segna(passo, 'non_disponibile'); continue; }
      const collaudo = await prova(codice), autore = { modo: passo, modello, meccanica: s.meccanica };
      if (!collaudo) { segna(passo, 'non_provato'); return fatto(codice, null, autore, s); }   // i modelli sono già stati provati uno per uno
      if (collaudo.ok) { segna(passo, 'riuscito'); return fatto(codice, collaudo, autore, s); }
      segna(passo, 'errori', collaudo.errori); bocciato = true;
    }
    return null;
  }
  const dallePiuFedeli = (s) => { const facile = semplice(s); return uguali(s, facile) ? [s] : [s, facile]; };
  const libera = (s) => ({ ...s, titolo: titoloLibero(s, titoliPresenti) });
  /** Un cambio che non passa si riprova più leggero, ma solo se resta tutto ciò che è stato chiesto. Un titolo che cambia non deve essere già di un altro gioco. */
  function versioniDelCambio(s) {
    const voluta = s.titolo === scelte.titolo ? s : libera(s), chiesti = Object.fromEntries(Object.entries(voluta).filter(([k, v]) => !uguali(v, scelte[k])));
    const leggera = interpreta({ ...semplice(voluta), ...chiesti });
    return uguali(voluta, leggera) ? [voluta] : [voluta, leggera];
  }
  async function conAiPiccola() {
    avviso({ passo: 'piccola', testo: `L’AI del telefono ${scelte ? 'cambia' : 'inventa'} il gioco: ci vuole qualche secondo` });
    const r = await chiedi(chiediScheda, 'piccola', domandaScheda({ richiesta: scelte ? senzaNome(richiesta) : senzaTitolo(richiesta), difficolta, scelte }));   // il nome non è una richiesta: «Torre del Drago» non vuole una torre
    if (!r) return null;
    const campi = estraiScheda(r.testo);
    if (!campi) { segna('piccola', 'senza_codice'); return null; }
    if (!scelte) return conModelli(dallePiuFedeli(libera(daParole(richiesta, seme, { difficolta, noti: campi }))), 'piccola', r.modello);
    const s = conPezziChiari(scelte, cambiaScheda(scelte, { ...campi, titolo: titoloDetto(richiesta) }), richiesta, seme);
    return uguali(s, scelte) ? null : conModelli(versioniDelCambio(s), 'piccola', r.modello);
  }
  async function senzaAi(parole) {
    avviso({ passo: 'senza', testo: scelte ? 'Cambio il gioco con le tue parole' : 'Monto un gioco con i modelli pronti e le tue parole' });
    if (scelte) return uguali(parole, scelte) ? null : conModelli(versioniDelCambio(parole), 'senza', null);
    const altri = VOCI.meccanica.filter((m) => m !== parole.meccanica).map((meccanica) => libera(cambiaScheda(semplice(parole), { meccanica })));
    return conModelli([...dallePiuFedeli(libera(parole)), ...altri], 'senza', null);
  }

  segnale?.throwIfAborted();
  let rimontato = null;
  if (ripara && scelte) {   // un guasto non si ripara cambiando il gioco: si rimonta uguale con i modelli di adesso, gratis, e giudicano i robot
    avviso({ passo: 'rimonto', testo: 'Rimonto il gioco com’era' });
    rimontato = await conModelli([scelte], 'senza', null);
    if (rimontato && rimontato.codice.trim() !== daModificare.codice?.trim()) return rimontato;
  }
  if (modo === 'grande' && chiediCodice) { const r = await conAiGrande(); if (r) return r; }
  if (rimontato) return rimontato;
  // un gioco scritto da un'AI non si può cambiare con i modelli: ne verrebbe un altro
  const limite = scelte && !ripara ? giaAlMassimo(scelte, richiesta) : '';
  if ((!daModificare || (scelte && !ripara)) && !limite) {
    const chiaro = scelte && cambioChiaro(scelte, richiesta, seme);
    if (modo !== 'senza' && chiediScheda && !chiaro) { const r = await conAiPiccola(); if (r) return r; }   // un cambio capito parola per parola si fa subito: l'AI farebbe solo aspettare
    const r = await senzaAi(chiaro || (scelte ? ritocca(scelte, richiesta, seme) : daParole(richiesta, seme, { difficolta })));
    if (r) return r;
  }
  if (daModificare) {
    segna('prima', 'uguale');
    avviso({ passo: 'prima', testo: 'Non sono riuscito a cambiarlo: il gioco resta com’era.' });
    const perche = limite || (immutato ? 'L’AI ha riscritto il gioco uguale: prova a dirlo con altre parole.' : !bocciato ? '' : ripara ? 'I robot lo bocciano ancora: puoi eliminarlo e chiedermene uno nuovo.' : 'Con quel cambio non superava la prova dei robot.');
    return { codice: daModificare.codice, scheda: daModificare.scheda, collaudo: null, percorso, cambiato: false, novita: null, perche };
  }
  segna('riserva', 'non_provato');
  avviso({ passo: 'riserva', testo: 'Non ci sono riuscito: ti lascio un gioco già pronto.' });
  return fatto(ESEMPIO, null, { modo: 'riserva', modello: null }, null, { ...META_ESEMPIO, title: titoloLibero({ titolo: META_ESEMPIO.title }, titoliPresenti) });
}
