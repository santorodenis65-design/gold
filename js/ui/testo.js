// Legge il testo delle AI (un Markdown ridotto) e lo trasforma in dati. Nessun HTML: lo disegna testo-dom.js.

// Queste espressioni rileggono la risposta a ogni pezzo che arriva: il tempo deve crescere come la lunghezza, anche con un testo ostile.
const RECINTO = /^(\s*)(`{3,}|~{3,})(?=[^`]*$)\s*([^\s`]*)/;
const TITOLO = /^ {0,3}(#{1,6})\s+(?=\S)(.+)$/;
const VOCE = /^(\s*)(?:([-*+])|(\d{1,4})[.)])\s+(.*)$/;
const DIVISORE = /^ {0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/;
const CONSOLE = /^(?:>>>|\.\.\.)(?: |$)/;
const RIGA_TABELLA = /^\s*\|.*\|\s*$/;
const SEPARA_TABELLA = /^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/;

/** «## Titolo ##» finisce coi cancelletti per abbellimento, «C#» no. */
const senzaChiusura = (testo) => testo.trimEnd().replace(/\s#+$/, '').trimEnd();

const caselle = (riga) => riga.trim().slice(1, -1).split(/(?<!\\)\|/).map((c) => c.trim().replaceAll('\\|', '|'));

function leggiCodice(righe, i) {
  const [, rientro, segno, lingua] = RECINTO.exec(righe[i]);
  const chiude = new RegExp(`^\\s*${segno[0]}{${segno.length},}\\s*$`);
  let fine = i + 1;
  while (fine < righe.length && !chiude.test(righe[fine])) fine++;
  // dentro un elenco il codice è spostato a destra: quel rientro non fa parte del codice
  const dentro = righe.slice(i + 1, fine).map((r) => (r.startsWith(rientro) ? r.slice(rientro.length) : r.trimStart()));
  return { blocco: { tipo: 'codice', lingua: lingua.toLowerCase(), testo: dentro.join('\n'), aperto: fine >= righe.length }, dopo: fine + 1 };
}

function leggiElenco(righe, i) {
  const voci = [];
  let n = i;
  for (; n < righe.length; n++) {
    const riga = righe[n];
    const v = VOCE.exec(riga);
    const continua = /^\s{2,}\S/;
    if (v) {
      voci.push({ livello: Math.min(3, Math.floor(v[1].replaceAll('\t', '    ').length / 2)), numero: v[3] ? Number(v[3]) : null, testo: v[4] });
    } else if (RECINTO.test(riga)) break;
    else if (riga.trim() === '') {
      // una riga vuota chiude l'elenco solo se dopo non continua
      const dopo = righe[n + 1] ?? '';
      if (RECINTO.test(dopo) || !(VOCE.test(dopo) || continua.test(dopo))) break;
    } else if (continua.test(riga)) {
      const ultima = voci.pop();
      voci.push({ ...ultima, testo: `${ultima.testo}\n${riga.trim()}` });
    } else break;
  }
  return { blocco: { tipo: 'elenco', voci }, dopo: n };
}

function leggiTabella(righe, i) {
  let fine = i + 2;
  while (fine < righe.length && RIGA_TABELLA.test(righe[fine])) fine++;
  return { blocco: { tipo: 'tabella', testa: caselle(righe[i]), righe: righe.slice(i + 2, fine).map(caselle) }, dopo: fine };
}

const finche = (righe, i, vale) => {
  let fine = i;
  while (fine < righe.length && vale(righe[fine], fine)) fine++;
  return fine;
};

function leggiBlocco(righe, i) {
  const riga = righe[i];
  if (RECINTO.test(riga)) return leggiCodice(righe, i);
  if (CONSOLE.test(riga)) {
    const fine = finche(righe, i, (r) => r.trim() !== '' && !RECINTO.test(r));
    return { blocco: { tipo: 'codice', lingua: 'console', testo: righe.slice(i, fine).join('\n'), aperto: false }, dopo: fine };
  }
  const titolo = TITOLO.exec(riga);
  if (titolo) return { blocco: { tipo: 'titolo', livello: titolo[1].length, testo: senzaChiusura(titolo[2]) }, dopo: i + 1 };
  if (DIVISORE.test(riga)) return { blocco: { tipo: 'divisore' }, dopo: i + 1 };
  if (VOCE.test(riga)) return leggiElenco(righe, i);
  if (RIGA_TABELLA.test(riga) && SEPARA_TABELLA.test(righe[i + 1] ?? '')) return leggiTabella(righe, i);
  if (/^ {0,3}>/.test(riga)) {
    const fine = finche(righe, i, (r) => /^ {0,3}>/.test(r) && !CONSOLE.test(r));
    return { blocco: { tipo: 'citazione', testo: righe.slice(i, fine).map((r) => r.replace(/^ {0,3}>\s?/, '')).join('\n') }, dopo: fine };
  }
  const inizia = (r, n) => n > i && (RECINTO.test(r) || TITOLO.test(r) || DIVISORE.test(r) || VOCE.test(r) || CONSOLE.test(r) || /^ {0,3}>/.test(r)
    || (RIGA_TABELLA.test(r) && SEPARA_TABELLA.test(righe[n + 1] ?? '')));
  const fine = finche(righe, i, (r, n) => r.trim() !== '' && !inizia(r, n));
  return { blocco: { tipo: 'paragrafo', testo: righe.slice(i, fine).join('\n').trim() }, dopo: fine };
}

/** Il testo diviso in blocchi; `grezzo` è il pezzo di testo da cui viene, per ridisegnare solo ciò che cambia. */
export function blocchi(testo) {
  const righe = String(testo).replaceAll('\r', '').split(/[\n\u2028\u2029]/);
  const trovati = [];
  let i = 0;
  while (i < righe.length) {
    if (righe[i].trim() === '') {
      i++;
      continue;
    }
    const { blocco, dopo } = leggiBlocco(righe, i);
    trovati.push({ ...blocco, grezzo: righe.slice(i, dopo).join('\n') });
    i = Math.max(dopo, i + 1);
  }
  return trovati;
}

const PEZZO = new RegExp([
  String.raw`(?<sfuggito>\\[\\\x60*_{}\[\]()#+\-.!~|>])`,
  String.raw`(?<codice>(?<!\x60)(?<apici>\x60{1,3})(?!\x60)(?<dentro>.{1,2000}?)(?<!\x60)\k<apici>(?!\x60))`,
  String.raw`(?<link>!?\[(?<nome>[^\[\]\n]{0,300})\]\((?<url>[^\s()]{1,2000}(?:\([^\s()]{0,200}\)[^\s()]{0,500})?)(?:\s+"[^"\n]{0,200}")?\))`,
  String.raw`(?<nudo>https?:\/\/[^\s<>"'\x60\]]{3,2000})`,
  String.raw`(?<forte>\*\*(?=\S)(?<forteD>[^\n]{1,2000}?\S|\S)\*\*(?!\*)|__(?=\S)(?<forteU>[^\n]{1,2000}?\S|\S)__(?!\w))`,
  String.raw`(?<corsivo>(?<![\w*])\*(?=[^\s*])(?<corsivoD>[^*\n]{0,1000}[^\s*])\*(?![\w*])|(?<![\w_])_(?=[^\s_])(?<corsivoU>[^_\n]{0,1000}[^\s_])_(?![\w_]))`,
  String.raw`(?<barrato>~~(?=\S)(?<barratoD>[^~\n]{1,1000})~~)`,
].join('|'), 'gsu');

/** L'indirizzo completo, oppure null se non è una pagina web. */
export const sito = (url) => {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
};

/** Il segno finale di una frase non fa parte dell'indirizzo; una parentesi chiusa sì, se era aperta dentro. */
function senzaCoda(url) {
  let pulito = url.replace(/[.,;:!?…]+$/u, '');
  while (pulito.endsWith(')') && pulito.split(')').length > pulito.split('(').length) pulito = pulito.slice(0, -1).replace(/[.,;:!?…]+$/u, '');
  return pulito;
}

function pezzoDa(g, tutto, fondo, conLink) {
  if (g.sfuggito) return { nodo: { tipo: 'testo', testo: g.sfuggito[1] }, lungo: tutto.length };
  if (g.codice) return { nodo: { tipo: 'codice', testo: g.dentro.trim() || g.dentro }, lungo: tutto.length };
  if (g.link) {
    const url = sito(g.url);
    const nome = g.nome.trim() || (url ? new URL(url).hostname : g.url);
    return { nodo: url && conLink ? { tipo: 'link', url, figli: frasi(nome, fondo + 1, false) } : { tipo: 'testo', testo: nome }, lungo: tutto.length };
  }
  if (g.nudo) {
    const scritto = senzaCoda(g.nudo);
    const url = conLink ? sito(scritto) : null;
    return { nodo: url ? { tipo: 'link', url, figli: [{ tipo: 'testo', testo: scritto }] } : { tipo: 'testo', testo: scritto }, lungo: scritto.length };
  }
  const [tipo, dentro] = g.forte ? ['forte', g.forteD ?? g.forteU] : g.corsivo ? ['corsivo', g.corsivoD ?? g.corsivoU] : ['barrato', g.barratoD];
  return { nodo: { tipo, figli: frasi(dentro, fondo + 1, conLink) }, lungo: tutto.length };
}

/** Una riga di testo divisa in parti: grassetto, corsivo, codice, collegamenti (solo http e https, mai uno dentro il nome di un altro). */
export function frasi(testo, fondo = 0, conLink = true) {
  if (fondo > 4) return [{ tipo: 'testo', testo }];
  const nodi = [];
  const metti = (nodo) => {
    const ultimo = nodi.at(-1);
    if (nodo.tipo === 'testo' && ultimo?.tipo === 'testo') nodi.splice(-1, 1, { tipo: 'testo', testo: ultimo.testo + nodo.testo });
    else if (nodo.tipo !== 'testo' || nodo.testo) nodi.push(nodo);
  };
  let da = 0;
  const cerca = new RegExp(PEZZO.source, PEZZO.flags);
  for (let m = cerca.exec(testo); m; m = cerca.exec(testo)) {
    metti({ tipo: 'testo', testo: testo.slice(da, m.index) });
    const { nodo, lungo } = pezzoDa(m.groups, m[0], fondo, conLink);
    metti(nodo);
    da = m.index + lungo;
    cerca.lastIndex = da;
  }
  metti({ tipo: 'testo', testo: testo.slice(da) });
  return nodi;
}
