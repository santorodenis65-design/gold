// Il gioco in primo piano: la sua cornice chiusa, il record, l'inclinazione, l'uscita.
const PAZIENZA = 8000;
const crea = (tag, classe, testo = '') => Object.assign(document.createElement(tag), { className: classe, textContent: testo });
/** Dentro un blocco <script> di dati nessun testo può chiudere il blocco. */
const chiuso = (v) => JSON.stringify(v).replace(/</g, '\\u003c');

/** quandoCambia(aperta): la pagina sotto riposa mentre si gioca. notizia(gioco, che, testo). */
export function creaCabina({ quandoCambia, notizia, avvisa }) {
  let ora = null;

  function chiudi() {
    if (!ora) return;
    clearTimeout(ora.attesa);
    clearTimeout(ora.muto);
    removeEventListener('deviceorientation', inclina);
    ora.nodo.remove();
    ora = null;
    quandoCambia(false);
  }
  const manda = (dati) => ora?.cornice.contentWindow?.postMessage(dati, '*');
  const inclina = (e) => manda({ gold: 'inclina', beta: e.beta, gamma: e.gamma });

  /** Il gioco prima mette al sicuro il record, poi si chiude; se non risponde si chiude lo stesso. */
  function uscita() {
    if (!ora) return;
    manda({ gold: 'esci' });
    clearTimeout(ora.attesa);
    ora.attesa = setTimeout(chiudi, 600);
  }

  /** Su iPhone l'inclinazione si può leggere solo dopo un tocco e un sì. */
  function chiediInclinazione() {
    const permesso = globalThis.DeviceOrientationEvent?.requestPermission;
    if (!permesso) return addEventListener('deviceorientation', inclina);
    const tasto = crea('button', 'pieno cabina-inclina', 'Attiva l’inclinazione');
    tasto.type = 'button';
    tasto.addEventListener('click', async () => {
      tasto.remove();
      const esito = await DeviceOrientationEvent.requestPermission().catch(() => 'denied');
      if (esito === 'granted') addEventListener('deviceorientation', inclina);
      else avvisa('Senza quel permesso questo gioco non sente l’inclinazione.');
    });
    ora.nodo.append(tasto);
    return undefined;
  }

  addEventListener('message', (e) => {
    if (!ora || e.source !== ora.cornice.contentWindow) return;
    const { gold, testo } = e.data ?? {};
    if (gold === 'esci') setTimeout(chiudi, 0);
    else if (gold === 'comandi' && Array.isArray(testo)) {
      clearTimeout(ora.muto);
      if (testo.includes('tilt') && !ora.inclina) { ora.inclina = true; chiediInclinazione(); }
    } else if (gold === 'guasto') { clearTimeout(ora.muto); notizia(ora.gioco, gold, testo); } else if (gold === 'record' || gold === 'ricordi') notizia(ora.gioco, gold, testo);
  });

  return Object.freeze({
    uscita,
    aperta: () => Boolean(ora),
    apri(gioco, modello) {
      chiudi();
      const nodo = crea('div', 'cabina'), cornice = crea('iframe', 'cabina-gioco');
      cornice.setAttribute('sandbox', 'allow-scripts');
      cornice.allow = 'autoplay';
      cornice.title = gioco.titolo;
      cornice.addEventListener('load', () => cornice.focus());
      cornice.srcdoc = modello.replace('"@DATI@"', () => chiuso(gioco.dati)).replace('"@ARENA@"', () => chiuso(gioco.arena));
      nodo.append(cornice);
      document.body.append(nodo);
      ora = { nodo, cornice, gioco, attesa: 0, inclina: false,
        muto: setTimeout(() => { chiudi(); avvisa('Il gioco non è partito. Riprova.'); }, PAZIENZA) };
      quandoCambia(true);
    },
  });
}
