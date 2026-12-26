// Quali ricordi dare all'AI: averne mille non deve allungare la domanda. Si guardano le parole, senza chiedere a un'altra AI.

import { contano, semplice, stessa } from './frase-semplice.js';

export const SEMPRE = 15; // all'inizio di una conversazione; finché sono così pochi, tutti
export const UTILI = 8; // in più, a ogni domanda, quelli che c'entrano

/** Chi è e che cosa può fargli male: questi passano davanti agli altri. */
const PRIMA_DI_TUTTO = /\b(?:mi chiamo|nome e|sono nat[oa]|allergi\w*|intolleran\w*|celiac\w*|diabet\w*|malatti\w*|medicin\w*|gravidanza|incinta|vegan\w*|vegetarian\w*)\b/;

/** Parole di una domanda che non dicono di che cosa parla. */
const GENERICHE = new Set(('dimmi dammi fammi fai fare faccio fa fatto puoi puo posso potrei vuoi voglio vorrei devo deve dobbiamo sai so essere stato stata era erano c\'e ce chi dove quando quanto quanti quante quale quali perche '
  + 'bene male molto poco tutto tutti tutte ogni solo anche ancora gia poi dopo prima oggi domani ieri ora adesso qualcosa consigli consiglia consigliami consiglio meglio uno due qui qua li la se o oppure me te noi').split(' '));

/** Parole diverse, stesso argomento: «che cosa cucino?» deve trovare «non mangio carne». Bastano gli inizi. */
const TEMI = [
  'mangi cucin cena pranz colazion ricett cibo ristorant pizz piatt dolc spes allergi intolleran vegan vegetarian celiac diet carne pesce verdur frutt noci latte glutine beve bere vino birra caffe',
  'sorell fratell mamma madre papa padre figli mogli marit genitor nonn zio zia cugin famigli parent fidanzat compagn nipot',
  'lavor uffici collegh cap[oi]$ aziend mestier turn client profession stipendi',
  'salut medic dottor malat dolor febbr farmac allergi ospedal diabet pression incint gravidanz palestr allen',
  'cas[ae]$ abit viv[oe]$ indirizz citta via$ quartier vicin appartament affitt',
  'can[ei]$ gatt animal cucciol veterinar guinzagl',
  'compleann regal nat[oa]$ anni$ eta$ festegg auguri',
  'macchin auto$ moto$ guid patent benzin targ officin garag',
  'giocat gioc[oh] sport calci squadr tennis partit corr nuot tif',
  'music canzon cantant ascolt suon chitarr pianofort concert',
  'film serie libr legg guard autor attor cinema',
  'viagg vacanz treno aere[oi] mare$ montagn hotel volo parten',
  'scuol stud universit esam corso$ insegn lingu ingles',
].map((t) => new RegExp(`^(?:${t.split(' ').join('|')})`));
const temiDi = (parole) => TEMI.flatMap((t, i) => (parole.some((p) => t.test(p)) ? [i] : []));

/** I numeri da soli non dicono l'argomento: «il 18% di 240» non parla dello scaffale 18. */
const paroleDi = (testo) => contano(testo).filter((p) => !GENERICHE.has(p) && !/^\d+$/.test(p));

/** I ricordi di cui parla la domanda, dal più vicino. Una parola che sta in pochi ricordi vale più di una che sta in tanti. */
export function utili(fatti, domanda, quanti = UTILI) {
  const cerco = [...new Set(paroleDi(domanda))];
  if (!cerco.length) return [];
  const temi = new Set(temiDi(cerco));
  const letti = fatti.map((fatto) => ({ fatto, parole: paroleDi(fatto.testo) }));
  const peso = new Map(cerco.map((p) => [p, 1 / Math.max(1, letti.filter((l) => l.parole.some((s) => stessa(p, s))).length)]));
  return letti.map(({ fatto, parole }) => ({
    fatto,
    punti: cerco.reduce((n, p) => n + (parole.some((s) => stessa(p, s)) ? 1 + peso.get(p) : 0), 0) + 0.5 * temiDi(parole).filter((t) => temi.has(t)).length,
  })).filter((l) => l.punti > 0).sort((a, b) => b.punti - a.punti || b.fatto.id - a.fatto.id).slice(0, quanti).map((l) => l.fatto);
}

/** Quelli da dire all'inizio: chi è e la sua salute, poi i più recenti. In ordine di arrivo. */
export function essenziali(fatti, quanti = SEMPRE) {
  if (fatti.length <= quanti) return fatti;
  const importa = (f) => (PRIMA_DI_TUTTO.test(semplice(f.testo)) ? 1 : 0);
  const scelti = new Set([...fatti].sort((a, b) => importa(b) - importa(a) || b.id - a.id).slice(0, quanti));
  return fatti.filter((f) => scelti.has(f));
}
