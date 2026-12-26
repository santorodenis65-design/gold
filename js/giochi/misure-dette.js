// La stessa richiesta detta in un altro modo: «aumenta la velocità» vale «più veloce», «il doppio dei ragni» vale «raddoppia i ragni».

const SU = 'aumenta\\w*|alza\\w*|incrementa\\w*|più|piu|raddoppia\\w*|triplica\\w*', GIU = 'diminui\\w*|riduci\\w*|ridurre|abbassa\\w*|meno|dimezza\\w*|troppa';
const NOMI = { velocit: 'veloce', difficolt: 'difficile' }, TANTO = /^(?:raddoppia|triplica|dimezza)/i, IN_SU = new RegExp(`^(?:${SU})$`, 'iu');
const MISURA = new RegExp(`(?<!\\p{L})(${SU}|${GIU})\\s+(?:un\\s+po(?:co|['’])?\\s+)?(?:di\\s+)?(?:la\\s+)?(velocit|difficolt)(?:à|a['’]?)(?!\\p{L})(?:\\s+del\\s+gioco)?(?!\\s+d(?:i|el|ei|ella|elle|egli)(?!\\p{L}))`, 'giu');
const CORRE = /(?<!\p{L})(?:corr(?:e|i|a|ere|ono|ano)|va(?:da|dano|nno)?|andare)\s+(?=(?:(?:molto|un\s+po(?:co|['’])?|ancora)\s+)?(?:più|piu|meno|troppo)\s+(?:veloc|lent|rapid|svelt|pian|fort))/giu;   // «corri più veloce» non chiede un gioco di corsa
const UN_MARE = /(?<!\p{L})(?:un\s+(?:mare|sacco|mucchio|monte|casino)|una\s+(?:marea|montagna|valanga|pioggia)|riempi(?:re|rlo|lo|mi|melo)?(?:\s+(?:il\s+gioco|lo\s+schermo|tutto))?)\s+d(?:i\s+|['’])/giu;
const HO_POCHE = /(?<!\p{L})(?:ho|abbiamo)\s+(?=(?:(?:solo|troppo)\s+)?(?:poch|tropp)[ie]\s)/giu;   // «ho poche vite»: le vite sono poche
const DOPPIO = /(?<!\p{L})(?:(?:il|al)\s+)?doppio\s+d(?:i|ei|egli|elle|el|ella)\s+/giu, META = /(?<!\p{L})(?:la\s+)?met(?:à|a['’]?)\s+d(?:i|ei|egli|elle|el|ella)\s+/giu;

/** Le misure dette con il nome diventano quelle che GOLD sa leggere. Il resto torna com'è. */
export function misureDette(testo) {
  if (typeof testo !== 'string') return testo;
  return testo.replace(MISURA, (_, verbo, nome) => `${TANTO.test(verbo) ? 'molto ' : ''}${IN_SU.test(verbo) ? 'più' : 'meno'} ${NOMI[nome.toLowerCase()]}`).replace(DOPPIO, 'raddoppia ').replace(META, 'dimezza ').replace(CORRE, '').replace(HO_POCHE, 'ci sono ').replace(UN_MARE, 'tantissimi ');
}

const COME = '(?:difficil|facil|semplic|impossibil|lent|veloc|rapid|grand|piccol|pien)\\p{L}*';
const CHI = "(?:(?:il|lo|la|i|gli|le)\\s+\\p{L}+\\s+|l['’]\\p{L}+\\s+)?";
const LAMENTO = new RegExp(`^(\\s*(?:(?:ma|però|pero|ora|adesso|così|cosi)\\s+)*${CHI}(?:è|e['’\`´]|sono))\\s+(?:(?:molto|davvero|proprio|veramente|piuttosto|abbastanza|un\\s+po(?:co|['’])?)\\s+)*(?=${COME}(?:\\s+e\\s+${COME})?\\s*[.!]*\\s*$)`, 'iu');
/** Chi scrive «è difficile» dove si chiede che cosa cambiare si sta lamentando: è troppo difficile. */
export const comeRichiesta = (testo) => (typeof testo === 'string' ? testo.replace(LAMENTO, '$1 troppo ') : testo);
