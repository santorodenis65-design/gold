// Fogli che coprono la schermata, domande con due risposte, e l'avviso che passa.

import { el, riempi, tasto } from './dom.js';
import { visibile } from './visibile.js';

const TASTI = 'button:not(:disabled), a[href]';

/**
 * `cambiato()` viene chiamata quando si apre o si chiude un foglio.
 * `fuori()` rende ciò che sta attorno alle viste: durante una domanda non si raggiunge neanche quello.
 */
export function creaFogli(radice, { cambiato = () => {}, fuori = () => [] } = {}) {
  let pila = [];

  /** Ciò che è coperto non si raggiunge né col dito né scorrendo con TalkBack. */
  const copri = () => {
    const cima = pila.at(-1);
    for (const nodo of radice.children) if (nodo.id !== 'avviso') nodo.inert = Boolean(cima) && nodo !== cima.nodo;
    for (const nodo of fuori()) nodo.inert = Boolean(cima?.domanda);
  };

  /** Si riparte dal tasto che aveva aperto il foglio; se non c'è più, dal primo che si vede. Chi ha già toccato altro resta lì. */
  const riparti = (da) => {
    if (!da || da === document.body || document.activeElement !== document.body) return;
    const vista = pila.at(-1)?.nodo ?? radice.querySelector(':scope > .vista:not([hidden])');
    const dove = da.isConnected && !da.closest('[inert], [hidden]') ? da : vista?.querySelector(TASTI);
    dove?.focus({ preventScroll: true });
  };

  const togli = (foglio) => {
    if (!pila.includes(foglio)) return;
    pila = pila.filter((f) => f !== foglio);
    foglio.nodo.remove();
    copri();
    foglio.alChiudere?.();
    riparti(foglio.prima);
    cambiato();
  };
  const chiudi = () => {
    const ultimo = pila.at(-1);
    if (ultimo) togli(ultimo);
    return Boolean(ultimo);
  };
  const metti = (nodo, altro) => {
    const foglio = { nodo, prima: document.activeElement, ...altro };
    pila = [...pila, foglio];
    radice.append(nodo);
    copri();
    cambiato();
    return foglio;
  };

  return Object.freeze({
    /**
     * Apre un foglio. Rende { riempi(...contenuto), chiudi() }.
     * `riga`: { scena, quale, invia(testo) } se in fondo serve la riga in cui si scrive, altrimenti la riga sparisce.
     */
    apri(titolo, contenuto, { alChiudere, riga = null } = {}) {
      const dentro = el('div.scorre', {}, contenuto);
      const chiusura = tasto('Chiudi', () => togli(foglio));
      const nodo = el('section.foglio', { role: 'dialog', 'aria-label': titolo }, el('div.testata', {}, el('h2.titolo-foglio', {}, titolo), chiusura), dentro);
      const foglio = metti(nodo, { alChiudere, riga });
      chiusura.focus({ preventScroll: true });
      return { riempi: (...nuovo) => riempi(dentro, ...nuovo), chiudi: () => togli(foglio) };
    },
    /** Una domanda prima di qualcosa che non si può annullare. */
    conferma({ testo, verbo, pericolo = true }) {
      return new Promise((bene) => {
        let risposta = false;
        const no = tasto('Lascia com’è', () => togli(foglio));
        const nodo = el('div.velo', { su: { click: (e) => { if (e.target === nodo) togli(foglio); } } },
          el('section.domanda-foglio', { role: 'alertdialog', 'aria-modal': 'true', 'aria-label': testo }, el('p', {}, visibile(testo)),
            el('div.due-tasti', {}, no, el(`button.pieno${pericolo ? '.distruttivo' : ''}`, { type: 'button', su: { click: () => { risposta = true; togli(foglio); } } }, verbo))));
        const foglio = metti(nodo, { alChiudere: () => bene(risposta), domanda: true });
        no.focus({ preventScroll: true });
      });
    },
    chiudi,
    chiudiTutti() {
      while (chiudi());
    },
    aperti: () => pila.length > 0,
    /** La riga del foglio più in alto: undefined senza fogli, null se quel foglio non ne vuole. */
    riga: () => pila.findLast((f) => f.riga !== undefined)?.riga,
  });
}

/** Un messaggio che passa in fondo alla schermata: non copre la riga in cui si scrive e non si prende i tocchi. */
export function creaAvviso(dove) {
  const nodo = el('p', { id: 'avviso', role: 'status', hidden: true });
  dove.append(nodo);
  let attesa = null;
  return (testo) => {
    clearTimeout(attesa);
    nodo.textContent = visibile(testo);
    nodo.hidden = false;
    attesa = setTimeout(() => { nodo.hidden = true; }, Math.max(2600, testo.length * 65));
  };
}
