// Le cose che stanno bene insieme in ogni posto: riempiono ciò che la richiesta non dice.
import { gruppoDi, trovaCosa } from './cose.js';

// chi gioca | che cosa si prende | che cosa si evita | la musica. La prima cosa di ogni elenco ha una figura fatta a mano: serve se gli emoji non si possono disegnare.
const ELENCO = {
  oro: 'carrello gatto drago robot pirata scimmia | moneta gemma chiave corona anello | bomba teschio ragno vipera | allegra',
  spazio: 'navicella robot astronauta gatto | stella gemma batteria pianeta | meteora ufo alieno buco+nero | spaziale',
  mare: 'pesce delfino tartaruga foca | gemma moneta conchiglia corallo | granchio bomba medusa squalo | calma',
  bosco: 'ape gatto drago volpe riccio scoiattolo orso | mela goccia chiave fungo fragola carota | ragno spina fulmine lupo | allegra',
  fuoco: 'drago razzo cuore diavolo | goccia gemma moneta uovo | meteora teschio bomba fiamma | tesa',
  ghiaccio: 'gatto robot cuore pinguino foca | stella gemma batteria fiocco | spina fulmine granchio orso | calma',
  citta: 'robot macchina carrello gatto cane moto | batteria chiave nota moneta pizza gelato | auto fulmine bomba ufo | eroica',
  notte: 'fantasma gatto ape cuore gufo strega | stella chiave nota caramella | teschio ragno fulmine pipistrello vampiro | spaziale',
};
const cosa = (nome) => { const { nome: n, emoji } = trovaCosa(nome.replace('+', ' ')); return Object.freeze({ nome: n, emoji }); };
/** INSIEME[tema] = { giocatore, buono, cattivo: elenchi di { nome, emoji }, musica } */
export const INSIEME = Object.freeze(Object.fromEntries(Object.entries(ELENCO).map(([tema, testo]) => {
  const [giocatore, buono, cattivo, [musica]] = testo.split(' | ').map((t) => t.split(' '));
  return [tema, Object.freeze({ giocatore: giocatore.map(cosa), buono: buono.map(cosa), cattivo: cattivo.map(cosa), musica })];
})));

// dove sta di casa chi gioca: prima il suo emoji, poi il suo gruppo
const CASE = { spazio: '🚀 🛸 👽 👾 🧑‍🚀', mare: '🚢 ⛵ 🚤 🛶 🧜‍♀️ 🏴‍☠️ 🏄 🏊', ghiaccio: '🐧 ⛄ 🎅 ⛷️', notte: '🐈 🦇 🦉 🧙 🧙‍♀️', fuoco: '🐉 ❤️ 😈', oro: '🛒 🤴 👸 🤺 🤠 🐪', citta: '🐕 🐀 🤖', bosco: '🚜 🚂 🧚 🧝' };
const DI_GRUPPO = { animale: 'bosco', marino: 'mare', insetto: 'bosco', persona: 'citta', mostro: 'notte', veicolo: 'citta', spaziale: 'spazio', tesoro: 'oro', natura: 'bosco' };
const PER_EMOJI = new Map(Object.entries(CASE).flatMap(([tema, emoji]) => emoji.split(' ').map((e) => [e, tema])));
/** Il posto più adatto a una cosa, oppure null. */
export const casaDi = (c) => PER_EMOJI.get(c.emoji) ?? DI_GRUPPO[gruppoDi(c)] ?? null;
