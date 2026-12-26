// La raccolta dei giochi: scheda, codice, versione di prima, record, partite salvate e ultimo errore. Stesse regole del PC.
import { ASSENTE, DATI_NON_VALIDI, Errore } from './comune.js';

const NOME = /^[a-z0-9][a-z0-9-]{0,40}$/, CODICE_MASSIMO = 100_000, NOTIZIA_MASSIMA = 20_000;
const nomeDi = ({ nome } = {}) => {
  if (typeof nome !== 'string' || !NOME.test(nome)) throw new Errore(DATI_NON_VALIDI, 'Nome di gioco non valido.');
  return nome;
};
const codiceDi = ({ codice } = {}) => {
  if (typeof codice !== 'string' || !codice.trim() || codice.length > CODICE_MASSIMO) throw new Errore(DATI_NON_VALIDI, 'Il codice del gioco è vuoto o troppo lungo.');
  return codice;
};
const eOggetto = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const mio = (nome) => `gioco/${nome}`, pronto = (nome) => `pronto/${nome}`;

/** leggiTesto(percorso) legge i file di GOLD (motore e giochi pronti). evento(nome, dati). */
export function creaRaccolta({ deposito, leggiTesto, evento, adesso = Date.now }) {
  let nucleo = null, esempi = null;
  const una = (percorso) => leggiTesto(percorso);
  const ilNucleo = () => (nucleo ??= una('gioco/motore/nucleo.js').catch((e) => { nucleo = null; throw e; }));
  const gliEsempi = () => (esempi ??= una('gioco/esempi/elenco.json').then(JSON.parse).catch((e) => { esempi = null; throw e; }));
  const leggi = (k) => deposito.guarda('testi', (t) => t.leggi(k));
  const cambia = (k, fai) => deposito.cambia('testi', async (t) => {
    const nuovo = fai(await t.leggi(k));
    if (nuovo !== undefined) await t.scrivi(k, nuovo);
    return nuovo;
  });
  const conNucleo = async (codice) => { const n = await ilNucleo(); return { arena: `${n}\n${codice}`, righe: n.split('\n').length }; };

  return Object.freeze({
    /** Per il collaudo: tutto il testo da far girare, e quante righe sono del motore. */
    async prepara(d) {
      const { arena, righe } = await conNucleo(codiceDi(d));
      return { indirizzo: arena, righe };
    },
    async elenco() {
      const voci = await deposito.guarda('testi', async (t) => Promise.all((await t.chiavi(IDBKeyRange.bound('gioco/', 'gioco/\uffff'))).map(async (k) => [k.slice(6), await t.leggi(k)])));
      return voci.sort((a, b) => b[1].quando - a[1].quando).map(([nome, g]) => ({ ...g.scheda, nome, guasto: Boolean(g.guasto), ha_versione_prima: Boolean(g.prima), record: g.record ?? 0 }));
    },
    async esempi() {
      const elenco = await gliEsempi();
      return Promise.all(elenco.map(async (e) => ({ ...e, record: (await leggi(pronto(e.nome)))?.record ?? 0 })));
    },
    async leggi(d) {
      const nome = nomeDi(d), g = await leggi(mio(nome));
      if (!g) throw new Errore(ASSENTE, 'Questo gioco non c’è più.');
      return { nome, scheda: g.scheda, codice: g.codice, guasto: g.guasto ?? null };
    },
    async salva(d) {
      const nome = nomeDi(d), codice = codiceDi(d), { scheda } = d;
      if (!eOggetto(scheda)) throw new Errore(DATI_NON_VALIDI, 'La scheda del gioco non è valida.');
      await cambia(mio(nome), (g) => {
        const tieni = d.tieniPrima === true && g?.prima;
        const prima = g && g.codice !== codice && !tieni ? { codice: g.codice, scheda: g.scheda } : g?.prima ?? null;
        return { ...g, codice, prima, scheda: { ...scheda, nato: g ? g.scheda.nato ?? 0 : adesso() }, guasto: null, quando: adesso() };
      });
    },
    /** Scambia la versione di adesso con quella di prima: rifarlo riporta tutto com'era. */
    async ripristina(d) {
      await cambia(mio(nomeDi(d)), (g) => {
        if (!g?.prima) throw new Errore(ASSENTE, 'Non c’è una versione precedente.');
        return { ...g, codice: g.prima.codice, scheda: g.prima.scheda, prima: { codice: g.codice, scheda: g.scheda }, guasto: null, quando: adesso() };
      });
    },
    async elimina(d) {
      const nome = nomeDi(d);
      await deposito.cambia('testi', (t) => t.togli(mio(nome)));
    },
    /** Ciò che serve alla cornice per far partire un gioco. */
    async apri(d) {
      const nome = nomeDi(d), esempio = d.esempio === true;
      const g = await leggi(esempio ? pronto(nome) : mio(nome));
      const scheda = esempio ? (await gliEsempi()).find((e) => e.nome === nome) : g?.scheda;
      if (!scheda) throw new Errore(ASSENTE, 'Questo gioco non c’è più.');
      const { arena, righe } = await conNucleo(esempio ? await una(`gioco/esempi/${nome}.js`) : g.codice);
      return { nome, esempio, nato: esempio ? 0 : scheda.nato ?? 0, titolo: String(scheda.titolo || nome), arena, dati: { nome, righe, esempio, scheda, ricordi: g?.ricordi ?? null } };
    },
    /** Un gioco aperto racconta un record, un guasto o la partita da ritrovare. */
    async notizia({ nome, esempio, nato }, che, testo) {
      if (!['record', 'guasto', 'ricordi'].includes(che) || typeof testo !== 'string' || testo.length > NOTIZIA_MASSIMA) return;
      let guasto = null;
      if (che === 'record' && !/^\d{1,10}$/.test(testo)) return;
      if (che === 'guasto') {
        if (esempio) return;
        try { guasto = JSON.parse(testo); } catch { return; }
        if (!eOggetto(guasto)) return;
      }
      const cambiato = await cambia(esempio ? pronto(nome) : mio(nome), (g) => {
        if (!esempio && (!g || (g.scheda.nato ?? 0) !== nato)) return undefined; // eliminato, o sostituito da uno nuovo con lo stesso nome
        if (che === 'ricordi') return { ...g, ricordi: testo };
        if (che === 'guasto') return { ...g, guasto };
        return Number(testo) > (g?.record ?? 0) ? { ...g, record: Number(testo) } : undefined;
      });
      if (cambiato && che !== 'ricordi') evento('giochi', { nome, esempio, che });
    },
  });
}
