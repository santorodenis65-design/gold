// Piccoli aiuti per costruire la pagina senza HTML scritto a mano: il testo resta sempre testo.

/** el('button.tasto', { type: 'button', su: { click } }, 'Testo', altroNodo) */
export function el(nome, attributi = {}, ...figli) {
  const [etichetta, ...classi] = nome.split('.');
  const nodo = document.createElement(etichetta || 'div');
  if (classi.length) nodo.className = classi.join(' ');
  for (const [chiave, valore] of Object.entries(attributi)) {
    if (valore === null || valore === undefined || valore === false) continue;
    if (chiave === 'su') for (const [evento, funzione] of Object.entries(valore)) nodo.addEventListener(evento, funzione);
    else if (chiave === 'dati') Object.assign(nodo.dataset, valore);
    else if (valore === true) nodo.setAttribute(chiave, '');
    else nodo.setAttribute(chiave, String(valore));
  }
  nodo.append(...figli.flat().filter((f) => f !== null && f !== undefined && f !== false));
  return nodo;
}

export const tasto = (testo, funzione, altro = {}) => {
  const { classe = 'voce', ...attributi } = altro;
  return el(`button.${classe}`, { type: 'button', su: { click: funzione }, ...attributi }, testo);
};

const nomeDi = (nodo) => nodo.getAttribute('aria-label') ?? nodo.textContent;

/** Cambia il contenuto senza far perdere il punto a chi usa la voce o la tastiera: il tasto che aveva il fuoco lo riprende, o lo prende il più vicino. */
export function riempi(nodo, ...nuovo) {
  const prima = [...nodo.querySelectorAll('button, a')];
  const posto = prima.indexOf(document.activeElement);
  const nome = posto < 0 ? null : nomeDi(prima[posto]);
  nodo.replaceChildren(...nuovo.flat().filter(Boolean));
  if (nome === null) return;
  const tasti = [...nodo.querySelectorAll('button, a')];
  (tasti.find((t) => nomeDi(t) === nome) ?? tasti[Math.min(posto, tasti.length - 1)])?.focus({ preventScroll: true });
}

/** Un tasto «Copia» che dice «Copiato» solo quando è vero: `copia()` rende true se ci è riuscita. */
export function tastoCopia(copia) {
  let torna = null;
  const nodo = tasto('Copia', async () => {
    if (!await copia()) return;
    nodo.textContent = 'Copiato';
    clearTimeout(torna);
    torna = setTimeout(() => { nodo.textContent = 'Copia'; }, 1600);
  });
  return nodo;
}

const VOLTE_AL_SECONDO = 12;

/** Esegue al massimo dodici volte al secondo, senza perdere l'ultima chiamata. */
export function conCalma(funzione, aspetta = setTimeout) {
  let attesa = null;
  let ultima = -Infinity;
  const esegui = () => {
    attesa = null;
    ultima = performance.now();
    funzione();
  };
  const chiama = () => {
    if (attesa !== null) return;
    const manca = 1000 / VOLTE_AL_SECONDO - (performance.now() - ultima);
    if (manca <= 0) esegui();
    else attesa = aspetta(esegui, manca);
  };
  chiama.subito = () => {
    if (attesa !== null) clearTimeout(attesa);
    esegui();
  };
  return chiama;
}
