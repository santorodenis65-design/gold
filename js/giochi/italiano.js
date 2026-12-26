// Il poco italiano che serve ai giochi: genere, plurale e articoli, anche per nomi mai visti come quelli che inventa l'AI del telefono.
// Un nome con la maiuscola è un nome proprio («Sonic»): niente articolo e niente plurale.

const parole = (t) => new Set(t.split(/\s+/));
// ---- genere ----
const FEMMINILI = parole(`ape volpe tigre lepre chiave nave noce torre neve luce notte carne moto auto bici foto mano croce rete vite legge pelle lapide dinamite pallavolo arachide canzone gru radio forbici fine polvere cenere siepe automobile lince pulce serpe rondine fune nube parete valle voce mente gente
  trave lente corrente radice vernice cornice astronave arte parte sorte morte corte febbre serie specie superficie moglie madre dote salute sete fame pace felce falce ferrari selce base fase frase crisi oasi analisi metropoli tosse classe cicatrice matrice immagine origine vertigine incudine palude sede fede piramide crisalide
  estate fonte patente merce prole peste veste botte ali armi mani`);
const MASCHILI = parole(`panda koala lama gorilla cobra puma boa yeti pirata atleta maratoneta pianeta dracula samurai ninja alpaca papà sofà problema poeta clima tema fantasma automa istrice pilota acrobata eremita patriota poliglotta geometra monarca duca profeta boia enigma diadema programma schema stemma emblema diploma dramma
  trauma prisma plasma aroma sistema cinema panorama delta iguanodonte peluche arpione lampione medaglione padiglione campione leccalecca`);

// ---- numero ----
const FERMI = parole(`re panda koala lama gorilla cobra puma boa gru auto moto foto bici radio ninja dracula samurai ufo kiwi tir taxi pony sushi yoyo alpaca millepiedi detective skate smartphone peluche brioche puzzle avocado zombie zombi paracadute alibi yeti jedi sci safari crisi oasi analisi metropoli bonsai tsunami
  origami bikini bisturi dj boia cinema serie specie game file chef spray laser ketchup wurstel würstel ferrari leccalecca`);   // uguali al plurale
const SOLI = parole(`uva pane miele latte sale burro vino birra zuppa minestra pasta aglio insalata lattuga carne mais popcorn sushi ramen grano legno fuoco spazzatura immondizia polizia cioccolata neve oro acqua medicina uno pancetta kraken saturno
  sangue nettare sabbia polvere merce fango smog inquinamento nebbia fumo vapore aria ossigeno plastica benzina carburante petrolio zucchero farina cacao erba ghiaccio buio silenzio corruzione gelosia gioia paura noia rabbia amore odio sonno fame sete freddo caldo salute grandine traffico caos energia
  cibo frutta verdura denaro argento bronzo ferro carbone cemento posta musica veleno cenere luce colla vernice inchiostro gas`);
const PLURALI = {
  uovo: 'uova', uomo: 'uomini', bue: 'buoi', osso: 'ossa', dio: 'dei', zio: 'zii', taco: 'tacos', ala: 'ali', arma: 'armi', mano: 'mani', tempio: 'templi', dito: 'dita', braccio: 'braccia', labbro: 'labbra', porco: 'porci', greco: 'greci', farmaco: 'farmaci', monaco: 'monaci', sindaco: 'sindaci', asparago: 'asparagi',
  amico: 'amici', nemico: 'nemici', allergia: 'allergie', nostalgia: 'nostalgie', strategia: 'strategie', 'pesce palla': 'pesci palla', 'pesce pagliaccio': 'pesci pagliaccio', 'formula uno': 'formule uno', 'go kart': 'go kart',
};
const MOLTI = new Set(Object.values(PLURALI));
const IN_ICHI = /^(?:fi|cari|scari|lombri|anti|ombeli|intri|vali|inca?ri)co$/;
const PREPOSIZIONI = parole('di da con a al alla in per del della dei delle degli dello e su senza');

// Le parole in «e» sono una cosa sola (fiore, nave) o tante femminili (erbe, multe): si capisce quasi sempre da come finiscono.
const TANTE_IN_E = /(?:[iz]e|[cg]he|([bcdfglmnprstz])\1e|[uo]se|ure|[oue]le|[ae]ne|ine|be|[lrs]te|[nr]de|[rg]ne|[nr]se|[bcdfgptv]re|ade|ive|[bcfgp]le|[il]me)$/;
const UNA_IN_E = /(?:^|[^aeiou])(?:pelle|legge|gregge|tosse|asse|classe|notte|latte|torre|colle|valle|ribelle|botte|dose|sole|prole|miele|fedele|console|cane|pane|giovane|bene|gene|rene|nube|plebe|arte|parte|morte|sorte|corte|peste|oste|veste|verde|grande|carne|padre|madre|ventre|lepre|febbre|tigre|regime|concime|moglie|serie|specie|superficie|mille|barbarie|effigie|cadavre)$|(?:[dg]|ulm|rim|rm|nf|ett)ine$/;
const TANTE = parole(`persone corone poltrone icone zone scale cicale pale piante impronte lame dame trame squame piume schiume forme orme firme bandiere barriere mongolfiere miniere fioriere sfere pantere lettere opere camere tessere vipere zanzare gare fanfare ore spese sorprese chiese prove lave uve monete comete mete patate granate cascate
  matite calamite bibite ferite gite margherite ruote note carote banconote tute fortune lune dune rune lance arance guance bilance torce querce code mode prede scarpe zampe talpe vespe scope pipe rape lampe scrofe case vase fave sardine capre pile`);
const ultima = (n) => n.normalize('NFC').at(-1), testa = (nome) => nome.split(' ')[0];
const proprio = (nome) => /^\p{Lu}/u.test(nome);
const plurali = (n) => !FERMI.has(n) && (/i$/.test(n) || MOLTI.has(n) || TANTE.has(n) || (TANTE_IN_E.test(n) && !UNA_IN_E.test(n)));

export function genere(nome) {
  const n = testa(nome).toLowerCase();
  if (proprio(nome)) return ultima(n) === 'a' ? 'f' : 'm';
  if (FEMMINILI.has(n) || FEMMINILI.has(n.replace(/i$/, 'e'))) return 'f';
  if (MASCHILI.has(n) || /(?:ista|nauta)$/.test(n)) return 'm';
  return /(?:[aà]|[zsg]ion[ei]|tric[ei]|udin[ei]|[cg]he|uova|ossa|dita|braccia|labbra)$/.test(n) || (/e$/.test(n) && plurali(n)) ? 'f' : 'm';
}

function unaParola(n, femmina) {
  if (PLURALI[n]) return PLURALI[n];
  if (plurali(n) || FERMI.has(n) || !/[aeo]$/.test(n)) return n;   // città, robot, ufo, e chi è già plurale
  if (ultima(n) === 'a') {
    if (!femmina) return n.replace(/ga$/, 'ghi').replace(/ca$/, 'chi').replace(/a$/, 'i');
    if (/[^aeiou][cg]ia$/.test(n)) return n.replace(/ia$/, 'e');
    return n.replace(/([cg])a$/, '$1he').replace(/a$/, 'e');
  }
  if (ultima(n) !== 'o') return n.replace(/e$/, 'i');
  if (/ico$/.test(n) && !IN_ICHI.test(n)) return n.replace(/o$/, 'i');
  return n.replace(/io$/, 'i').replace(/ologo$/, 'ologi').replace(/([cg])o$/, '$1hi').replace(/o$/, 'i');
}
/** «buco nero» → «buchi neri», «pupazzo di neve» → «pupazzi di neve». */
export function plurale(nome) {
  if (proprio(nome)) return nome;
  if (PLURALI[nome]) return PLURALI[nome];
  let fermo = false;
  const femmina = genere(nome) === 'f';
  return nome.split(' ').map((p) => { fermo ||= PREPOSIZIONI.has(p); return fermo ? p : unaParola(p, femmina); }).join(' ');
}
/** Oro, sangue, tristezza, felicità: si dicono al singolare anche quando sono tanti. */
const nonSiConta = (nome) => SOLI.has(nome) || proprio(nome) || /(?:ezza|udine)$|(?<!^cit|^novi|^uni|^calami|^speciali)tà$/.test(nome);
const VOCALE = /^(?:[aeouàèéìòùh]|i[^aeou])/, LO = /^(?:s[^aeiouàèéìòù]|z|gn|ps|pn|x|y|i[aeou]|chef)/;
function conArticolo(nome, f, molti) {
  const vocale = VOCALE.test(nome), lo = LO.test(nome);
  return `${molti ? (f ? 'le ' : vocale || lo ? 'gli ' : 'i ') : vocale ? "l'" : f ? 'la ' : lo ? 'lo ' : 'il '}${nome}`;
}
/** false per ciò che non si conta: «più lava», ma «più topi». */
export const siConta = (nome) => !nonSiConta(nome);
/** Un nome che vuol dire già tante cose: «droni», «erbe». */
export const tanti = (nome) => !proprio(nome) && plurali(testa(nome));
/** Tante, senza articolo: «carote», «uva». */
export const tante = (nome) => (nonSiConta(nome) ? nome : plurale(nome));
/** «la talpa», «lo squalo», «l'ape»; chi è già al plurale resta così: «i droni». */
export const ilNome = (nome) => (proprio(nome) ? nome : conArticolo(nome, genere(nome) === 'f', tanti(nome)));
/** «le talpe», «gli squali», «le uova»; ma «l'uva», «il miele» e «Sonic». */
export const iNomi = (nome) => (nonSiConta(nome) ? ilNome(nome) : conArticolo(plurale(nome), genere(nome) === 'f' || genere(plurale(nome)) === 'f', true));
