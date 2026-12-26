// Le scelte del proprietario, conservate sul telefono.

import { creaFoglio } from '../agente/memoria.js';

const AI = ['telefono', 'claude', 'chatgpt', 'fusione'];
// `ultima`: la conversazione sullo schermo, { id, quando }; chi la usa la controlla con daRiprendere()
const VUOTE = Object.freeze({ versione: 1, chi: 'telefono', ai: 'telefono', web: true, ultima: null, modelli: Object.freeze({ telefono: null, claude: null, chatgpt: null }) });
const eNome = (v) => v === null || typeof v === 'string';
const valide = (d) => d?.versione === 1 && AI.includes(d.ai) && [...AI, 'python'].includes(d.chi) && typeof d.web === 'boolean'
  && typeof d.modelli === 'object' && d.modelli !== null && ['telefono', 'claude', 'chatgpt'].every((c) => eNome(d.modelli[c] ?? null));

/** `ora()` rende le preferenze già lette; `cambia(parte)` le aggiorna subito e le salva. */
export async function leggiPreferenze({ nativo, avvisa }) {
  const foglio = creaFoglio({ nativo, nome: 'preferenze', vuoto: VUOTE, valido: valide, avvisa });
  let ora = VUOTE;
  try {
    ora = await foglio.leggi();
  } catch (errore) {
    avvisa(`Preferenze non lette: ${errore.message}`);
  }
  return Object.freeze({
    ora: () => ora,
    async cambia(parte) {
      ora = { ...ora, ...parte, modelli: { ...ora.modelli, ...parte.modelli } };
      const nuove = ora;
      await foglio.cambia(() => ({ dati: nuove }));
    },
  });
}
