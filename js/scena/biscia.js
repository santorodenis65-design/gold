// Il serpente attorno allo schermo: un giro intero a ogni messaggio, poi segue l'AI finché risponde. Il corpo è fatto di ciò che GOLD ha imparato.

import { stadio } from './livelli.js';
import { LUNGO, confine, creaVestito, giroSchermo, occhiDi, stendi } from './serpente.js';

const SPARISCE = 2800, SFUMA = 1300; // finita la risposta fa ancora un po' di strada, poi svanisce
const COMPARE = 450;
const GIRO = 3.2; // secondi per un giro intero
const FESTA = 2600; // quanto brilla una squama nuova
const PARTENZA = 900; // sul lato destro, vicino al tasto che ha mandato il messaggio

/** Quanto è visibile: compare in fretta, e finita la risposta se ne va piano. */
export const presenza = (ora, da, fine) => Math.min(1, (ora - da) / COMPARE) * (fine === null ? 1 : Math.min(1, Math.max(0, (SPARISCE - ora + fine) / SFUMA)));

/** Punti al secondo. `resta`: quanta strada manca al giro partito con l'ultimo messaggio. */
export function passo({ fa, fine, resta, strada, ora }) {
  if (resta > 0) return (strada / GIRO) * Math.min(1, 0.3 + resta / 900); // di corsa, e rallenta arrivando
  const calmo = fine !== null ? 170 : fa === 'parla' ? 130 : 300;
  return calmo * (0.78 + 0.22 * Math.sin(ora / 380)); // a spinte, come chi striscia
}

/** Quanto è acceso il corpo a `u` punti dal muso, `dopo` millisecondi da una crescita: la squama nuova, o un'onda su tutto il corpo se il materiale è completo. */
export function lampo({ dopo, completo, inizio, fine }) {
  if (dopo < 0 || dopo > FESTA) return () => 0;
  if (completo) return (u) => Math.exp(-(((u - (dopo / FESTA) * (LUNGO + 240) + 120) / 60) ** 2));
  const k = Math.sin((dopo / FESTA) * Math.PI) * (0.7 + 0.3 * Math.sin(dopo / 90));
  return (u) => (u >= inizio && u <= fine ? k : 0);
}

/** Dove si trova e che cosa fa, senza disegnarlo. Rende sempre uno stato nuovo. */
export const NASCOSTO = Object.freeze({ chi: 'telefono', fa: 'riposo', testa: PARTENZA, da: null, fine: null, corsa: 0, resta: 0 });
export const inVista = (b, ora) => b.da !== null && (b.fine === null || ora - b.fine < SPARISCE);

export function cambia(b, { fa, chi = b.chi, ora }) {
  if (fa !== 'riposo') return { ...b, fa, chi, fine: null, da: inVista(b, ora) ? b.da : ora };
  return { ...b, fa, fine: b.resta > 0 || b.fine !== null ? b.fine : ora };
}
/** Un giro da dove si trova. Un altro messaggio lo ricomincia, non ne aggiunge uno. */
export const corri = (b, { strada, ora }) => ({ ...b, resta: Math.max(strada, b.resta), fine: null, da: inVista(b, ora) ? b.da : ora });

export function avanza(b, { secondi, strada, ora }) {
  const corsa = b.corsa + (passo({ ...b, strada, ora }) - b.corsa) * Math.min(1, secondi * (b.resta > 0 ? 9 : 4));
  const resta = Math.max(0, b.resta - corsa * secondi);
  // la risposta può arrivare prima della fine del giro: il giro si finisce lo stesso, poi se ne va
  const finito = b.resta > 0 && resta === 0 && b.fa === 'riposo';
  return { ...b, corsa, resta, fine: finito ? ora : b.fine, testa: (b.testa + corsa * secondi) % (strada * 1000) };
}

export function creaBiscia() {
  const tela = Object.assign(document.createElement('canvas'), { id: 'serpente' });
  tela.setAttribute('aria-hidden', 'true');
  document.body.append(tela);
  const penna = tela.getContext('2d');
  const adesso = () => performance.now();
  let b = NASCOSTO, squame = 0, vestiti = new Map(), festa = { da: -Infinity }, sporco = false;
  let giro = giroSchermo(innerWidth, innerHeight, { bordo: 11, raggio: 47, onda: 3.5 });
  const vestito = (occhio) => vestiti.get(occhio) ?? vestiti.set(occhio, creaVestito(stadio(squame), occhio)).get(occhio);
  const spoglia = () => { vestiti = new Map(); };

  function pulisci() {
    const punti = Math.min(devicePixelRatio, 2), w = Math.round(innerWidth * punti), h = Math.round(innerHeight * punti);
    if (tela.width !== w || tela.height !== h) Object.assign(tela, { width: w, height: h });
    penna.setTransform(punti, 0, 0, punti, 0, 0);
    penna.clearRect(0, 0, innerWidth, innerHeight);
    sporco = false;
  }
  tela.addEventListener('contextrestored', spoglia); // con la tela si perdono anche le pelli già disegnate

  return Object.freeze({
    fa: (fa, chi) => { b = cambia(b, { fa, chi, ora: adesso() }); },
    giro: () => { b = corri(b, { strada: giro.strada, ora: adesso() }); },
    /** Quante cose sa GOLD. `festeggia`: la squama nuova si vede arrivare. Rende true se si è completato un materiale. */
    cresce(quante, festeggia) {
      const prima = stadio(squame), dopo = stadio(quante), completo = festeggia && dopo.completi > prima.completi;
      squame = quante;
      spoglia();
      if (!festeggia) return false;
      const ora = adesso();
      festa = { da: ora, completo, inizio: confine(Math.max(0, dopo.fatte - 1), dopo.su), fine: confine(dopo.fatte, dopo.su) };
      b = corri(b, { strada: giro.strada * (completo ? 1 : 0.6), ora });
      return completo;
    },
    misura() { giro = giroSchermo(innerWidth, innerHeight, { bordo: 11, raggio: 47, onda: 3.5 }); sporco = true; },
    /** Lo schermo non si vede: la memoria della grafica si restituisce. */
    nascondi: spoglia,
    sparisci() { b = NASCOSTO; if (sporco) pulisci(); },
    inVista: () => inVista(b, adesso()),
    disegna(ora, secondi) {
      if (sporco) pulisci();
      if (!inVista(b, ora)) return;
      if (tela.width !== Math.round(innerWidth * Math.min(devicePixelRatio, 2))) pulisci();
      b = avanza(b, { secondi, strada: giro.strada, ora });
      tela.style.opacity = Math.max(0, presenza(ora, b.da, b.fine)); // sfuma tutto insieme, senza che si vedano le giunte del corpo
      const occhi = occhiDi(b.chi), luce = lampo({ ...festa, dopo: ora - festa.da });
      occhi.forEach((occhio, i) => stendi(penna, vestito(occhio), giro.dove, b.testa + (i * giro.strada) / occhi.length, { ora: ora + i * 700, lampo: luce }));
      sporco = true;
    },
  });
}
