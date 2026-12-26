// Le parole di un gioco fatto dai modelli: titolo, descrizione, come si gioca. Le scrive GOLD dai nomi delle cose, senza chiederle all'AI.
import { gruppoDi } from './cose.js';
import { genere, iNomi, ilNome, tante, tanti } from './italiano.js';

export const LETTERE_LED = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,:;!?\'"-+=_/\\*%&@#$()[]<>^°€ÀÈÉÌÒÙ';
export const TITOLO_MASSIMO = 22, ISTRUZIONI_MASSIME = 60;
const LED = new Set(LETTERE_LED), SOSTITUTI = { '’': "'", '‘': "'", '`': "'", '«': '"', '»': '"', '“': '"', '”': '"', '–': '-', '—': '-', '…': '...' };

export function accorcia(t, massimo) {
  if (t.length <= massimo) return t;
  const taglio = t.slice(0, massimo + 1).lastIndexOf(' ');
  return t.slice(0, taglio > massimo / 2 ? taglio : massimo).toWellFormed().replace(/[ ,:;-]+$/, '');
}
/** Maiuscole, solo lettere che i LED sanno disegnare, senza tagliare le parole a metà se si può. */
export function ripulisci(testo, massimo) {
  if (typeof testo !== 'string') return '';
  const lettere = [...testo.slice(0, 2000).replace(/\s+/g, ' ').normalize('NFC').toUpperCase()].map((c) => {
    const s = SOSTITUTI[c] ?? c;
    return LED.has(s) || s === '...' ? s : LED.has(s.normalize('NFD')[0]) ? s.normalize('NFD')[0] : '';
  });
  return accorcia(lettere.join('').replace(/ +/g, ' ').trim(), massimo);
}

// ---- italiano ----
/** «a» e «le carote» fanno «alle carote»; vale anche per di, da, in, su. */
export function unita(preposizione, conArticolo) {
  const base = { a: 'al', di: 'del', da: 'dal', in: 'nel', su: 'sul' }[preposizione], [, articolo, nome] = /^(l'|(?:il|lo|la|i|gli|le) )?(.*)$/s.exec(conArticolo);
  if (!articolo) return `${preposizione} ${nome}`;   // «Sonic»
  const a = articolo.trim();
  if (a === 'il') return `${base} ${nome}`;
  if (a === 'i' || a === 'gli') return `${base.slice(0, -1)}${a} ${nome}`;
  return a === "l'" ? `${base}l'${nome}` : `${base}${a} ${nome}`;
}
/** affamato, affamata, affamati, affamate: segue il nome. */
const accordo = (radice, nome) => `${radice}${genere(nome) === 'f' ? (tanti(nome) ? 'e' : 'a') : tanti(nome) ? 'i' : 'o'}`;

// ---- titoli ----
const NEL_TEMA = { oro: "d'oro", spazio: 'spaziale', mare: 'di mare', bosco: 'di bosco', fuoco: 'di fuoco', ghiaccio: 'di ghiaccio', citta: 'di città', notte: 'di notte' };
const TITOLI = {
  raccogli: ({ chi, buono, cattivo }) => [`${ilNome(chi)} e ${iNomi(buono)}`, `caccia ${unita('a', iNomi(buono))}`, `pioggia di ${tante(buono)}`, `attenti ${unita('a', iNomi(cattivo))}`],
  spara: ({ chi, cattivo }) => [`${chi} contro ${tante(cattivo)}`, `guerra ${unita('a', iNomi(cattivo))}`, `invasione di ${tante(cattivo)}`, `assalto ${unita('di', iNomi(cattivo))}`],
  mattoncini: ({ chi, buono, tema }) => [`muro ${NEL_TEMA[tema]}`, `muro di ${tante(buono)}`, `${chi} spaccatutto`],
  serpente: ({ chi }) => [`${chi} ${accordo('affamat', chi)}`, `${chi} ${accordo('lunghissim', chi)}`, `${chi} senza fine`],
  pila: ({ chi, buono, tema }) => [`torre di ${tante(buono)}`, `torre ${NEL_TEMA[tema]}`, `${chi} in cima`],
  corri: ({ chi, cattivo }) => [`${chi} in fuga`, `salta, ${chi}!`, `occhio ${unita('a', iNomi(cattivo))}`],
  corsie: ({ chi, tema, nemico }) => [`corsa ${NEL_TEMA[tema]}`, `${chi} in corsa`, ...(nemico === 'veicolo' ? [`${chi} nel traffico`] : [])],
};
/** Le parole di 7 lettere al massimo, su tre righe al massimo, il gioco le scrive grandi il doppio (disegnaTitolo in 75-scena.js). */
function inGrande(t) {
  const righe = t.split(' ').reduce(({ n, lunga }, p) => (lunga && lunga + 1 + p.length <= 7 ? { n, lunga: lunga + 1 + p.length } : { n: n + 1, lunga: p.length }), { n: 0, lunga: 0 }).n;
  return righe <= 3 && t.split(' ').every((p) => p.length <= 7);
}
const impronta = (t) => [...t].reduce((n, c) => Math.imul(n ^ c.codePointAt(0), 16777619) >>> 0, 2166136261);
const nomi = (s) => ({ chi: s.giocatore.nome, buono: s.buono.nome, cattivo: s.cattivo.nome, tema: s.tema, nemico: gruppoDi(s.cattivo) });
/** I titoli adatti a una scheda, il primo è quello da usare. Schede uguali danno titoli uguali. */
export function titoliPer(s) {
  const n = nomi(s), golosi = s.meccanica === 'raccogli' && gruppoDi(s.buono) === 'cibo' ? [`${n.chi} ${accordo('golos', n.chi)}`] : [];
  const puliti = (elenco) => [...new Set(elenco.map((t) => ripulisci(t, 99)))].filter((t) => t.length <= TITOLO_MASSIMO);
  const adatti = puliti([...golosi, ...TITOLI[s.meccanica](n)]), grandi = adatti.filter(inGrande), scelti = grandi.length ? grandi : adatti;
  const primo = impronta([s.meccanica, n.chi, n.buono, n.cattivo, n.tema].join()) % Math.max(1, scelti.length);
  return [...new Set([...scelti.slice(primo), ...scelti.slice(0, primo), ...adatti, ...puliti([`${n.chi} ${NEL_TEMA[s.tema]}`]), ripulisci(n.chi, TITOLO_MASSIMO)])];
}
/** true se quel titolo l'ha scelto GOLD: allora può cambiare insieme al gioco. */
export const titoloNostro = (s) => titoliPer(s).includes(s.titolo.replace(/ \d+$/, ''));

// ---- descrizione ----
const DOVE = { oro: 'In un mondo d’oro', spazio: 'Nello spazio', mare: 'In fondo al mare', bosco: 'Nel bosco', fuoco: 'Tra la lava', ghiaccio: 'Tra i ghiacci', citta: 'In città', notte: 'Di notte' };
/** «Nel bosco la talpa prende le carote ed evita i topi.» */
export function ideaPer(s) {
  const { chi, buono, cattivo } = nomi(s), molti = tanti(chi), v = (uno, tutti) => (molti ? tutti : uno), buoni = iNomi(buono), cattivi = iNomi(cattivo);
  const azione = {
    raccogli: `${v('prende', 'prendono')} ${buoni} ed ${v('evita', 'evitano')} ${cattivi}`,
    spara: `${v('spara', 'sparano')} ${unita('a', cattivi)} e ${v('prende', 'prendono')} ${buoni}`,
    mattoncini: `${v('rompe', 'rompono')} il muro, ${v('prende', 'prendono')} ${buoni} ed ${v('evita', 'evitano')} ${cattivi}`,
    serpente: `${v('cresce', 'crescono')} mangiando ${buoni} ed ${v('evita', 'evitano')} ${cattivi}`,
    pila: `${v('costruisce', 'costruiscono')} una torre sempre più alta e ${v('prende', 'prendono')} ${buoni}. Dal basso ${/^(?:i|gli|le) /.test(cattivi) ? 'salgono' : 'sale'} ${cattivi}`,
    corri: `${v('corre', 'corrono')}, ${v('salta', 'saltano')} ${cattivi} e ${v('prende', 'prendono')} ${buoni}`,
    corsie: `${v('sfreccia', 'sfrecciano')} tra le corsie, ${v('prende', 'prendono')} ${buoni} e ${v('schiva', 'schivano')} ${cattivi}`,
  }[s.meccanica];
  return `${DOVE[s.tema]} ${ilNome(chi)} ${azione}.`.replaceAll("'", '’');
}

// ---- come si gioca ----
/** Una riga in maiuscolo; con i nomi lunghi si usa una frase più corta. */
export function istruzioniPer(s) {
  const { chi, buono, cattivo } = nomi(s), io = ilNome(chi), buoni = iNomi(buono), cattivi = iNomi(cattivo), prendi = `prendi ${buoni}, evita ${cattivi}`;
  const frasi = {
    raccogli: [`trascina ${io}: ${prendi}`, prendi, `trascina ${io}`], spara: [`trascina ${io} e colpisci ${cattivi}`, `trascina e colpisci ${cattivi}`],
    mattoncini: ['trascina la racchetta e rompi tutti i mattoni'], serpente: [`scorri il dito: ${prendi}`, `scorri il dito e prendi ${buoni}`],
    pila: ['tocca quando il blocco è sopra la torre'], corri: [`tocca per saltare: ${prendi}`, `tocca per saltare ${cattivi}`], corsie: ['tocca a destra o a sinistra per cambiare corsia'],
  }[s.meccanica].map((t) => ripulisci(t, 99));
  return frasi.find((t) => t.length <= ISTRUZIONI_MASSIME) ?? accorcia(frasi.at(-1), ISTRUZIONI_MASSIME);
}
