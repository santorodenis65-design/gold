// Disegna i blocchi letti da testo.js. Riscrive solo quelli cambiati, così una risposta che arriva non sfarfalla.

import { el, tasto, tastoCopia } from './dom.js';
import { blocchi, frasi } from './testo.js';
import { visibile } from './visibile.js';

const ETICHETTE = { forte: 'strong', corsivo: 'em', barrato: 's' };
const NOMI = { py: 'Python', python: 'Python', python3: 'Python', console: 'Python', js: 'JavaScript', javascript: 'JavaScript', sh: 'Comandi', bash: 'Comandi', shell: 'Comandi',
  html: 'HTML', css: 'CSS', json: 'JSON', java: 'Java', sql: 'SQL', c: 'C', cpp: 'C++', '': 'Testo' };
const PYTHON = new Set(['py', 'python', 'python3']);
const CASELLE_MASSIME = 3000; // oltre, una tabella può fermare la schermata: si mostra il testo com'è
const CITAZIONI_MASSIME = 5; // una dentro l'altra

/** Il nome del sito, se le parole del collegamento non cominciano già con quello: un link non può sembrare un comando di GOLD. */
function sitoTaciuto(url, scritto) {
  const { hostname } = new URL(url);
  const parole = scritto.trim().toLowerCase().replace(/^https?:\/\//, '');
  const dopo = parole.slice(hostname.length, hostname.length + 1);
  return parole.startsWith(hostname) && (dopo === '' || '/?#:'.includes(dopo)) ? null : hostname.replace(/^www\./, '');
}

function disegnaLink(n, azioni) {
  const premuto = (e) => {
    e.preventDefault();
    e.stopPropagation();
    azioni.sito(n.url);
  };
  const nodo = el('a', { href: n.url, su: { click: premuto } }, disegnaFrasi(n.figli, azioni));
  const taciuto = sitoTaciuto(n.url, nodo.textContent);
  if (taciuto) nodo.append(el('small', {}, ` (${taciuto})`));
  return nodo;
}

function disegnaFrasi(nodi, azioni) {
  return nodi.map((n) => {
    if (n.tipo === 'testo') return n.testo;
    if (n.tipo === 'codice') return el('code', {}, visibile(n.testo));
    if (n.tipo === 'link') return disegnaLink(n, azioni);
    return el(ETICHETTE[n.tipo], {}, disegnaFrasi(n.figli, azioni));
  });
}

const riga = (testo, azioni) => disegnaFrasi(frasi(testo), azioni);

function disegnaElenco(blocco, azioni) {
  return el('div.elenco', { role: 'list' }, blocco.voci.map((v) => el(`div.punto.livello-${v.livello}`, { role: 'listitem' },
    el('span.segno', { 'aria-hidden': v.numero === null }, v.numero === null ? '' : `${v.numero}.`), el('span', {}, riga(v.testo, azioni)))));
}

/** Il linguaggio lo scrive l'AI: solo un nome vero può stare nella barra di GOLD. */
const nomeLingua = (lingua) => (Object.hasOwn(NOMI, lingua) ? NOMI[lingua] : /^[a-z0-9+#.-]{1,20}$/.test(lingua) ? lingua : 'Codice');

function disegnaCodice(blocco, azioni) {
  const lancia = PYTHON.has(blocco.lingua) && !blocco.aperto && azioni.esegui;
  return el('figure.codice', {},
    el('figcaption', {}, el('span', {}, nomeLingua(blocco.lingua)), lancia ? tasto('Prova', () => azioni.esegui(blocco.testo)) : null, tastoCopia(() => azioni.copia(blocco.testo))),
    el('pre', { tabindex: 0 }, el('code', {}, visibile(blocco.testo))));
}

function disegnaTabella(blocco, azioni) {
  if (blocco.testa.length * (blocco.righe.length + 1) > CASELLE_MASSIME) return el('pre.uscita', { tabindex: 0 }, blocco.grezzo);
  return el('div.tabella', { tabindex: 0 }, el('table', {},
    el('thead', {}, el('tr', {}, blocco.testa.map((c) => el('th', {}, riga(c, azioni))))),
    el('tbody', {}, blocco.righe.map((r) => el('tr', {}, blocco.testa.map((_, i) => el('td', {}, riga(r[i] ?? '', azioni))))))));
}

function disegnaCitazione(blocco, azioni, fondo) {
  if (fondo >= CITAZIONI_MASSIME) return el('p', {}, blocco.testo);
  return el('blockquote', {}, blocchi(blocco.testo).map((b) => disegnaBlocco(b, azioni, fondo + 1)));
}

function disegnaBlocco(blocco, azioni, fondo = 0) {
  switch (blocco.tipo) {
    case 'titolo': return el(`h${Math.min(4, blocco.livello + 1)}`, {}, riga(blocco.testo, azioni));
    case 'elenco': return disegnaElenco(blocco, azioni);
    case 'codice': return disegnaCodice(blocco, azioni);
    case 'tabella': return disegnaTabella(blocco, azioni);
    case 'citazione': return disegnaCitazione(blocco, azioni, fondo);
    case 'divisore': return el('hr');
    default: return el('p', {}, riga(blocco.testo, azioni));
  }
}

/** Porta `contenitore` a mostrare `testo`. azioni: { sito(url), copia(testo) rende true se riesce, esegui(codice) } */
export function scriviTesto(contenitore, testo, azioni) {
  const nuovi = blocchi(testo);
  nuovi.forEach((blocco, i) => {
    const chiave = `${blocco.tipo}${blocco.aperto ? '+' : ''}|${blocco.grezzo}`;
    const vecchio = contenitore.children[i];
    if (vecchio?.gold === chiave) return;
    const nodo = disegnaBlocco(blocco, azioni);
    nodo.gold = chiave;
    if (vecchio) vecchio.replaceWith(nodo);
    else contenitore.append(nodo);
  });
  while (contenitore.children.length > nuovi.length) contenitore.lastElementChild.remove();
}
