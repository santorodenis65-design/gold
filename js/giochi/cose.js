// Le cose che possono stare in un gioco: il nome italiano e l'emoji che le somiglia. emoji.js trasforma l'emoji in una figura di LED.
// Un nome con il punto interrogativo vuol dire anche altro («porta», «sale»): nelle frasi vale solo dopo un articolo. «tennis=pallina+da+tennis»: chi dice tennis vede una pallina da tennis.
import { plurale } from './italiano.js';

const ELENCO = {
  animale: `🐈 gatto gattino gattina micio | 🐕 cane cagnolino cagnolina cucciolo bassotto barboncino | 🐇 coniglio coniglietto lepre leprotto | 🐀 topo topolino ratto | 🐹 criceto | 🦔 riccio porcospino istrice | 🦫 castoro marmotta talpa
    🐿️ scoiattolo | 🦊 volpe | 🐺 lupo lupacchiotto | 🐻 orso orsetto | 🐼 panda | 🐨 koala | 🐯 tigre tigrotto | 🦁 leone leoncino leonessa | 🐆 leopardo ghepardo giaguaro puma | 🐎 cavallo cavallino puledro pony
    🦄 unicorno | 🦓 zebra | 🦌 cervo cerbiatto renna alce | 🐄 mucca vitello | 🐂 toro bue | 🐷 maiale maialino porcellino | 🐗 cinghiale | 🐑 pecora pecorella agnello | 🐐 capra capretta | 🐪 cammello dromedario
    🦙 lama alpaca | 🦒 giraffa | 🐘 elefante elefantino | 🦏 rinoceronte | 🦛 ippopotamo | 🐒 scimmia scimmietta scimpanzé | 🦍 gorilla | 🦥 bradipo | 🦦 lontra | 🦨 puzzola | 🦘 canguro | 🦡 tasso?
    🐸 rana ranocchio rospo | 🐢 tartaruga | 🐍 vipera cobra serpente? biscia | 🦎 lucertola geco camaleonte | 🐊 coccodrillo alligatore | 🦖 dinosauro tirannosauro | 🦕 brontosauro
    🐔 gallina pollo | 🐓 gallo | 🐥 pulcino | 🐦 uccello uccellino passero | 🦜 pappagallo | 🦅 aquila falco | 🦆 anatra papera paperella | 🦢 cigno | 🦉 gufo civetta | 🦚 pavone | 🐦‍⬛ corvo merlo | 🦝 procione | 🦬 bisonte bufalo | 🦣 mammut | 🦩 fenicottero | 🐧 pinguino
    🕊️ colomba piccione | 🦇 pipistrello | 🦃 tacchino | 🪿 oca`,
  marino: `🐟 pesce pesciolino | 🐋 balena capodoglio orca | 🐬 delfino | 🦈 squalo pescecane | 🐙 polpo piovra | 🦑 calamaro seppia kraken | 🦐 gambero gamberetto | 🦞 aragosta astice | 🐡 pesce+palla | 🐠 pesce+pagliaccio | 🪼 medusa
    🦀 granchio | 🦭 foca tricheco | 🌿 alga | 🐚 conchiglia | 🪸 corallo | 🦪 ostrica cozza vongola`,
  insetto: `🐝 ape apina vespa | 🕷️ ragno ragnetto | 🦋 farfalla falena | 🐛 bruco millepiedi | 🪱 verme lombrico | 🐌 lumaca chiocciola | 🐞 coccinella | 🐜 formica | 🪲 scarabeo insetto insettino | 🪳 scarafaggio blatta | 🦗 grillo cavalletta | 🦟 zanzara | 🪰 mosca moscerino
    🦂 scorpione | 🕸️ ragnatela`,
  persona: `🧑‍🚀 astronauta cosmonauta | 🥷 ninja samurai | 🧙 mago stregone | 🧙‍♀️ strega befana maga | 🧚 fata fatina | 🧜‍♀️ sirena | 🧝 elfo folletto | 🦸 supereroe eroe | 🦹 supercattivo ladro bandito criminale | 👮 poliziotto carabiniere vigile
    🧑‍🚒 pompiere | 👷 muratore operaio ingegnere | 🧑‍🔧 meccanico idraulico elettricista tecnico? | 🧑‍🎤 cantante musicista chitarrista rockstar | 🧑‍💻 hacker programmatore informatico | 🧑‍✈️ pilota capitano comandante | 🧑‍🏫 maestro maestra professore professoressa insegnante
    🧑‍🎓 studente studentessa alunno alunna | 🧑‍🔬 scienziato scienziata chimico? | 🧑‍🎨 pittore pittrice artista | 🕺 ballerino dj | 💃 ballerina | 🤵 cameriere sposo maggiordomo mafioso gangster | 👰 sposa | 🧗 scalatore alpinista | 🏇 fantino | 👼 angelo angioletto cupido
    🧑 persona? passante turista postino fattorino corriere pescatore barista panettiere impiegato? commesso? negoziante mercante | 🧑‍🍳 cuoco cuoca chef pizzaiolo | 🧑‍🌾 contadino contadina agricoltore | 🤴 principe re | 👸 principessa regina | 🤠 cowboy sceriffo esploratore esploratrice avventuriero | 🤡 pagliaccio clown
    👵 nonna vecchietta | 👴 nonno vecchietto | 👶 bebè neonato | 👦 bambino? ragazzo | 👧 bambina? ragazza | 👨 uomo papà | 👩 donna mamma | 🕵️ detective investigatore spia | 🧑‍⚕️ dottore dottoressa medico infermiere
    💂 guardia soldato sentinella | 🏃 calciatore atleta maratoneta corridore sopravvissuto | 🚴 ciclista | 🏄 surfista | ⛷️ sciatore | 🏊 nuotatore nuotatrice sommozzatore subacqueo sub | 🥊 pugile | 🏴‍☠️ pirata | 🤺 spadaccino cavaliere moschettiere guerriero gladiatore`,
  mostro: `👻 fantasma fantasmino spettro | 🐉 drago draghetto | 💀 teschio | 🛸 ufo | 🤖 robot androide automa | 👾 mostro mostriciattolo mostrino | 😈 diavolo diavoletto demone | 🧌 troll orco | 🧛 vampiro dracula | 🧟 zombie zombi mummia | 👽 alieno aliena marziano extraterrestre | 🎃 zucca | 🧞 genio? | ☠️ scheletro | 🗿 statua | 🦠 virus batterio microbo germe
    💩 cacca | ⛄ pupazzo pupazzo+di+neve`,
  famoso: `🧑‍🔧 Mario Super+Mario | 🦔 Sonic | 🦸 Spiderman Uomo+Ragno Superman Supergirl | 🦇 Batman | 🤖 Ironman Iron+Man | 🧌 Hulk Shrek | 🥷 Goku Vegeta Naruto | 🐹 Pikachu | 👸 Elsa | ⛄ Olaf | 🦖 Godzilla | 🦍 King+Kong | 🧙 Harry+Potter Gandalf | 🦆 Paperino | 🧟 Frankenstein | 🐷 Peppa+Pig | 🎅 Babbo+Natale`,
  veicolo: `🚗 macchina macchinina automobile automobilina auto vettura bolide | 🚀 navicella astronave razzo missile | 🛒 carrello carretto vagone | 🚕 taxi | 🚓 polizia | 🚑 ambulanza | 🚒 autopompa | 🚚 camion furgone tir | 🚌 autobus corriera pullman bus | 🚐 pulmino camper | 🚜 trattore ruspa carro+armato carroarmato | 🏍️ moto motocicletta motociclista | 🛵 motorino scooter | 🚲 bicicletta bici
    🛴 monopattino | 🛹 skateboard skate | 🚂 treno trenino locomotiva | 🚋 tram | 🚁 elicottero | 🛸 drone | ✈️ aereo aeroplano jet | 🪂 paracadute paracadutista | 🚢 nave traghetto sottomarino | ⛵ barca barchetta veliero | 🚤 motoscafo
    🛶 canoa kayak | 🏎️ formula+uno kart gokart go+kart ferrari`,
  spaziale: `⭐ stella stellina | 🛰️ satellite | 🪐 pianeta saturno | 🌍 terra? mondo? | 🌙 luna? | ☀️ sole? | ☄️ cometa meteora meteorite asteroide | ⚫ buco+nero`,
  cibo: `🍎 mela frutto? | 🥕 carota | 🍐 pera | 🍊 arancia mandarino clementina | 🍋 limone | 🍌 banana | 🍉 anguria cocomero | 🍇 uva | 🍓 fragola fragolina | 🫐 mirtillo | 🍒 ciliegia amarena | 🍑 albicocca pesche pesca? | 🥭 mango | 🍍 ananas | 🥥 cocco
    🥝 kiwi | 🍅 pomodoro pomodorino | 🍆 melanzana | 🥑 avocado | 🥦 broccolo cavolo cavolfiore | 🥬 insalata lattuga spinacio | 🥒 cetriolo zucchina | 🌶️ peperoncino | 🫑 peperone | 🌽 mais pannocchia | 🧄 aglio | 🧅 cipolla
    🥔 patata | 🍄 fungo funghetto | 🥜 nocciolina arachide | 🌰 castagna noce ghianda nocciola | 🍞 pane pagnotta | 🥐 cornetto brioche | 🧀 formaggio formaggino | 🥚 uovo ovetto | 🥓 pancetta | 🥩 bistecca carne | 🦴 osso ossi=osso
    🌭 würstel hot+dog | 🍔 hamburger | 🍟 patatina | 🍕 pizza pizzetta | 🥪 panino tramezzino | 🌮 taco | 🍝 spaghetto pasta | 🥟 raviolo tortellino | 🍜 ramen zuppa minestra | 🍣 sushi | 🍿 popcorn | 🧈 burro | 🧂 sale?
    🍯 miele nettare | 🥛 latte | ☕ caffè cappuccino | 🍵 tè | 🥤 bibita aranciata | 🍺 birra | 🍷 vino | 🍼 biberon | 🍦 gelato cono | 🍧 granita | 🍩 ciambella | 🍪 biscotto | 🎂 torta | 🧁 pasticcino | 🍫 cioccolato cioccolatino cioccolata
    🍬 caramella dolcetto dolci dolce? | 🍭 leccalecca | 🍮 budino`,
  tesoro: `🪙 moneta monetina gettone soldo | 💎 gemma diamante cristallo gioiello rubino smeraldo | 🔑 chiave | 💰 tesoro bottino | 👑 corona | 💍 anello | 🏆 coppa trofeo | 🥇 medaglia | 💵 banconota dollaro | 🔮 sfera | 📿 collana`,
  oggetto: `❤️ cuore cuoricino | 🎵 nota? canzone | 🔋 batteria pile | 🫧 bolla | ⛽ carburante benzina | 🛡️ scudo? | 🎁 regalo pacco dono | 🎈 palloncino mongolfiera | 🔔 campana campanella | 🎧 cuffie | 🎸 chitarra | 🥁 tamburo | 🎺 tromba | 🎹 pianoforte | 🎻 violino | 📱 telefono telefonino cellulare smartphone | 💻 computer | 🕹️ joystick | 📺 televisore televisione | 📷 fotocamera | 🎤 microfono | 💿 disco | 💾 dischetto | 🎫 biglietto | 🗺️ mappa | 🧭 bussola | ⚓ ancora? | 🔭 telescopio
    💡 lampadina lampada | 🕯️ candela | ⏰ sveglia orologio | 🔨 martello | 🪛 cacciavite | 🪓 ascia accetta | ⚙️ ingranaggio | 🔩 bullone | 🪣 secchio | 🧹 scopa | 🧽 spugna | 🧼 sapone saponetta | 🪥 spazzolino | 🧻 carta+igienica rotolo
    🚽 gabinetto | 🛏️ letto? | 🪑 sedia | 🚪 porta? | 🪟 finestra | 📖 libro | 📝 compito? | 🧠 cervello | 🦷 dente | 🩸 sangue | 🛞 ruota? pneumatico | ⏳ clessidra | 🧯 estintore | ✏️ matita | 🖍️ pastello | ✂️ forbici | 📦 scatola scatolone | ✉️ lettera? busta | 🎒 zaino | 👜 borsa borsetta | 👓 occhiali | 🎩 cappello cilindro
    👕 maglietta | 👗 vestito | 🧦 calza calzino | 👟 scarpa scarpetta | 🥾 stivale | 🧤 guanto | 🧣 sciarpa | ☂️ ombrello | 🧸 orsacchiotto peluche | 🪆 bambola | 🪀 yoyo | 🪁 aquilone | 🧩 puzzle | 🎲 dado | ♟️ pedina scacco | 🎯 bersaglio
    🪄 bacchetta | 💊 pillola pastiglia medicina | 💉 siringa vaccino | 🧪 provetta pozione | 🗑️ spazzatura immondizia bidone | 🏺 vaso anfora | 🪦 tomba lapide | 🧱 mattone muro | 📄 foglio | 🪵 tronco legno | 🪜 scala? | ⛓️ catena
    🏠 casa? casetta | 🏰 castello | ⛺ tenda | 🚦 semaforo | 🚧 ostacolo barriera transenna | 🟥 cartellino cartellino+rosso | 🎋 bambù`,
  pericolo: `💣 bomba mina? | ⚡ fulmine saetta | 🌵 spina | 🧨 petardo dinamite | 🗡️ spada pugnale lame | 🔪 coltello | 🏹 freccia | 🪃 boomerang | 💥 esplosione`,
  sport: `⚽ pallone | 🏀 canestro basket=palla+da+basket | 🏈 rugby=palla+da+rugby | ⚾ baseball=palla+da+baseball | 🎾 tennis=pallina+da+tennis | 🏐 pallavolo=palla+da+pallavolo | 🎱 biliardo=palla+da+biliardo | 🎳 birillo bowling=birillo | 🏓 racchetta ping+pong=racchetta | ⛳ golf=pallina+da+golf | 🏁 bandierina traguardo | 🛼 pattino | 🏒 mazza hockey=mazza`,
  natura: `💧 goccia acqua? | 🌊 onda? | 🌸 fiore fiorellino | 🌹 rosa? | 🌻 girasole | 🌷 tulipano | 🌼 margherita | 🌵 cactus | 🌲 abete pino albero | 🌴 palma | 🍀 quadrifoglio trifoglio | 🍁 foglia | 🌱 germoglio piantina seme | 🌾 grano spiga raccolto? | 🪨 sasso pietra roccia masso macigno scoglio
    ⛰️ montagna | 🌋 vulcano | 🪺 nido | 🪶 piuma | 🔥 fuoco fiamma | ❄️ fiocco fiocco+di+neve | 🧊 ghiacciolo cubetto | 🌪️ tornado uragano ciclone | ☁️ nuvola nuvoletta | 🌈 arcobaleno`,
};

const parole = (t) => new Set(t.split(' '));

// ---- figure fatte a mano ----
// GOLD ne ha disegnate alcune, animate, ognuna per un ruolo solo: «gatto» se è chi gioca. Negli altri ruoli vale l'emoji.
const A_MANO = {
  giocatore: { navicella: 'navicella astronave', carrello: 'carrello carretto vagone', gatto: 'gatto gattino gattina micio', robot: 'robot androide automa', pesce: 'pesce pesciolino', razzo: 'razzo missile', cuore: 'cuore cuoricino',
    fantasma: 'fantasma fantasmino spettro', drago: 'drago draghetto', ape: 'ape apina vespa', macchina: 'macchina macchinina automobile automobilina auto vettura bolide' },
  buono: { moneta: 'moneta monetina gettone soldo', gemma: 'gemma diamante cristallo gioiello rubino', stella: 'stella stellina', mela: 'mela', batteria: 'batteria', chiave: 'chiave', nota: 'nota', goccia: 'goccia' },
  cattivo: { bomba: 'bomba mina', teschio: 'teschio', meteora: 'meteora meteorite asteroide', ragno: 'ragno ragnetto', spina: 'spina', fulmine: 'fulmine saetta', granchio: 'granchio', ufo: 'ufo', auto: 'macchina macchinina automobile automobilina auto vettura bolide' },
};

// ---- cercare ----
const VIVI = parole('animale marino insetto mostro persona famoso');
const pulita = (nome) => nome.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').split(/[^a-z]+/).filter(Boolean).join(' ');
/** Come si trova scritto un nome: al singolare, al plurale e con lo sbaglio più comune, «ciliege» per «ciliegie». */
const scritture = (nome) => [nome, plurale(nome)].map(pulita).flatMap((n) => [n, n.replace(/([cg])ie$/, '$1e'), n.replace(/([cg])e$/, '$1ie')]);
/** «gatta» è un gatto, «infermiera» un infermiere, «zombies» degli zombie. */
const parenti = (n) => (n.length > 3 ? [n.replace(/[ae]$/, 'o'), n.replace(/iera$/, 'iere'), n.replace(/s$/, '')] : []);

const COSE = new Map(), PER_EMOJI = new Map();
for (const [gruppo, testo] of Object.entries(ELENCO)) {
  for (const voce of testo.split(/\s*[|\n]\s*/)) {
    const [emoji, ...nomi] = voce.trim().split(/\s+/);
    for (const grezzo of nomi) {
      const [detto, mostrato = detto] = grezzo.replace('?', '').replaceAll('+', ' ').split('=');
      const cosa = (detto !== mostrato && COSE.get(pulita(mostrato))) || Object.freeze({ nome: mostrato, emoji, gruppo, dubbio: grezzo.endsWith('?') });
      for (const n of [...scritture(detto), ...scritture(mostrato)]) if (!COSE.has(n)) COSE.set(n, cosa);
      if (!PER_EMOJI.has(emoji)) PER_EMOJI.set(emoji, cosa);
    }
  }
}
/** La cosa con quel nome, singolare o plurale: { nome, emoji, gruppo, dubbio }, oppure null. Il femminile vale solo per chi è vivo: «Pietro» non è una pietra. */
export function trovaCosa(nome) {
  if (typeof nome !== 'string' || !nome) return null;
  const n = pulita(nome);
  return COSE.get(n) ?? parenti(n).map((x) => COSE.get(x)).find((c) => c && VIVI.has(c.gruppo)) ?? null;
}
const MIE = Object.fromEntries(Object.entries(A_MANO).map(([ruolo, figure]) => [ruolo, new Map(Object.entries(figure).flatMap(([figura, nomi]) => nomi.split(' ').flatMap(scritture).map((n) => [n, figura])))]));
/** Lo stesso oggetto, anche se uno è detto al plurale. Due nomi diversi con lo stesso emoji sono due cose: «ghiacciolo» e «blocco di ghiaccio». */
export const stessaCosa = (a, b) => a.emoji === b.emoji && (trovaCosa(a.nome) ?? a.nome) === (trovaCosa(b.nome) ?? b.nome);
/** La figura fatta a mano per quel nome in quel ruolo: «micio» che gioca → «gatto»; null se non c'è. */
export const aMano = (ruolo, nome) => [pulita(nome), ...parenti(pulita(nome))].map((n) => MIE[ruolo].get(n)).find(Boolean) ?? null;
export const tutteLeCose = () => [...new Set(COSE.values())];
export const gruppoDi = ({ nome, emoji }) => trovaCosa(nome)?.gruppo ?? PER_EMOJI.get(emoji)?.gruppo ?? null;
const STRADALI = parole('🚗 🚕 🚓 🚑 🚒 🚚 🚌 🚐 🚜 🏍️ 🛵 🏎️');
/** I veicoli che vanno per strada: nel gioco di guida si vedono dall'alto. */
export const suStrada = (cosa) => STRADALI.has(cosa?.emoji);
const ARTICOLI = parole('il lo la i gli le un uno una l dal dallo dalla dai dagli dalle al allo alla ai agli alle dei degli delle');
const MAI = parole('agli fate te mostra mostre polpa polpe riccia angela tassa tasse');   // qui non sono aglio, fata, tè, mostro, polpo, riccio, angelo, tasso
/** «gatta» e «gatte» restano femmine: hanno la figura del gatto e il loro nome. */
const comeDetta = (cosa, detta) => (VIVI.has(cosa.gruppo) && /[ae]$/.test(detta) && !COSE.has(detta) ? { ...cosa, nome: detta.replace(/e$/, 'a') } : cosa);
/** La cosa nominata a partire dalla parola `i` di una frase, la più lunga possibile: { cosa, quante } oppure null. */
export function cosaIn(frase, i) {
  for (let quante = Math.min(3, frase.length - i); quante > 0; quante--) {
    const detta = frase.slice(i, i + quante).join(' '), cosa = trovaCosa(detta);
    if (cosa && (quante > 1 || !MAI.has(pulita(frase[i]))) && (!cosa.dubbio || ARTICOLI.has(frase[i - 1]))) return { cosa: comeDetta(cosa, pulita(detta)), quante };
  }
  return null;
}

// ---- «talpa 🐹»: un nome e il suo emoji ----
/** «super mario» → «Super Mario»: con la maiuscola è un nome proprio. */
export const conMaiuscole = (nome) => nome.replace(/(^|[ '])(\p{L})/gu, (_, prima, l) => prima + l.toUpperCase());
const EMOJI = /\p{RGI_Emoji}/gv, NIENTE = /^(?:null|nient|nessun|vuot|oggett|cos[ae]$)/, NOME_MASSIMO = 20;
const intero = (t) => t.replace(/\p{Extended_Pictographic}(?![\uFE0F\u200D\p{EMod}])/gu, (e) => (/^\p{Emoji_Presentation}$/u.test(e) ? e : `${e}\uFE0F`));   // «🕷» da solo è un segno di testo
const primoEmoji = (t) => intero(t).match(EMOJI)?.find((e) => /\P{ASCII}/u.test(e)) ?? null;
const LAME = 'lame', MOTORINO = 'motorino', DOPPI = { lama: { '🔪': LAME, '🗡️': LAME, '⚔️': LAME }, vespa: { '🛵': MOTORINO, '🏍️': MOTORINO } };   // nomi con due sensi: quale, lo dice l'emoji
const LEGAMI = /(?: (?:di|da|a|con|in|per|e|su|senza|il|lo|la|i|gli|le|un|una|(?:de|ne|su|da|a)(?:l|i|gli|ll[oae]?)))+$/;
/** Un nome troppo lungo si accorcia a parole intere, e non finisce con «della». */
const corto = (nome) => (nome.length <= NOME_MASSIMO ? nome : nome.slice(0, NOME_MASSIMO + 1).replace(/[ '][^ ']*$/, '').slice(0, NOME_MASSIMO).replace(LEGAMI, ''));
/** Legge ciò che ha scritto l'AI. Il nostro elenco vince sull'emoji scelto da lei; null se manca un nome o un emoji. */
export function leggiCosa(testo) {
  if (typeof testo !== 'string') return null;
  const t = testo.slice(0, 80).normalize('NFC'), emoji = primoEmoji(t), maiuscola = /^\P{L}*\p{Lu}\p{Ll}/u.test(t);
  const detto = t.toLowerCase().replace(/[^a-zàèéìòùüö' ]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(?:il|lo|la|i|gli|le|un|uno|una) |^(?:l|un)' ?/, '');
  const nome = corto(DOPPI[detto]?.[emoji] ?? detto).trim();
  if (!/[a-zà-ù]{2}/.test(nome) || NIENTE.test(nome)) return null;
  const nota = trovaCosa(nome), uno = !nota ? (maiuscola ? conMaiuscole(nome) : nome) : nota.gruppo === 'famoso' || nome === plurale(nota.nome) ? nota.nome : nome;   // «carote» → «carota»
  return nota || emoji ? { nome: uno, emoji: nota?.emoji ?? emoji, gruppo: nota?.gruppo ?? PER_EMOJI.get(emoji)?.gruppo ?? null } : null;
}
