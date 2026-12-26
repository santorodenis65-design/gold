// Le voci di un gioco che nasce: come la fabbrica parla con le AI, quanto si spende, che cosa si vede intanto, che cosa è andato storto.
import { comeSpesa } from './spesa.js';

const SPAZIO = 64_000; // gettoni di una risposta, ragionamento compreso: un gioco tagliato a metà non serve
const OGNI_RIGHE = 20;
const NON_VA = new Set(['guasto', 'rifiutata', 'vuota']);

/**
 * Le due funzioni che la fabbrica usa per parlare con le AI, con il conto della spesa e i passi da mostrare.
 * guasti() → { grande, telefono }: perché un'AI non ha aiutato, '' se nessuno gliel'ha chiesto o se è andata bene. avvisi(): ciò che il motore ha detto, una volta sola.
 */
export function creaVoci({ fornitori, spesa, modelli, avvisa }, { grandi, scheda }, { ferma, avviso, tetto }) {
  let conto = { usd: 0, stima: 0 }; // usd null se il prezzo di un modello non si conosce: per il tetto vale la stima
  let passo = { passo: 'inizio', testo: '' };
  let guasti = { grande: '', telefono: '' };
  const avvisi = new Set();
  const mostra = (p) => { avviso?.(p); };

  function ascolta() {
    let righe = 0;
    let dette = 0;
    return (e) => {
      if (e.tipo === 'lavoro') mostra({ passo: passo.passo, testo: e.testo });
      if (e.tipo === 'avviso') avvisi.add(e.testo);
      if (e.tipo === 'butta') { righe = 0; dette = 0; }
      if (e.tipo !== 'testo') return;
      righe += e.testo.split('\n').length - 1;
      if (righe - dette < OGNI_RIGHE) return;
      dette = righe;
      mostra({ passo: passo.passo, testo: `${passo.testo}: ${righe} righe` });
    };
  }
  async function chiama(chi, richiesta) {
    const r = await fornitori[chi].scrivi({ ...richiesta, su: ascolta() });
    conto = { usd: conto.usd === null || r.usd === null ? null : conto.usd + (r.usd ?? 0), stima: conto.stima + (r.usd ?? r.stima ?? 0) };
    if (r.motivo === 'fermata') ferma(); // lo stop può arrivare anche dall'avviso di Android, senza passare dal segnale
    if (chi !== 'telefono' && r.usd !== 0) {
      await Promise.resolve(spesa?.aggiungi(comeSpesa(chi, r))).catch((e) => avvisa(`Spesa non segnata: ${e.message}`));
    }
    return r;
  }
  async function chiediCodice({ istruzioni, messaggi, massimo = 0, passo: quale, segnale }) {
    if (conto.stima >= tetto) {
      guasti = { ...guasti, grande: 'Questo gioco ha già raggiunto la spesa massima.' };
      return { testo: '', motivo: 'spesa', avviso: guasti.grande };
    }
    // chi non ha scritto vede meglio gli sbagli: in Fusione Claude scrive e ChatGPT corregge
    const ordine = quale === 'riparazione' ? grandi.toReversed() : grandi;
    let r;
    for (const chi of ordine) {
      const modello = modelli()?.[chi];
      r = await chiama(chi, { istruzioni, messaggi, massimo: Math.max(massimo, SPAZIO), segnale, ...(modello ? { modello } : {}) });
      if (!NON_VA.has(r.motivo) || segnale?.aborted) break;
      guasti = { ...guasti, grande: r.avviso ?? '' };
    }
    return r;
  }
  async function chiediScheda(domanda) {
    const modello = modelli()?.telefono, r = await chiama('telefono', { ...domanda, ...(modello ? { modello } : {}) });
    if (NON_VA.has(r.motivo)) guasti = { ...guasti, telefono: r.avviso ?? '' };
    return r;
  }
  return {
    chiedi: { ...(grandi.length ? { chiediCodice } : {}), ...(scheda ? { chiediScheda } : {}) },
    avviso: (p) => { passo = p; mostra(p); },
    guasti: () => guasti,
    avvisi: () => [...avvisi],
    speso: () => (conto.usd === null ? conto : { usd: conto.usd }),
  };
}
