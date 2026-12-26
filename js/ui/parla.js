// La schermata in cui si parla con GOLD.

import { conCalma, el, tasto } from './dom.js';
import { creaRisposta } from './risposta.js';

/** gioco: l'idea va dritta alla creazione dei giochi, che funziona anche senza nessuna AI. */
const IDEE = [
  { testo: 'crea un gioco con un gatto nello spazio', gioco: 'un gioco con un gatto nello spazio' },
  { testo: 'ricordami tra 10 minuti di bere' },
  { testo: 'quanto fa il 18% di 240?' },
  { testo: 'crea un gioco dove schivo gli asteroidi', gioco: 'un gioco dove schivo gli asteroidi' },
];

const domanda = (testo) => el('div.domanda', {}, el('img', { src: 'img/prompt.svg', alt: 'Tu' }), el('span.detto', {}, testo));
const idea = (testo, funzione) => el('button.idea', { type: 'button', su: { click: funzione } }, el('img', { src: 'img/prompt-spento.svg', alt: '' }), el('span', {}, testo));

/** Una risposta che non si riesce a disegnare non deve portarsi via il resto della conversazione. */
function disegna(risposta, voce, come) {
  try {
    risposta.mostra(voce, come);
  } catch (errore) {
    console.error(errore);
    if (!risposta.nodo.querySelector(':scope > .rotta')) risposta.nodo.append(el('p.nota.rotta', {}, 'Una parte di questa risposta non si riesce a mostrare.'));
  }
}

/**
 * azioni: quelle di risposta.js più { invia(testo), crea(idea), nuova(), storia() }
 * benvenuto(modo) → { testo, tasto:{testo, fai}|null, idee }: che cosa si legge prima della prima domanda.
 * `mostra(stato, evento)` riceve lo stato di sessione.js.
 */
export function creaParla({ azioni, benvenuto }) {
  const storia = tasto('Conversazioni', () => azioni.storia());
  const nuova = tasto('Nuova', () => azioni.nuova());
  const testata = el('div.testata', {}, storia, nuova);
  const flusso = el('div.scorre');
  const giu = tasto('Vai in fondo', () => { fermo = false; flusso.scrollTo({ top: flusso.scrollHeight, behavior: 'smooth' }); }, { classe: 'giu', hidden: true });
  const lavoro = el('p.chi-risponde', { hidden: true });
  const nodo = el('div.sopra', {}, testata, flusso, giu);
  let viva = null; // la risposta che sta arrivando
  let ultima = null; // l'ultima finita, quella con i rimedi sotto
  let daMostrare = null;
  let fermo = false; // l'ultima domanda sta in cima, e nessuno ha scorso altrove

  const lontano = () => { giu.hidden = flusso.scrollHeight - flusso.scrollTop - flusso.clientHeight < 80; };
  flusso.addEventListener('scroll', lontano, { passive: true });

  const inizio = (modo) => {
    const { testo, tasto: primo, idee } = benvenuto(modo);
    return el('div.inizio', {}, el('p.banner', {}, testo), primo ? tasto(primo.testo, primo.fai, { classe: 'pieno.primo' }) : null,
      idee ? IDEE.map((i) => idea(i.testo, () => (i.gioco ? azioni.crea(i.gioco) : azioni.invia(i.testo)))) : null);
  };

  const scambio = (testo) => {
    const nodoScambio = el('section.scambio', {}, domanda(testo));
    flusso.append(nodoScambio);
    return nodoScambio;
  };

  const ridisegna = ({ scena }, modo) => {
    ultima = null;
    flusso.replaceChildren();
    if (!scena.length) flusso.append(inizio(modo));
    let dove = flusso;
    let detto = '';
    scena.forEach((voce, i) => {
      if (voce.tipo === 'utente') {
        detto = voce.testo;
        dove = scambio(detto);
        return;
      }
      const risposta = creaRisposta(azioni, detto);
      const finale = i === scena.length - 1;
      disegna(risposta, voce, { ultima: finale });
      dove.append(risposta.nodo);
      if (finale) ultima = risposta;
    });
  };

  /** L'ultima domanda sale in cima e la risposta scorre sotto: si legge con calma, senza che il testo scappi. */
  const inCima = () => {
    flusso.style.setProperty('--alta', `${flusso.clientHeight}px`);
    const scambi = flusso.lastElementChild;
    if (scambi) flusso.scrollTop += scambi.getBoundingClientRect().top - flusso.getBoundingClientRect().top;
    fermo = true;
    lontano();
  };
  for (const gesto of ['touchmove', 'wheel']) flusso.addEventListener(gesto, () => { fermo = false; }, { passive: true });
  // aprendo e chiudendo la tastiera lo spazio cambia: la domanda torna in cima, se è lì che si stava leggendo
  new ResizeObserver(() => (fermo ? inCima() : lontano())).observe(flusso);

  const aggiorna = conCalma(() => {
    if (!viva || !daMostrare) return;
    disegna(viva, daMostrare, { viva: true });
    lavoro.hidden = !daMostrare.lavoro;
    lavoro.textContent = daMostrare.lavoro ?? '';
    lontano();
  });

  const comincia = ({ scena }, { domanda: detto, voce }) => {
    if (!scena.length) flusso.replaceChildren();
    ultima?.coda(false);
    ultima = null;
    viva = creaRisposta(azioni, detto);
    scambio(detto).append(viva.nodo, lavoro);
    daMostrare = voce;
    aggiorna.subito();
    inCima();
  };

  const finisci = (conversazione, modo, errore) => {
    const finita = viva;
    const voce = conversazione.scena.at(-1);
    viva = null;
    daMostrare = null;
    lavoro.hidden = true;
    if (finita && !errore && voce?.tipo === 'risposta') {
      disegna(finita, voce, { ultima: true });
      ultima = finita;
    } else ridisegna(conversazione, modo); // la domanda non è stata presa: si torna a com'era
    lontano();
  };

  return Object.freeze({
    nodo,
    inCima,
    mostra({ conversazione, viva: inCorso, modo }, evento) {
      nuova.hidden = conversazione.scena.length === 0 && !inCorso;
      nuova.disabled = Boolean(inCorso);
      storia.disabled = Boolean(inCorso);
      if (evento.tipo === 'inviata') comincia(conversazione, inCorso);
      else if (evento.tipo === 'finita') finisci(conversazione, modo, evento.errore);
      else if (evento.tipo === 'cambiata') {
        ridisegna(conversazione, modo);
        inCima();
      } else if (evento.tipo === 'modo') {
        if (inCorso) return;
        if (conversazione.scena.length) ultima?.coda(true); // può essere arrivata la chiave che mancava
        else ridisegna(conversazione, modo);
      } else if (inCorso) {
        daMostrare = inCorso.voce;
        aggiorna();
      }
    },
  });
}
