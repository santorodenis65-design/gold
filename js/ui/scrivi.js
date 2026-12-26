// La riga in cui si scrive, dopo il prompt >>>, con la scelta di chi risponde.

import { el } from './dom.js';
import { CHI } from './nomi.js';

const ALTEZZA = 44;
const SEGNI = ['(', ')', '[', ']', '{', '}', "'", '"', ':', '=', '_', '#', '+', '-', '*', '/', '<', '>', '.', ',', '\\'];

function rigaChi(alScelto) {
  const tasti = new Map(CHI.map(({ chi, nome, colore }) => [chi,
    el(`button.${colore}`, { type: 'button', role: 'radio', 'aria-checked': 'false', su: { click: () => alScelto(chi) } }, nome)]));
  const nodo = el('div.chi', { role: 'radiogroup', 'aria-label': 'Chi risponde' }, ...tasti.values());
  return {
    nodo,
    mostra(quali) {
      nodo.hidden = !quali;
      tasti.get('python').hidden = quali === 'ai';
    },
    segna: (scelto) => tasti.forEach((t, chi) => {
      t.setAttribute('aria-checked', String(chi === scelto));
      t.classList.toggle('scelta', chi === scelto);
    }),
  };
}

/** Le righe già scritte nella console, da richiamare come in un terminale. */
export function creaStoria(massimo = 200) {
  let righe = [];
  let posto = 0;
  let nuova = ''; // quella lasciata a metà per risalire: tornando giù si ritrova
  return Object.freeze({
    aggiungi(riga) {
      if (riga.trim() && righe.at(-1) !== riga) righe = [...righe, riga].slice(-massimo);
      posto = righe.length;
      nuova = '';
    },
    /** scritta: ciò che c'è adesso nella riga. */
    muovi(passo, scritta = '') {
      if (posto === righe.length) nuova = scritta;
      posto = Math.max(0, Math.min(righe.length, posto + passo));
      return righe[posto] ?? nuova;
    },
  });
}

/** Che cosa si scrive in ogni schermata. `chi`: tra chi si sceglie; `vuoto`: Invio vale anche senza testo; `tiene`: ciò che è scritto resta se si cambia schermata. */
const RIGHE = Object.freeze({
  parla: { segnaposto: 'Scrivi qui', tasto: 'Invio', chi: 'tutti', tiene: true },
  python: { segnaposto: 'Scrivi Python', tasto: 'Invio', chi: 'tutti', python: true, vuoto: true, tiene: true },
  giochi: { segnaposto: 'Descrivi un gioco nuovo', tasto: 'Crea', chi: 'ai', tiene: true },
  modifica: { segnaposto: 'Che cosa cambio?', tasto: 'Cambia', chi: 'ai', tiene: true },
  app: { segnaposto: 'Cerca un’app', tasto: 'Apri', minuscole: true },
});

/**
 * su: { invia(testo), ferma(), scegli(chi), cambia(testo), entra() }; entra: il proprietario sta per scrivere.
 * Una riga sola per tutte le schermate, sempre nello stesso posto.
 */
export function creaScrivi(su) {
  const campo = el('textarea', { rows: 1, enterkeyhint: 'send', spellcheck: 'false' });
  const segno = el('img.segno', { src: 'img/prompt.svg', alt: '>>>' });
  const invia = el('button.invia', { type: 'button', disabled: true });
  const storia = creaStoria();
  const lasciati = new Map(); // ciò che è rimasto scritto in ogni schermata, e per ogni gioco che si voleva cambiare
  let quale = '/';
  let riga = {};
  let occupata = false;

  const vuoto = () => campo.value.trim() === '';
  const adatta = () => {
    campo.style.height = `${ALTEZZA}px`;
    campo.style.height = `${Math.min(132, Math.max(ALTEZZA, campo.scrollHeight))}px`;
    invia.disabled = !occupata && vuoto() && !riga.vuoto;
    invia.textContent = occupata ? 'Ferma' : riga.tasto;
    invia.dataset.fa = occupata ? 'ferma' : 'manda';
  };
  const invita = (testo) => {
    campo.placeholder = testo;
    campo.setAttribute('aria-label', testo);
  };
  const metti = (testo) => {
    campo.value = testo;
    adatta();
    su.cambia?.(testo);
  };

  const manda = () => {
    const testo = campo.value;
    const era = { quale, riga };
    if (occupata || (vuoto() && !riga.vuoto) || su.invia(testo) === false) return;
    if (era.riga.python) storia.aggiungi(testo);
    lasciati.delete(era.quale);
    if (quale === era.quale) metti(''); // mandando può essere cambiata la schermata, con ciò che lì era rimasto scritto
  };

  const inserisci = (testo) => {
    campo.setRangeText(testo, campo.selectionStart, campo.selectionEnd, 'end');
    adatta();
    campo.focus();
  };

  const richiama = (passo) => {
    metti(storia.muovi(passo, campo.value));
    campo.setSelectionRange(campo.value.length, campo.value.length);
  };

  campo.addEventListener('focus', () => su.entra());
  campo.addEventListener('input', () => {
    adatta();
    su.cambia?.(campo.value);
  });
  campo.addEventListener('keydown', (e) => {
    // 229: il tasto è della tastiera, che sta ancora componendo la parola. Non basta guardare e.isComposing:
    // la tastiera di Android preme Invio con l'ultima parola ancora sottolineata, e quell'Invio vuol dire "manda"
    if (e.keyCode === 229) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      manda();
    } else if (riga.python && e.key === 'Tab') {
      e.preventDefault();
      inserisci('    ');
    } else if (riga.python && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && !campo.value.includes('\n')) {
      e.preventDefault();
      richiama(e.key === 'ArrowUp' ? -1 : 1);
    }
  });
  invia.addEventListener('click', () => (occupata ? su.ferma() : manda()));

  // premere un tasto dei simboli non deve chiudere la tastiera
  const simbolo = (scritta, nome, funzione) => el('button', { type: 'button', 'aria-label': nome, su: { pointerdown: (e) => e.preventDefault(), click: funzione } }, scritta);
  const segni = el('div.segni', { hidden: true, role: 'group', 'aria-label': 'Simboli per Python' },
    simbolo('↑', 'Riga di prima', () => richiama(-1)), simbolo('↓', 'Riga dopo', () => richiama(1)), simbolo('⇥', 'Rientro', () => inserisci('    ')),
    SEGNI.map((s) => simbolo(s, s, () => inserisci(s))));

  const chi = rigaChi((nome) => su.scegli(nome));
  const nodo = el('div.basso', {}, el('div.fila'), chi.nodo, segni,
    el('div.scrivi', {}, segno, el('div.campo', {}, campo, el('img.cursore', { src: 'img/cursore.svg', alt: '' })), invia));

  return Object.freeze({
    nodo,
    /** Prepara la riga per una schermata (null: nessuna riga), `di` che cosa. Ciò che era scritto in un'altra non finisce qui. */
    scena(nome, di = '') {
      const nuova = `${nome ?? ''}/${di}`;
      if (quale === nuova) return;
      if (riga.tiene && campo.value) lasciati.set(quale, campo.value);
      else lasciati.delete(quale);
      quale = nuova;
      riga = RIGHE[nome] ?? {};
      nodo.hidden = !nome;
      if (!nome) return;
      chi.mostra(riga.chi);
      segni.hidden = !riga.python;
      campo.classList.toggle('codice-py', Boolean(riga.python));
      invita(riga.segnaposto);
      campo.setAttribute('autocapitalize', riga.python || riga.minuscole ? 'none' : 'sentences');
      campo.setAttribute('autocomplete', riga.python ? 'off' : 'on'); // spento, Android toglie i suggerimenti della tastiera
      metti(lasciati.get(quale) ?? '');
    },
    /** Che cosa scrivere adesso, se non è quello di sempre. */
    aiuto(testo) {
      if (riga.segnaposto) invita(testo ?? riga.segnaposto);
    },
    /** Una domanda che non è partita torna dov'era stata scritta, se intanto lì non si è scritto altro. */
    rendi(nome, testo) {
      const dove = `${nome}/`;
      if (dove !== quale) lasciati.set(dove, lasciati.get(dove) || testo);
      else if (vuoto()) metti(testo);
    },
    chi: chi.segna,
    occupata(si) {
      occupata = si;
      segno.src = si ? 'img/prompt-spento.svg' : 'img/prompt.svg';
      adatta();
    },
    lascia: () => campo.blur(),
  });
}
