// Il nucleo d'oro e il serpente dietro le schermate del telefono: gli stessi del GOLD per PC, qui il nucleo è acceso attorno all'ora. Stanno sotto il testo e non prendono tocchi.
// Si ferma quando non si vede e quando nessuno tocca il telefono da un po': da fermo non consuma niente.

import { creaBiscia } from './biscia.js';
import { traguardo } from './livelli.js';
import { FORME, creaNucleo } from './nucleo.js';

const PASSO = 1000 / 30; // tempo tra due fotogrammi del nucleo
const SVELTO = 1000 / 60; // quando passa il serpente
const PRIMA_LEGGI = 2600; // il traguardo si dice dopo che si è letto che cosa ha imparato
const RIPOSA_DOPO = 20_000; // senza tocchi e senza AI al lavoro
const RALLENTA = 2500; // il movimento si spegne piano, non di scatto
const SEZIONI = ['parla', 'giochi', 'app', 'opzioni'];
const COME = Object.freeze({ riposo: { vita: 0.62, forza: 0 }, pensa: { vita: 1, forza: 1 }, parla: { vita: 1.2, forza: 0.55 } });

/** Il nucleo sta dietro ai LED. Grande nella schermata iniziale; altrove più raccolto, per lasciare pulito ciò che si legge. */
export function posa({ larga, casa, fa }) {
  const led = larga / 40, cima = (158 / 1440) * larga; // le misure del pannello in base.css
  const lavora = fa === 'riposo' ? 0 : 0.1;
  return casa ? { x: larga / 2, y: cima + 8.5 * led, r: larga * 0.56, luce: 0.5 + lavora, ...COME[fa] }
    : { x: larga / 2, y: cima + 4.5 * led, r: larga * 0.36, luce: 0.46 + lavora, ...COME[fa] };
}

/** Quanto corre il movimento: 1 mentre si usa il telefono o l'AI lavora, poi cala fino a 0. */
export const andatura = (fermoDa, lavora) => (lavora ? 1 : Math.min(1, Math.max(0, (RIPOSA_DOPO + RALLENTA - fermoDa) / RALLENTA)));

/** Il pannello LED di sempre, che ora avvisa anche il nucleo. */
export function conNucleo(pannello, scena) {
  return Object.freeze({
    ...pannello,
    riposo() { scena.fa('riposo'); pannello.riposo(); },
    // il serpente vero gira attorno allo schermo: sui LED, intanto, resta l'ora
    pensa(chi) { scena.fa('pensa', chi); pannello.pensa(chi, scena.conSerpente()); },
    parla(chi, quanti) { scena.fa('parla', chi); pannello.parla(chi, quanti); },
    messaggio(...a) { scena.saluta(); pannello.messaggio(...a); },
    giro: () => scena.giro(),
    /** Il corpo del serpente è ciò che GOLD ricorda: si veste adesso, e cresce a ogni cosa nuova. */
    async segui(memoria, avvisa) {
      memoria.quandoCresce((squame) => {
        scena.cresce(squame, true);
        const detto = traguardo(squame - 1, squame);
        if (detto) setTimeout(() => avvisa(detto), PRIMA_LEGGI);
      });
      try {
        scena.cresce(await memoria.squame(), false);
      } catch (e) {
        console.warn('serpente senza squame', e); // resta quello appena nato
      }
    },
    sezione: (nome) => scena.sezione(nome),
    basso(si) { scena.casa(!si); pannello.basso(si); },
    visibile(si) { scena.visibile(si); pannello.visibile(si); },
  });
}

/** Il nucleo sta dietro ai LED, dovunque siano: grandi all'inizio, piccoli nella barra in alto, di lato accanto a un titolo. */
function posaQui(stato) {
  const { left, top, width } = document.getElementById('led').getBoundingClientRect(), largo = document.body.clientWidth, m = posa({ larga: largo, ...stato });
  return { ...m, x: left + width / 2, y: top + ((stato.casa ? 8.5 : 4.5) * width) / 40, r: stato.casa ? m.r : largo * 0.31, luce: width ? m.luce : 0 }; // di traverso i LED non ci sono, e il nucleo nemmeno
}

function creaScena() {
  const poco = matchMedia('(prefers-reduced-motion: reduce)');
  const biscia = creaBiscia();
  let nucleo = null, acceso = false, visibile = true, chiesto = 0, prima = 0, primaBiscia = 0, toccato = performance.now();
  let stato = { casa: true, fa: 'riposo' }, partito = -Infinity;
  let t = 0, onda = 0, forma = [0, 0, 1], mira = [0, 0], sguardo = [0, 0];
  let ho = { ...posaQui(stato), vita: 0, luce: 0 };

  function avvicina(secondi) {
    const meta = posaQui(stato);
    const k = 1 - Math.exp(-secondi * 5.2);
    ho = Object.fromEntries(Object.entries(ho).map(([n, v]) => [n, v + (meta[n] - v) * k]));
    sguardo = sguardo.map((v, i) => v + (mira[i] - v) * k);
    forma = [forma[0], forma[1], Math.min(1, forma[2] + secondi * 1.9)];
    onda = onda > 0 && onda <= 1.1 ? onda + secondi * 0.95 : 0;
  }

  function quadro(adesso) {
    chiesto = 0;
    if (!visibile) return;
    if (globalThis.GOLD_REGIA) { // l'accensione dice dove sta il nucleo
      const p = globalThis.GOLD_REGIA({ ora: adesso, pronto: Boolean(nucleo) || !acceso });
      t += Math.min(0.1, (adesso - prima) / 1000);
      prima = primaBiscia = adesso;
      if (p) {
        const { onda: anello, ...posto } = p;
        ho = { ...ho, ...posto };
        nucleo?.disegna({ ...ho, t, onda: anello, sguardo: [0, 0], forma: [0, 0, 1] });
      }
      prossimo();
      return;
    }
    if (adesso - primaBiscia >= (adesso - partito < 3500 ? SVELTO : PASSO) - 3) {
      biscia.disegna(adesso, Math.min(0.1, (adesso - primaBiscia) / 1000));
      primaBiscia = adesso;
    }
    if (adesso - prima < (stato.fa === 'riposo' ? PASSO : PASSO * 1.5) - 3) { // mentre l'AI scrive, la grafica le lascia il posto
      prossimo(); return; }
    const secondi = Math.min(0.1, (adesso - prima) / 1000);
    const corre = andatura(adesso - toccato, stato.fa !== 'riposo');
    prima = adesso;
    t += secondi * corre;
    avvicina(secondi);
    nucleo?.disegna({ ...ho, t, onda, sguardo, forma });
    if (corre > 0 || biscia.inVista()) prossimo();
  }
  function prossimo() {
    if (!chiesto && visibile && !poco.matches) chiesto = requestAnimationFrame(quadro);
  }
  /** Con le animazioni ridotte: un'immagine ferma a ogni cambiamento. */
  function fermo() {
    if (!poco.matches) return;
    biscia.sparisci();
    ho = posaQui(stato);
    nucleo?.disegna({ ...ho, forza: 0, t: 4, onda: 0, sguardo: [0, 0], forma: [forma[1], forma[1], 1] });
  }
  /** Android può riprendersi la memoria della grafica mentre GOLD è aperto da giorni: si riparte da una tela nuova appena lo si guarda. */
  function accendi() {
    if (acceso) return;
    acceso = true;
    const tela = Object.assign(document.createElement('canvas'), { id: 'nucleo' });
    tela.setAttribute('aria-hidden', 'true');
    document.body.append(tela);
    const spegni = (perche) => {
      console.info(`nucleo spento: ${perche}`); // tutto il resto funziona lo stesso
      tela.remove();
      nucleo = null;
      acceso = false;
    };
    tela.addEventListener('webglcontextlost', () => {
      if (!tela.isConnected) return;
      spegni('la grafica è servita ad altro');
      setTimeout(() => { if (visibile) accendi(); }, 1000);
    });
    creaNucleo(tela, 'img', 1.5).then((n) => {
      if (!tela.isConnected) return;
      nucleo = n;
      svegliati();
    }, (errore) => { if (tela.isConnected) spegni(errore.message); });
  }
  const svegliati = () => {
    toccato = performance.now();
    prossimo();
    fermo();
  };

  addEventListener('resize', () => { biscia.misura(); svegliati(); });
  poco.addEventListener('change', svegliati);
  // il nucleo si sporge verso il dito, e se lo si tocca risponde con un'onda
  addEventListener('pointerdown', (e) => {
    mira = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1];
    if (Math.hypot(e.clientX - ho.x, e.clientY - ho.y) < ho.r * 0.6) onda = 0.02;
    svegliati();
  }, { passive: true });
  for (const fine of ['pointerup', 'pointercancel']) addEventListener(fine, () => { mira = [0, 0]; }, { passive: true });
  addEventListener('input', svegliati, { passive: true });
  accendi();
  prossimo(); // anche se il nucleo non parte

  return Object.freeze({
    fa(cosa, chi) {
      biscia.fa(cosa, chi);
      if (cosa === stato.fa) return;
      if (cosa === 'riposo' || stato.fa === 'riposo') onda = 0.02;
      stato = { ...stato, fa: cosa };
      svegliati();
    },
    conSerpente: () => !poco.matches,
    giro() { partito = performance.now(); biscia.giro(); svegliati(); },
    cresce(squame, festeggia) {
      if (biscia.cresce(squame, festeggia)) onda = 0.02;
      if (festeggia) svegliati();
    },
    casa(si) {
      if (si === stato.casa) return;
      stato = { ...stato, casa: si };
      svegliati();
    },
    /** Il nucleo prende la forma della sezione, e la schermata nuova arriva dal lato del suo tasto. */
    sezione(nome) {
      const nuova = FORME[nome] ?? 0;
      if (nuova === forma[1]) return;
      const posto = (n) => SEZIONI.findIndex((s) => FORME[s] === n);
      document.body.style.setProperty('--verso', posto(nuova) < posto(forma[1]) ? -1 : 1);
      forma = [forma[1], nuova, 0];
      svegliati();
    },
    saluta() { onda = 0.02; svegliati(); },
    visibile(si) {
      visibile = si;
      if (!si) { biscia.nascondi(); return; }
      accendi();
      svegliati();
    },
  });
}

/** Il GOLD per PC parte da queste stesse pagine ma ha già il suo palco: il suo pannello resta com'è. */
export function vesti(pannello) {
  if (pannello.sezione) return pannello;
  document.body.classList.add('con-nucleo');
  const firma = Object.assign(document.createElement('p'), { id: 'firma', textContent: 'by Raptor' });
  document.body.append(firma);
  return conNucleo(pannello, creaScena());
}
