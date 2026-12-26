// L'evoluzione del serpente: ogni cosa imparata è una squama. Finito un materiale si ricomincia dalla testa con quello dopo.

/** Le squame che servono a completare ogni materiale, dal primo all'ultimo. */
export const LIVELLI = Object.freeze([['oro', 12], ['diamante', 24], ['rubino', 36], ['smeraldo', 48], ['galassia', 60]].map(([nome, squame]) => Object.freeze({ nome, squame })));

/** {completi, sotto, sopra, fatte, su}: di che cosa è fatto il corpo, e quante squame nuove ha sopra. */
export function stadio(quante) {
  let resto = Math.max(0, Math.floor(Number(quante) || 0));
  for (const [i, l] of LIVELLI.entries()) {
    if (resto < l.squame) return { completi: i, sotto: LIVELLI[i - 1]?.nome ?? 'avorio', sopra: l.nome, fatte: resto, su: l.squame };
    resto -= l.squame;
  }
  const ultimo = LIVELLI.at(-1);
  return { completi: LIVELLI.length, sotto: ultimo.nome, sopra: ultimo.nome, fatte: ultimo.squame, su: ultimo.squame };
}

const DI = { oro: 'd’oro', diamante: 'di diamante', rubino: 'di rubino', smeraldo: 'di smeraldo', galassia: 'di galassia' };
const grande = (t) => t[0].toUpperCase() + t.slice(1);

/** «3 squame d’oro su 12», e che cosa succede dopo. */
export function racconta(quante) {
  const s = stadio(quante), mancano = s.su - s.fatte;
  if (s.completi === LIVELLI.length) return { titolo: 'Il tuo serpente è una galassia', sotto: `Ha raggiunto l’ultimo livello. GOLD ha imparato ${quante.toLocaleString('it-IT')} cose.` };
  const dopo = LIVELLI[s.completi + 1]?.nome;
  const titolo = s.fatte === 0 ? (s.completi ? `Il tuo serpente è tutto ${DI[s.sotto]}` : 'Il tuo serpente è appena nato') : `${s.fatte} ${s.fatte === 1 ? 'squama' : 'squame'} ${DI[s.sopra]} su ${s.su}`;
  return { titolo, sotto: `Ogni cosa che GOLD impara è una squama. Ancora ${mancano} e sarà tutto ${DI[s.sopra]}${dopo ? `, poi passa a ${dopo}` : ''}.` };
}

/** Che cosa dire quando un materiale si completa; vuoto se non è successo. */
export function traguardo(prima, dopo) {
  const a = stadio(prima).completi, b = stadio(dopo).completi;
  if (b <= a) return '';
  const nuovo = LIVELLI[b]?.nome;
  return `Il serpente è tutto ${DI[LIVELLI[b - 1].nome]}!${nuovo ? ` ${grande(nuovo)}, si comincia.` : ''}`;
}
