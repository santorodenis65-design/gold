// La copertina di un gioco: lo si fa girare di nascosto per qualche secondo di gioco e si tiene la schermata più ricca.
import { riduci, ricchezza } from '../ui/copertina.js';

const PUNTI = 90 * 193;
const PASSI = 4; // sessantesimi di secondo per messaggio
const SCATTI = 330; // circa 22 secondi di gioco
const OGNI = 6;
const TEMPO = 6000;

/** Numeri a caso che si ripetono uguali: la stessa cartuccia ha sempre la stessa foto. */
const creaCaso = (seme) => {
  let s = seme >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
};

/** Un giocatore semplice: muove il dito, tocca, striscia e preme i tasti secondo i comandi del gioco. */
function creaGesti(comandi, caso) {
  const tra = (da, fino) => da + caso() * (fino - da);
  const tasti = comandi.some((c) => c === 'lr' || c === 'a' || c === 'ab');
  const trascina = comandi.includes('drag') || comandi.includes('stick');
  let dito = null; // { x, y, versoX, versoY }
  return (n) => {
    const dita = [];
    if (n % 8 === 0) {
      const x = tra(6, 84);
      if (comandi.includes('tap')) dita.push([0, 2, x, tra(30, 165)], [2, 2, x, 100]);
      if (comandi.includes('swipe')) {
        const [vx, vy] = [[30, 0], [-30, 0], [0, 30], [0, -30]][Math.floor(caso() * 4)];
        dita.push([0, 3, 45, 100], [1, 3, 45 + vx, 100 + vy], [2, 3, 45 + vx, 100 + vy]);
      }
      if (tasti) dita.push([0, 4, x, 182], [2, 4, x, 182]);
    }
    if (trascina) {
      if (!dito) {
        dito = { x: 45, y: 150, versoX: 45, versoY: 150 };
        dita.push([0, 1, 45, 150]);
      }
      if (n % 14 === 0) dito = { ...dito, versoX: tra(10, 80), versoY: tra(110, 165) };
      dito = { ...dito, x: dito.x + (dito.versoX - dito.x) / 4, y: dito.y + (dito.versoY - dito.y) / 4 };
      dita.push([1, 1, dito.x, dito.y]);
    }
    return dita;
  };
}

/** → il testo della copertina, oppure null se il gioco non parte o si guasta. Non rifiuta per colpa del gioco. */
export async function fotografa(codice, { preparaArena, creaWorker = (indirizzo) => new Worker(indirizzo), segnale, seme = 7, tempo = TEMPO } = {}) {
  const { indirizzo } = await preparaArena(codice);
  if (segnale?.aborted) return null;
  return new Promise((bene) => {
    const w = creaWorker(indirizzo);
    const caso = creaCaso(seme);
    let gesti = null;
    let migliore = null;
    let voto = -1;
    let n = 0;
    const basta = (foto) => {
      clearTimeout(orologio);
      segnale?.removeEventListener('abort', annulla);
      w.onmessage = null;
      w.onerror = null;
      w.terminate();
      bene(foto);
    };
    const annulla = () => basta(null);
    const orologio = setTimeout(() => basta(migliore), tempo);
    segnale?.addEventListener('abort', annulla, { once: true });

    const parti = () => w.postMessage({ t: 'start', seed: seme, level: 1, best: 0, save: null, diff: 'normale' });
    const avanti = (buf, dita) => w.postMessage({ t: 'step', steps: PASSI, dita, tilt: [0, 0], buf }, [buf]);
    const guarda = ({ buf, st }) => {
      if (st.phase !== 'play' || st.time < 2 || n % OGNI) return;
      const foto = riduci(new Uint8Array(buf));
      const suo = ricchezza(foto);
      if (suo <= voto) return;
      voto = suo;
      migliore = foto;
    };

    w.onerror = (e) => { e.preventDefault?.(); basta(null); };
    w.onmessage = ({ data: m }) => {
      if (m?.t === 'guasto') basta(null);
      else if (m?.t === 'ready' && !gesti) {
        gesti = creaGesti(m.meta.controls ?? [], caso);
        parti();
        avanti(new ArrayBuffer(PUNTI), []);
      } else if (m?.t === 'frame') {
        guarda(m);
        n += 1;
        if (n >= SCATTI) basta(migliore);
        else if (m.st.phase === 'title') avanti(m.buf, n % 6 ? [] : [[0, 9, 45, 100], [2, 9, 45, 100]]);
        else if (m.st.phase === 'over' || m.st.phase === 'win') { parti(); avanti(m.buf, []); } else avanti(m.buf, gesti(n));
      }
    };
  });
}
