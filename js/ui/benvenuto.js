// Che cosa si legge prima della prima domanda, e che cosa si può fare quando una risposta non è arrivata in fondo.

import { nomeAi } from './nomi.js';

export const SERVIZIO = Object.freeze({ claude: 'claude', chatgpt: 'openai' });

const CON_CHIAVE = Object.keys(SERVIZIO);
const CONTINUABILI = new Set(['tagliata', 'troppi_passi', 'spesa', 'fermata']);
const GIOCO = /^(?:crea|modifica)_gioco$/;
const CHIAVE_DA_RIFARE = /(?:mettine una nuova|poi mettila|inseriscila di nuovo) nelle opzioni/i;

const presentazione = ({ versione, android }) => `GOLD${versione ? ` ${versione}` : ''} su iPhone.`;

/** Le AI nominate da un avviso che chiede di cambiare la chiave. */
export const chiaviDaRifare = ({ da, avviso }) => (CHIAVE_DA_RIFARE.test(avviso ?? '') ? CON_CHIAVE.filter((ai) => da === ai || avviso.includes(nomeAi(ai))) : []);

/** Un gioco fermato a metà, o non riuscito per qualcosa che può passare, non si «continua»: si rifà la domanda. Lo stesso per l'AI del telefono fermata prima di parlare. */
function daRifare({ da, motivo, parti = [] }) {
  const gioco = parti.findLast((p) => p.tipo === 'strumento' && GIOCO.test(p.nome)), aMeta = Boolean(gioco) && gioco.stato !== 'fatto';
  if (motivo === 'fatta') return da === 'gold' && aMeta && /\briprova\b/i.test(gioco.testo ?? '');
  return motivo === 'fermata' && (aMeta || (da === 'telefono' && !parti.some((p) => p.tipo === 'testo' && p.testo.trim())));
}

/**
 * info() → { versione, android, chiavi }. invia(testo) manda una domanda.
 * mettiChiave(servizio) apre la finestra protetta e rende true se è stata salvata una chiave nuova.
 */
export function creaBenvenuto({ apriOpzioni, info, mettiChiave, invia }) {
  const presente = (ai) => Boolean(info().chiavi?.[SERVIZIO[ai]]?.presente);
  const manca = (modo) => (modo === 'fusione' ? CON_CHIAVE : [modo]).filter((ai) => SERVIZIO[ai] && !presente(ai));
  /** poi(): che cosa fare appena la chiave nuova c'è. */
  const chiave = (verbo, ai, poi = () => {}) => ({ testo: `${verbo} la chiave di ${nomeAi(ai)}`, fai: async () => { if (await mettiChiave(SERVIZIO[ai])) poi(); } });

  return Object.freeze({
    /** { testo, tasto:{testo, fai}|null, idee } */
    benvenuto(modo) {
      const mancano = manca(modo);
      if (mancano.length && !(modo === 'fusione' && mancano.length === 1)) {
        return {
          testo: `Per parlare con ${mancano.map(nomeAi).join(' e ')} serve la chiave del tuo account.\nLa scrivi una volta sola in una finestra protetta: resta cifrata su questo iPhone.`,
          tasto: chiave('Metti', mancano[0]), idee: false,
        };
      }
      const chi = presentazione(info());
      if (CON_CHIAVE.some(presente)) return { testo: `${chi}\nScrivi una domanda, oppure tocca un’idea.`, tasto: null, idee: true };
      return {
        testo: `${chi}\n${info().ai ? 'L’AI dell’iPhone è pronta, anche senza internet.' : 'Giochi, conti, promemoria e Python funzionano già. Per chiacchierare scarica l’AI gratuita: resta nell’iPhone e funziona anche senza internet.'}`,
        tasto: info().ai ? null : { testo: 'Scarica l’AI', fai: apriOpzioni }, idee: true,
      };
    },
    /** I tasti sotto una risposta non arrivata in fondo: [{ testo, fai }]. Messa la chiave che mancava, la domanda riparte da sola. */
    rimedi(voce, domanda) {
      if (domanda && daRifare(voce)) return [{ testo: 'Riprova', fai: () => invia(domanda) }];
      if (CONTINUABILI.has(voce.motivo)) return [{ testo: 'Continua', fai: () => invia('Continua da dove eri rimasto.') }];
      if (voce.motivo !== 'guasto') return [];
      const riparti = () => { if (domanda && !manca(voce.da).length) invia(domanda); };
      const mancano = manca(voce.da);
      const basta = !mancano.length || (voce.da === 'fusione' && mancano.length === 1); // la Fusione lavora anche con una sola
      return [
        ...(mancano.length ? [chiave('Metti', mancano[0], riparti)] : chiaviDaRifare(voce).map((ai) => chiave('Cambia', ai, riparti))),
        ...(domanda && basta ? [{ testo: 'Riprova', fai: () => invia(domanda) }] : []),
      ];
    },
  });
}
