// Le chiavi di Claude e ChatGPT, cifrate nel deposito. La chiave che le apre non si può esportare; alla pagina si dice solo la fine.
import { DATI_NON_VALIDI, Errore } from './comune.js';
import { chiediChiave } from './dialoghi.js';

const FORME = { claude: /^sk-ant-[A-Za-z0-9_-]{20,300}$/, openai: /^sk-(?!ant-)[A-Za-z0-9_-]{20,300}$/ };
export const CHI = { claude: 'Claude', openai: 'ChatGPT' };
const DOVE = { claude: 'platform.claude.com', openai: 'platform.openai.com' };

const servizioDi = ({ servizio } = {}) => {
  if (!Object.hasOwn(FORME, servizio)) throw new Errore(DATI_NON_VALIDI, 'Servizio sconosciuto.');
  return servizio;
};
/** '' se ha la forma giusta, altrimenti che cosa non va. */
export function controllaChiave(nome, valore) {
  if (FORME[nome].test(valore)) return '';
  const altra = nome === 'claude' ? 'openai' : 'claude';
  if (FORME[altra].test(valore)) return `Questa è una chiave di ${CHI[altra]}, qui serve quella di ${CHI[nome]}.`;
  return `Non sembra una chiave di ${CHI[nome]}: deve cominciare con ${nome === 'claude' ? 'sk-ant-' : 'sk-'} e va copiata tutta.`;
}

export function creaChiavi(deposito, chiedi = chiediChiave) {
  const una = async (nome) => {
    const [lucchetto, busta] = await deposito.guarda('chiavi', (t) => Promise.all([t.leggi('lucchetto'), t.leggi(nome)]));
    if (!lucchetto || !busta) return null;
    try {
      return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: busta.iv }, lucchetto, busta.dati));
    } catch {
      return null; // rovinata: va rimessa
    }
  };
  async function salva(nome, valore) {
    const nuovo = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const lucchetto = await deposito.cambia('chiavi', async (t) => {
      const vecchio = await t.leggi('lucchetto');
      if (!vecchio) await t.scrivi('lucchetto', nuovo);
      return vecchio ?? nuovo;
    });
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const dati = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, lucchetto, new TextEncoder().encode(valore));
    await deposito.cambia('chiavi', (t) => t.scrivi(nome, { iv, dati }));
  }
  const stato = async () => Object.fromEntries(await Promise.all(Object.keys(FORME).map(async (nome) => {
    const valore = await una(nome);
    return [nome, { presente: valore !== null, fine: valore?.slice(-4) ?? '' }];
  })));
  return Object.freeze({
    stato,
    leggi: una,
    async inserisci(d) {
      const nome = servizioDi(d), valore = await chiedi(CHI[nome], DOVE[nome], (v) => controllaChiave(nome, v));
      if (valore !== null) await salva(nome, valore);
      return stato();
    },
    async togli(d) {
      const nome = servizioDi(d);
      await deposito.cambia('chiavi', (t) => t.togli(nome));
      return stato();
    },
  });
}
