// I modelli di OpenAI che GOLD conosce, quanto costano e quali sono ancora in vita.

export const PREDEFINITO = 'gpt-6.2-sol';
export const IMPEGNO = 'medium';
const IMPEGNI = ['none', 'low', 'medium', 'high', 'xhigh', 'max'];
const LUNGO = 272_000; // oltre questi gettoni in ingresso tutta la richiesta costa di più
const RICERCA = 0.01;
const FAMIGLIA = /^gpt-(\d+(?:\.\d+)?)-(sol|luna|terra|astra)$/;

/** Dollari per milione di gettoni: ingresso, riletto dalla memoria del servizio, scritto in quella memoria, uscita. */
const CATALOGO = Object.freeze([
  { id: 'gpt-6.2-sol', livello: 'equilibrato', prezzo: 'circa 0,03 dollari a risposta', costi: [2, 0.1, 2.5, 10], senzaPensare: false },
  { id: 'gpt-6-luna', livello: 'veloce', prezzo: 'molto meno di 0,01 dollari a risposta', costi: [0.1, 0.01, 0.125, 0.5], senzaPensare: true },
  { id: 'gpt-6.1-terra', livello: 'buono e più economico', prezzo: 'circa 0,015 dollari a risposta', costi: [1, 0.05, 1.25, 5], senzaPensare: true },
  { id: 'gpt-6.3-astra', livello: 'il più capace', prezzo: 'circa 0,12 dollari a risposta', costi: [8, 0.4, 10, 40], senzaPensare: false },
]);
const conosciuto = (id) => CATALOGO.find((m) => m.id === id);
const positivo = (n) => (Number.isFinite(n) && n > 0 ? n : 0);

/** L'impegno chiesto, se il modello lo accetta; altrimenti il più vicino. */
export function impegnoPer(modello, chiesto) {
  const impegno = IMPEGNI.includes(chiesto) ? chiesto : IMPEGNO;
  return impegno === 'none' && conosciuto(modello)?.senzaPensare !== true ? 'low' : impegno;
}

export function gettoniDi(usage) {
  const ingresso = positivo(usage?.input_tokens);
  const uscita = positivo(usage?.output_tokens);
  return { ingresso, riletti: positivo(usage?.input_tokens_details?.cached_tokens), uscita, totale: ingresso + uscita };
}

export const somma = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + b[k]]));

/** Il costo in dollari di una risposta, ricerche comprese; null se il prezzo del modello non si conosce. */
export function costo({ usage, output = [] }, modello) {
  const costi = conosciuto(modello)?.costi;
  if (!costi) return null;
  const { ingresso, riletti, uscita } = gettoniDi(usage);
  const scritti = positivo(usage?.input_tokens_details?.cache_write_tokens);
  const nuovi = Math.max(0, ingresso - riletti - scritti);
  const [perNuovi, perRiletti, perScritti, perUscita] = costi;
  const [doppio, meta] = ingresso > LUNGO ? [2, 1.5] : [1, 1];
  const ricerche = output.filter((v) => v.type === 'web_search_call').length;
  return ((nuovi * perNuovi + riletti * perRiletti + scritti * perScritti) * doppio + uscita * perUscita * meta) / 1e6 + ricerche * RICERCA;
}

/** Per il tetto di spesa: un modello di cui non si sa il prezzo si conta come il più caro. */
export const stima = (risposta, modello) => costo(risposta, modello) ?? Math.max(...CATALOGO.map((m) => costo(risposta, m.id)));

// ---- elenco dei modelli ----

const maiuscola = (t) => t[0].toUpperCase() + t.slice(1);
const nomeDi = (id) => {
  const [, versione, famiglia] = FAMIGLIA.exec(id);
  return `ChatGPT ${versione} ${maiuscola(famiglia)}`;
};
const versione = (id) => FAMIGLIA.exec(id)[1].split('.').map(Number);
const dalPiuNuovo = (a, b) => {
  const [a1, a2 = 0] = versione(a.id);
  const [b1, b2 = 0] = versione(b.id);
  return b1 - a1 || b2 - a2;
};
const scheda = ({ id, livello, prezzo }) => ({ id, nome: nomeDi(id), livello, prezzo, consigliato: id === PREDEFINITO });

export const elencoFisso = () => CATALOGO.map(scheda);

/** Il testo della data di ritiro, che può arrivare come "2027-01-14" o come data intera. */
const giornoDi = (data) => (data ? String(data).slice(0, 10) : null);
const inItaliano = (giorno) => giorno.split('-').reverse().join('/');

/**
 * Per ogni famiglia: il modello che conosciamo se è ancora vivo, altrimenti il più nuovo; in più, come proposta, uno più nuovo.
 * oggi = "AAAA-MM-GG". Elenco vuoto se non c'è niente di noto.
 */
export function scegliModelli(lista, oggi) {
  const vivi = lista.filter((m) => FAMIGLIA.test(m.id) && !(m.shutdown_date && giornoDi(m.shutdown_date) <= oggi)).toSorted(dalPiuNuovo);
  const voce = (noto, m) => {
    const uguale = m.id === noto.id;
    const ritiro = giornoDi(m.shutdown_date);
    const livello = `${noto.livello}${uguale ? '' : ', nuovo'}${ritiro ? `, verrà ritirato il ${inItaliano(ritiro)}` : ''}`;
    return { ...scheda({ id: m.id, livello, prezzo: uguale ? noto.prezzo : 'prezzo da controllare sul sito di OpenAI' }), ...(ritiro ? { ritiro } : {}) };
  };
  return CATALOGO.flatMap((noto) => {
    const famiglia = vivi.filter((m) => FAMIGLIA.exec(m.id)[2] === FAMIGLIA.exec(noto.id)[2]);
    const attuale = famiglia.find((m) => m.id === noto.id) ?? famiglia[0];
    const nuovo = famiglia[0] !== attuale ? famiglia[0] : null;
    return [attuale, nuovo].filter(Boolean).map((m) => voce(noto, m));
  });
}
