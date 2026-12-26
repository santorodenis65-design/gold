// Una risposta sullo schermo: chi parla, che cosa ha fatto, che cosa ha scritto, da dove l'ha preso.

import { el, riempi, tasto, tastoCopia } from './dom.js';
import { chiRisponde, costo, LUCI, nomeAi } from './nomi.js';
import { comeChiamata, giochiDi, testoDi, testoIntero } from './parti.js';
import { sito } from './testo.js';
import { scriviTesto } from './testo-dom.js';
import { visibile } from './visibile.js';

const ESITI = { fatto: 'riuscito', errore: 'non riuscito', rifiutato: 'rifiutato', in_corso: 'in corso' };

const luci = (da) => (LUCI[da] ?? []).map((colore) => el(`span.luce.${colore}`));
const senzaPunto = (t) => t.trim().split('\n').find((r) => r.trim())?.trim() ?? '';

function riempiPassaggio(nodo, parte) {
  const intero = testoIntero(parte.nome, parte.argomenti);
  const testo = (parte.testo ?? '').trim();
  const breve = senzaPunto(testo);
  const altro = intero !== null || testo !== breve;
  nodo.className = `passo ${parte.stato}`;
  const titolo = el('summary', {}, el('span', {},
    el('span.chiamata', {}, visibile(intero === null ? comeChiamata(parte.nome, parte.argomenti) : `${parte.nome}: ${senzaPunto(intero).slice(0, 70)}`)),
    el('span.solo-voce', {}, `, ${ESITI[parte.stato] ?? ''}`),
    breve ? el('span.esito', {}, visibile(breve.length > 160 ? `${breve.slice(0, 159)}…` : breve)) : null));
  const dentro = altro ? [intero === null ? null : el('pre', {}, visibile(intero)), testo ? el('pre', {}, visibile(testo)) : null] : [];
  nodo.replaceChildren(titolo, ...dentro.filter(Boolean));
}

function nodoParte(parte) {
  if (parte.tipo === 'testo') return el('div.scritto');
  if (parte.tipo === 'avviso') return el('p.nota');
  return el('details.passo');
}

function riempiParte(nodo, parte, azioni, viva) {
  if (parte.tipo === 'testo') scriviTesto(nodo, parte.testo, azioni);
  else if (parte.tipo === 'avviso') nodo.textContent = parte.testo;
  else if (parte.tipo === 'strumento') riempiPassaggio(nodo, parte);
  else {
    nodo.className = `passo ${viva ? 'in_corso' : ''}`;
    nodo.replaceChildren(el('summary', {}, viva ? 'Sta pensando' : 'Che cosa ha pensato'), el('p.pensato', {}, parte.testo.trim()));
  }
}

function riempiFonti(nodo, parti, azioni) {
  // gli indirizzi arrivano dalle AI: uno scritto male si salta, il resto della risposta si legge lo stesso
  const fonti = parti.filter((p) => p.tipo === 'fonte').map((f) => ({ titolo: f.titolo, url: sito(f.url) })).filter((f) => f.url);
  nodo.hidden = fonti.length === 0;
  nodo.replaceChildren(...fonti.map(({ titolo, url }) => el('a', { href: url, su: { click: (e) => { e.preventDefault(); azioni.sito(url); } } },
    titolo || new URL(url).hostname, el('small', {}, new URL(url).hostname))));
}

const STATI_BOZZA = { scrive: 'sta scrivendo', pronta: 'ha risposto', guasta: 'non ha risposto' };

function creaBozze(azioni) {
  const nodo = el('div.bozze');
  const righe = new Map();
  return {
    nodo,
    mostra(bozze) {
      nodo.hidden = !bozze?.length;
      for (const b of bozze ?? []) {
        if (!righe.has(b.da)) {
          const testo = el('div.scritto');
          const stato = el('span');
          righe.set(b.da, { testo, stato });
          nodo.append(el('details.bozza', {}, el('summary', {}, luci(b.da), stato), testo));
        }
        const r = righe.get(b.da);
        r.stato.textContent = `${nomeAi(b.da)} ${STATI_BOZZA[b.stato ?? 'pronta']}`;
        scriviTesto(r.testo, b.testo ?? '', azioni);
      }
    },
  };
}

/** azioni: { sito, copia, esegui, gioca, rimedi(voce, domanda) }. domanda: ciò a cui si risponde, per poterlo rimandare. */
export function creaRisposta(azioni, domanda = '') {
  const testata = el('p.chi-risponde');
  const bozze = creaBozze(azioni);
  const corpo = el('div.parti');
  const fonti = el('div.fonti', { hidden: true });
  const coda = el('div.coda');
  const nodo = el('article.risposta', {}, testata, bozze.nodo, corpo, fonti, coda);
  let disegnate = [];
  let finita = null; // la voce, quando non cambia più

  const mostraParti = (parti, viva) => {
    const visibili = parti.filter((p) => p.tipo !== 'fonte');
    visibili.forEach((parte, i) => {
      const prima = disegnate[i];
      const attiva = viva && i === visibili.length - 1;
      if (prima?.parte === parte && prima.attiva === attiva) return;
      let elemento = corpo.children[i];
      if (!elemento || prima?.parte.tipo !== parte.tipo) {
        const nuovo = nodoParte(parte);
        if (elemento) elemento.replaceWith(nuovo);
        else corpo.append(nuovo);
        elemento = nuovo;
      }
      riempiParte(elemento, parte, azioni, attiva);
    });
    while (corpo.children.length > visibili.length) corpo.lastElementChild.remove();
    disegnate = visibili.map((parte, i) => ({ parte, attiva: viva && i === visibili.length - 1 }));
  };

  /** Ciò che si può fare dopo la risposta. I rimedi stanno solo sotto l'ultima: più su riguarderebbero un altro discorso. */
  const mostraCoda = (ultima) => {
    if (!finita) {
      coda.replaceChildren();
      return;
    }
    const testo = testoDi(finita.parti);
    const giochi = giochiDi(finita.parti);
    const rimedi = ultima ? azioni.rimedi(finita, domanda) : [];
    riempi(coda,
      giochi.map(({ nome, titolo }) => tasto(giochi.length > 1 ? `Gioca a ${titolo}` : 'Gioca adesso', () => azioni.gioca(nome), { classe: 'pieno' })),
      finita.avviso ? el('p.nota', {}, finita.avviso) : null,
      rimedi.length ? el('div.rimedi', {}, rimedi.map((r) => tasto(r.testo, r.fai))) : null,
      testo && finita.da !== 'gold' ? el('div.piede', {}, tastoCopia(() => azioni.copia(testo)), finita.usd > 0 ? el('span', {}, costo(finita.usd)) : null) : null);
  };

  return Object.freeze({
    nodo,
    /** viva: sta ancora arrivando. ultima: sotto non c'è altro. */
    mostra(voce, { viva = false, ultima = true } = {}) {
      testata.replaceChildren(...luci(voce.da), chiRisponde(voce.da, voce.modello));
      testata.hidden = voce.da === 'gold';
      bozze.mostra(voce.bozze);
      mostraParti(voce.parti, viva);
      riempiFonti(fonti, voce.parti, azioni);
      finita = viva ? null : voce;
      mostraCoda(ultima);
    },
    /** Rifà i tasti in fondo: con `ultima` falso i rimedi spariscono, perché la conversazione è andata avanti. */
    coda: mostraCoda,
  });
}
