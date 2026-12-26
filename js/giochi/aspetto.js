// Dal nome di una cosa alla sua figura di LED, nel ruolo che ha nel gioco.
import { aMano, suStrada } from './cose.js';
import { figuraPer } from './emoji.js';
import { INSIEME } from './insieme.js';

const tinge = (figura, colori) => (typeof figura[0] === 'string' ? figura.map((r) => [...r].map((c) => colori[c] ?? c).join('')) : figura.map((f) => tinge(f, colori)));

// ---- dall'alto, sulla strada ----
// Il colore della carrozzeria e quello della striscia; le moto hanno un disegno loro.
const CARROZZERIE = { '🚕': 'yd', '🚓': 'bw', '🚑': 'wr', '🚒': 'ry', '🚚': 'os', '🚌': 'gw', '🚐': 'cw', '🚜': 'lo', '🏎️': 'rw' }, MOTO = new Set(['🏍️', '🛵']);
const NEMICHE = 'p';
function dallAlto(ruolo, cosa, avversario, { DALL_ALTO }) {
  const [corpo, striscia] = CARROZZERIE[cosa.emoji] ?? 'rw', moto = MOTO.has(cosa.emoji);
  if (ruolo === 'giocatore') return moto ? DALL_ALTO.giocatore.moto : tinge(DALL_ALTO.giocatore.macchina, { r: corpo, w: striscia });
  const suo = CARROZZERIE[avversario.emoji]?.[0] ?? 'r', colore = CARROZZERIE[cosa.emoji] && corpo !== suo ? corpo : NEMICHE;   // il traffico non ha mai il colore di chi guida
  return tinge(moto ? DALL_ALTO.cattivo.moto : DALL_ALTO.cattivo.auto, { p: colore });
}

// ---- nemici uguali a chi gioca ----
const CHIARI = [...'wsyflc'], ALTRI = [...'orgbtnmpd'];
const tinta = (chiaro, scuro) => Object.fromEntries([...CHIARI.map((c) => [c, chiaro]), ...ALTRI.map((c) => [c, scuro])]), VIOLA = tinta('m', 'p'), ROSSO = tinta('o', 'r');
const giaViola = (figura) => { const led = figura.flat().join('').replace(/[.k]/g, ''); return led.replace(/[^p]/g, '').length * 5 > led.length * 2; };
/** Lo stesso emoji in due ruoli: il cattivo diventa il gemello viola, o rosso se viola lo è già, altrimenti non si distinguono. */
const gemello = (figura) => tinge(figura, giaViola(figura) ? ROSSO : VIOLA);

/** { giocatore, buono, cattivo } di una scheda, come li vogliono i modelli. figure: il modulo figure.js. */
export function figureDi(s, { disegna, figure }) {
  const { FIGURE } = figure, mano = (ruolo, cosa) => FIGURE[ruolo][aMano(ruolo, cosa.nome)] ?? null;
  const riserva = (ruolo) => INSIEME[s.tema][ruolo].map((c) => mano(ruolo, c)).find(Boolean);
  function figura(ruolo) {
    const cosa = s[ruolo];
    if (s.meccanica === 'corsie' && ruolo !== 'buono' && suStrada(cosa)) return dallAlto(ruolo, cosa, s.giocatore, figure);
    const mia = mano(ruolo, cosa), sua = mia ?? figuraPer(ruolo, cosa.emoji, disegna);
    if (!sua) return riserva(ruolo);
    if (ruolo !== 'cattivo' || (mia && mano('giocatore', s.giocatore))) return sua;   // due figure fatte a mano sono già diverse
    return [s.giocatore.emoji, s.buono.emoji].includes(cosa.emoji) ? gemello(sua) : sua;
  }
  return { giocatore: figura('giocatore'), buono: figura('buono'), cattivo: figura('cattivo') };
}
