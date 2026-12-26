// Ciò che si legge deve essere ciò che c'è: i caratteri che non si vedono, o che girano il verso del testo, si scrivono per esteso.
// Vale per codice, comandi, ricordi e domande. Conferme.java fa lo stesso nelle finestre del telefono.

const NASCOSTI = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\ufff9-\ufffb\u{1d173}-\u{1d17a}\u{e0000}-\u{e0fff}]/gu;
// due scelte e non una classe sola: con la classe V8 14.6 non trova più gli emoji di due unità in fondo al testo
const FINISCE_IN_EMOJI = /(?:\p{Extended_Pictographic}|\p{Emoji_Modifier})\ufe0f?$/u;

/** Dentro una faccina composta il legame e la variante fanno parte del disegno. */
const fannoLaFaccina = (c, i, tutto) => (c === '\u200d' || c === '\ufe0f')
  && (FINISCE_IN_EMOJI.test(tutto.slice(Math.max(0, i - 3), i)) || tutto[i + 1] === '\u20e3');

export const visibile = (testo) => String(testo).replace(NASCOSTI, (c, i, tutto) => (fannoLaFaccina(c, i, tutto) ? c
  : `⟨U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}⟩`));
