// «fallo natalizio», «nemici acquatici», «in stile western»: com'è il gioco, detto con parole che la scheda non ha.
// Qui basta vedere che si parla del gioco: capire come farlo tocca all'AI che cambia i giochi. Il testo arriva da semplice().
// Gli elenchi sono chiusi apposta: «troppo stressato», «più formale» e «tema libero» hanno la stessa forma ma parlano d'altro. Ciò che manca qui lo decide l'AI con cui si parla.

const alternative = (t) => `(?:${t.trim().split(/\s+/).join('|')})`;

// ---- stagioni, luoghi, generi, aspetto: subito dopo un gioco parlano di lui anche da soli ----
const TEMATICI = alternative(`natalizi[oae]? pasqual[ei] carnevalesc(?:o|a|hi|he) estiv[oaie] invernal[ei] autunnal[ei] primaveril[ei] western horror fantasy cyberpunk steampunk neon cartoon kawaii vintage retro pixelat[oaie]
  futuristic(?:o|a|i|he) fantascientific(?:o|a|i|he) medieval[ei] preistoric(?:o|a|i|he) giurassic(?:o|a|i|he) egizian[oaie] giappones[ei] marin[oaie] sottomarin[oaie] acquatic(?:o|a|i|he) subacque[oaie]? spazial[ei] galattic(?:o|a|i|he)
  marzian[oaie] alien[oaie] robotic(?:o|a|i|he) piratesc(?:o|a|hi|he) tropical[ei] polar[ei] glacial[ei] desertic(?:o|a|i|he) vulcanic(?:o|a|i|he) notturn[oaie] nevos[oaie] colorat[oaie] coloratissim[oaie] luminos[oaie] fluorescent[ei]`);
// ---- com'è giocarci: da soli sono complimenti («troppo epico») o parlano di una persona ----
const UMORE = alternative(`spaventos[oaie] pauros[oaie] terrificant[ei] mostruos[oaie] inquietant[ei] misterios[oaie] tenebros[oaie] infernal[ei] demoniac(?:o|a|i|he) magic(?:o|a|i|he) incantat[oaie] fiabesc(?:o|a|hi|he) epic(?:o|a|i|he)
  eroic(?:o|a|i|he) avventuros[oaie] frenetic(?:o|a|i|he) adrenalinic(?:o|a|i|he) rilassant[ei] tranquill[oaie] cattiv[oaie] buff[oaie] divertent[ei] pazz[oaie] assurd[oaie] comic(?:o|a|i|he) allegr[oaie] trist[ei] cup[oaie] scur[oaie]
  romantic(?:o|a|i|he) elegant[ei] modern[oaie] realistic(?:o|a|i|he) minimalist[aei] infantil[ei]`);
const DA_GIOCARE = alternative(`spaventos[oaie] pauros[oaie] terrificant[ei] mostruos[oaie] inquietant[ei] misterios[oaie] tenebros[oaie] infernal[ei] epic(?:o|a|i|he) eroic(?:o|a|i|he) avventuros[oaie] frenetic(?:o|a|i|he)
  adrenalinic(?:o|a|i|he) divertent[ei] buff[oaie] allegr[oaie] infantil[ei]`);   // con «più» e «meno» davanti; «più elegante» e «più tranquillo» possono essere una persona
const ASPETTO = alternative('bell[oaie] bellissim[oaie] carin[oaie] brutt[oaie] stran[oaie] tener[oaie] dolc[ei] puccios[oaie] coccolos[oaie]');   // solo dopo «fallo» e «rendilo»
const COLORI = alternative('ross[oaie] rosa blu verd[ei] giall[oaie] viola azzurr[oaie] ner[oaie] bianc(?:o|a|hi|he) arancion[ei] grigi[oae]? dorat[oaie] argentat[oaie]');
const TEMI = `(?:${[
  'natale|halloween|pasqua|carnevale|capodanno|befana|san valentino|far west|cowboy|pirati|ninja|samurai|vichinghi|cavalieri|dinosauri|zombie|vampiri|streghe|fantasmi|mostri|alieni|robot|supereroi|unicorni',
  'spazio|mare|oceano|bosco|foresta|giungla|savana|deserto|montagna|neve|ghiaccio|fuoco|inferno|notte|citta|fattoria|circo|castello|medioevo|preistoria|futuro|inverno|estate|autunno|primavera|calcio|minecraft',
].join('|')}|(?:gli )?anni \\S+)`;

const PIU = '(?:(?:diventare|sembrare|tutt[oa]|molto|super|davvero|proprio|ancora|un po|un poco|piu|meno|troppo) )*';
const COM_E = `${PIU}(?:${TEMATICI}|${UMORE})`, E_POI = `(?: e ${PIU}(?:${TEMATICI}|${UMORE}|veloc[ei]|lent[oaie]|facil[ei]|difficil[ei]))?`;
const STILE = `(?:(?:in|a|con|con una|nello|nella) |con un')?(?:stile|tema|versione|atmosfera|ambientazione|tipo) (?:${COM_E}|${TEMI})`;
const TOCCO = `(?:un )?tocco (?:di |piu )?(?:${TEMATICI}|${UMORE}|${TEMI})`;

const INTORNO = "(?:(?:voglio|vorrei|metti|mettici|dammi|dagli|fai|rendi|usa|aggiungi|con|dei|degli|delle|un|una|uno|i|gli|il|lo|la|le) |un'|l')*";
const PARTI = alternative('nemic[oi] cattiv[oi] ostacol[oi] premi personaggi personaggio protagonist[aei] sfondo grafica livell[oi] color[ei]'), FALLI = '(?:(?:falli|fammeli|rendili|li (?:voglio|vorrei)) )';
const DA_SOLO = [
  `(?!(?:\\w+ )*(?:piu|meno|troppo) luminos)(?:(?:tutto|molto|super|un po|un poco|piu|meno|troppo) )*${TEMATICI}${E_POI}`,   // «troppo luminoso» può essere lo schermo
  `(?:un po |un poco |ancora |molto )?(?:piu|meno) ${DA_GIOCARE}${E_POI}`, `(?:un po )?troppo ${alternative('spaventos[oaie] pauros[oaie] inquietant[ei] frenetic(?:o|a|i|he) infantil[ei]')}`,   // «troppo epico» è un complimento
  `${INTORNO}(?:${PARTI} ${FALLI}?${COM_E}|${STILE}|${TOCCO})`, `${FALLI}${COM_E}`, `(?:(?:voglio|vorrei|mi piacerebbe) )?che (?:sia|fosse|diventi|diventasse|sembri) ${COM_E}${E_POI}`, `tutto ${COLORI}`,
].map((r) => new RegExp(`^${r}$`));
const TUTTO = new RegExp(`^(?:${COM_E}${E_POI}|${PIU}${ASPETTO}${E_POI}|${STILE}|(?:in|a|con uno) (?:stile|tema) (?!d(?:i|el|ella|ello|ei|elle) |d')\\S+(?: \\S+)?|${TEMI}|(?:nel|nella|degli) (?:medioevo|preistoria|futuro|far west|anni \\S+)|con ${TOCCO})$`);
const COLORATO = new RegExp(`^${PIU}${COLORI}(?: e ${PIU}(?:${COLORI}|${TEMATICI}|${UMORE}))?$`), LO_VOGLIO = /^lo v/;   // «lo voglio bianco» può essere un vestito

/** true se la frase dice com'è il gioco appena fatto. fallo: l'espressione che riconosce «fallo», «rendilo», «lo vorrei»: chi comincia così parla di tutto il gioco. */
export function diceComE(t, fallo) {
  const resto = t.replace(fallo, '');
  if (resto === t) return DA_SOLO.some((r) => r.test(t));
  return TUTTO.test(resto) || (!LO_VOGLIO.test(t) && COLORATO.test(resto));
}
