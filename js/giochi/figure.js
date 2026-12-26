// Figure, temi e musiche dei modelli di gioco. Un carattere = un LED: le lettere sono i colori del motore, il punto è trasparente.
// Due colonne affiancate sono due fotogrammi della stessa figura.

/** Dal disegno ai dati: una colonna = una figura ferma, più colonne = fotogrammi. */
function disegno(testo) {
  const righe = testo.trim().split('\n').map((r) => r.trim().split(/\s+/));
  const fotogrammi = righe[0].map((_, k) => Object.freeze(righe.map((r) => r[k])));
  return fotogrammi.length === 1 ? fotogrammi[0] : Object.freeze(fotogrammi);
}
function congela(o) {
  for (const v of Object.values(o)) if (v !== null && typeof v === 'object') congela(v);
  return Object.freeze(o);
}

const giocatore = {
  navicella: disegno(`
    .....w.....  .....w.....
    ....www....  ....www....
    ....wcw....  ....wcw....
    ...wcccw...  ...wcccw...
    ...wwcww...  ...wwcww...
    r..wwwww..r  r..wwwww..r
    s.bwwwwwb.s  s.bwwwwwb.s
    sbbbwwwbbbs  sbbbwwwbbbs
    bbbbbsbbbbb  bbbbbsbbbbb
    b..oy.yo..b  b..yo.oy..b
    ...o...o...  ...yo.oy...`),
  carrello: disegno(`
    ...yy.yyy...  ...yy.ywy...
    .yyyoyyyoyy.  .ywyoyyyoyy.
    ssssssssssss  ssssssssssss
    sbbbbbbbbbbs  sbbbbbbbbbbs
    .sbbybbybbs.  .sbbybbybbs.
    .sbbbbbbbbs.  .sbbbbbbbbs.
    ..ssssssss..  ..ssssssss..
    ..oo....oo..  ..oo....oo..
    .owwo..owwo.  .okwo..okwo.
    .owwo..owwo.  .owko..owko.
    ..oo....oo..  ..oo....oo..`),
  gatto: disegno(`
    .o......o..  .o......o..
    .ofo..ofo..  .ofo..ofo..
    .oooooooo..  .oooooooo..
    .ogkoogko..  .ogkoogko..
    .ooommooo..  .ooommooo..
    .wwwoowww.o  .wwwoowww..
    ..owwwwo..o  ..owwwwo...
    ..oowwoo..o  ..oowwoo.oo
    ..oooooooo.  ..ooooooo.o
    ..oo..oo...  ..oo..oo...
    ..ww..ww...  .ww....ww..`),
  robot: disegno(`
    .....r.....  .....y.....
    .....s.....  .....s.....
    .sssssssss.  .sssssssss.
    .skkkkkkks.  .skkkkkkks.
    dskcckccksd  dskcckccksd
    .skkkkkkks.  .skkkkkkks.
    .sssssssss.  .sssssssss.
    ....ddd....  ....ddd....
    s.bbbybbb.s  ..bbbybbb..
    sbbbbbbbbbs  sbbbbbbbbbs
    ..bbb.bbb..  s.bbb.bbb.s
    ..sss.sss..  .sss...sss.`),
  pesce: disegno(`
    .....oo.....  .....oo.....
    o...ooooo...  ....ooooo...
    oo.owwooooo.  .o.owwooooo.
    .oooowwookwo  oooooowwokwo
    ..ooowwooooo  oooooowwoooo
    .oooowwoorr.  .oooowwoorr.
    oo.owwoooo..  .o.owwoooo..
    o....oo.....  .....oo.....
    .....o......  ....o.......`),
  razzo: disegno(`
    ....r....  ....r....
    ...rrr...  ...rrr...
    ..rrrrr..  ..rrrrr..
    ..wwwww..  ..wwwww..
    ..wbbbw..  ..wbbbw..
    ..wbcbw..  ..wbcbw..
    ..wbbbw..  ..wbbbw..
    .rwwwwwr.  .rwwwwwr.
    rrwwwwwrr  rrwwwwwrr
    rr.ddd.rr  rr.ddd.rr
    ...yoy...  ...oyo...
    ....o....  ...oyo...`),
  cuore: disegno(`
    ..rr...rr..  ...........
    .rrrr.rrrr.  ..rr...rr..
    rrwwrrrrrrr  .rrrr.rrrr.
    rrwrrrrrrrr  .rwrrrrrrr.
    rrrkrrrkrrr  .rrkrrrkrr.
    .rrkrrrkrr.  .rrkrrrkrr.
    .rrrrrrrrr.  ..rrkkkrr..
    ..rrkkkrr..  ..rrrrrrr..
    ...rrrrr...  ...rrrrr...
    ....rrr....  ....rrr....
    .....r.....  .....r.....`),
  fantasma: disegno(`
    ...wwww...  ...wwww...
    ..wwwwww..  ..wwwwww..
    .wwwwwwww.  .wwwwwwww.
    .wbkwwbkw.  .wbkwwbkw.
    .wkkwwkkw.  .wkkwwkkw.
    wwwwwwwwww  wwwwwwwwww
    wfwwkkwwfw  wfwwkkwwfw
    wwwwkkwwww  wwwwkkwwww
    wwwwwwwwww  wwwwwwwwww
    ww.www.www  www.www.ww
    w...w...w.  .w...w...w`),
  drago: disegno(`
    p.......o.o.  ........o.o.
    ppp.....ggg.  ........ggg.
    pppp...ggwkg  .......ggwkg
    ppppp..ggggg  .......ggggg
    .ppppp.gggrr  .......gggrr
    ...ppggggg..  ...ggggggg..
    o...ggglll..  ..pppgglll..
    go..gggllg..  oppppggllg..
    .ggggggllg..  gppppggllg..
    ..gggggggg..  .gpggggggg..
    ....gg.gg...  ...gg...gg..
    ....oo.oo...  ...oo...oo..`),
  ape: disegno(`
    ...ww.ww....  ............
    ..wccwccw...  ............
    ..wccwccw.ss  .www.www..ss
    ...ww.ww.s..  .wcccwccws..
    ..ytyytyyy..  ..ytyytyyy..
    .yytyytykwy.  .yytyytykwy.
    wyytyytykkyy  wyytyytykkyy
    .yytyytyyyy.  .yytyytyyyy.
    ..ytyytymm..  ..ytyytymm..`),
  macchina: disegno(`
    ....rrrrr...  ....rrrrr...
    ...rccrccr..  ...rccrccr..
    ..rcccrcccr.  ..rcccrcccr.
    .rrrrrrrrrrr  .rrrrrrrrrrr
    orrrrwrrrrry  orrrrwrrrrry
    rrrrrrrrrrrr  rrrrrrrrrrrr
    rrsdsrrsdsrr  rrdsdrrdsdrr
    ..dkd..dkd..  ..sks..sks..
    ..sds..sds..  ..dsd..dsd..`),
};

const buono = {
  moneta: disegno(`
    ..yyyy..  ...yy...  ...yy...
    .yooooy.  ..yooy..  ...yy...
    yowyyooy  .ywyooy.  ...wy...
    yoyyyyoy  .yoyyoy.  ...yy...
    yoyyyyoy  .yoyyoy.  ...yy...
    yooyyooy  .yoyooy.  ...yy...
    .yooooy.  ..yooy..  ...yy...
    ..yyyy..  ...yy...  ...yy...`),
  gemma: disegno(`
    ..ccccc..  ..ccwcc..
    .cwwcbbc.  .cccwwbc.
    cwwcccbbc  cccccwwbc
    ccccccccc  ccccccccc
    .cwccbbc.  .cwccbbc.
    ..cwcbc..  ..cwcbc..
    ...ccb...  ...ccb...
    ....c....  ....c....`),
  stella: disegno(`
    .....y.....  ...........
    ....yyy....  .....y.....
    ....yyy....  ....yyy....
    yyyyywyyyyy  .yyyywyyyy.
    .yyywwwyyy.  ..yywwwyy..
    ..yyywyyy..  ...yywyy...
    ..yyyyyyy..  ...yyyyy...
    ..yyy.yyy..  ..yy...yy..
    .yy.....yy.  ...........`),
  mela: disegno(`
    .....t.gg.
    ....t.ggg.
    ..rrtrgr..
    .rrrrrrrr.
    rrwwrrrrrr
    rrwrrrrrrr
    rrrrrrrrrr
    rrrrrrrrrr
    .rrrrrrrr.
    ..rrrrrr..`),
  batteria: disegno(`
    ..wwww..  ..wwww..
    ssssssss  ssssssss
    skkkkkks  sggggggs
    sggggggs  sggggggs
    skkkkkks  skkkkkks
    sggggggs  sggggggs
    sggggggs  sggggggs
    skkkkkks  skkkkkks
    sggggggs  sggggggs
    ssssssss  ssssssss`),
  chiave: disegno(`
    ..yyyyy....
    .yy...yy...
    .y.....y...
    .yy...yy...
    ..yyyyy....
    ....y......
    ....y......
    ....yyy....
    ....y......
    ....yyyy...
    ....y......`),
  nota: disegno(`
    ...mmmmmm  .........
    ...mmmmmm  ...mmmmmm
    ...m....m  ...mmmmmm
    ...m....m  ...m....m
    ...m....m  ...m....m
    ...m....m  ...m....m
    .mmm..mmm  ...m....m
    mwmm.mwmm  .mmm..mmm
    mmmm.mmmm  mwmm.mwmm
    .mm...mm.  mmmm.mmmm
    .........  .mm...mm.`),
  goccia: disegno(`
    ....b....
    ....b....
    ...bbb...
    ...bcb...
    ..bbcbb..
    .bbccbbb.
    .bwcbbbb.
    .bwbbbbb.
    .bbwbbbb.
    ..bbbbb..`),
};

const cattivo = {
  bomba: disegno(`
    .....t..w.  .....t....
    ....t.oyo.  ....t.wyw.
    ....t..w..  ....t..o..
    ..dddddd..  ..dddddd..
    .ddwwdddd.  .ddwwdddd.
    ddwwdddddd  ddwwdddddd
    ddwddddddd  ddwddddddd
    dddddddddd  dddddddddd
    .dddddddd.  .dddddddd.
    ..dddddd..  ..dddddd..`),
  teschio: disegno(`
    ..wwwwww..
    .wwwwwwww.
    wwwwwwwwww
    wkkkwwkkkw
    wkrkwwkrkw
    wkkkwwkkkw
    .wwwkkwww.
    ..wwwwww..
    ..wkwkww..
    ..wkwkww..`),
  meteora: disegno(`
    .......y..o.  ......o...y.
    .....y..oo..  .....o..yo..
    ......oyo.o.  .....yoyo..o
    ...ooyyoo...  ...oyyyoo...
    ..ottooyo.o.  ..ottooyoo..
    .otttttoo...  .otttttoy...
    ottkktttoo..  ottkkttto.y.
    ottkktfto...  ottkktfto...
    ottttttto...  ottttttto...
    .ottfttt....  .ottfttt....
    ..ooooo.....  ..ooooo.....`),
  ragno: disegno(`
    .p........p.  p..........p
    p..p....p..p  .p.p....p.p.
    p...pppp...p  .p..pppp..p.
    .ppppppppppp  ..pppppppp..
    ...prpprp...  ppprrpprrppp
    .ppprpprppp.  ...rrpprr...
    p..pppppp..p  .pppppppppp.
    p..pwppwp..p  p..pwppwp..p
    ..p.w..w.p..  p.p.w..w.p.p
    ..p......p..  .p........p.`),
  spina: disegno(`
    .....s.....
    .s...s...s.
    ..s..r..s..
    ...rrrrr...
    ...rwrrr...
    ssrrrrrrrss
    ...rrrmr...
    ...rrrrr...
    ..s..r..s..
    .s...s...s.
    .....s.....`),
  fulmine: disegno(`
    ....ddd.....  ....ddd.....
    ..ddsssddd..  ..ddsssddd..
    .dssssssssd.  .dssssssssd.
    dssssssssssd  dssssssssssd
    .dddddddddd.  .dddddddddd.
    .....yyy....  .....www....
    ....yyy.....  ....wyw.....
    ...yyyyyy...  ...wyyyyw...
    .....yyy....  .....wyw....
    ....yy......  ....yw......
    ....y.......  ....w.......`),
  granchio: disegno(`
    rr.......rr.  .rr......rr.
    r..w..w..r..  ..r.w..w.r..
    rr.k..k..rr.  .rr.k..k.rr.
    .r.r..r.rr..  ..r.r..r.r..
    ..rrrrrrr...  ..rrrrrrrr..
    .rrooooorrr.  .rroooooorr.
    rrrrrrrrrrr.  .rrrrrrrrrr.
    .rrrkkkrrr..  ..rrkkkkrr..
    r.r.r.r.r.r.  .r.r.rr.r.r.
    r.r.....r.r.  r..r....r..r`),
  ufo: disegno(`
    ....cccc....  ....cccc....
    ...cwwccc...  ...cwwccc...
    ...cwcccc...  ...cwcccc...
    ..ssssssss..  ..ssssssss..
    .ssssssssss.  .ssssssssss.
    srsysgsrsysg  sysgsrsysgsr
    .dddddddddd.  .dddddddddd.
    ...dd..dd...  ...dd..dd...`),
  auto: disegno(`
    ...pppppp...
    ..pccccccp..
    ..pccccccp..
    .pppppppppp.
    pppppppppppp
    pwwpsssspwwp
    pwwpsssspwwp
    pppppppppppp
    .ddd....ddd.
    .ddd....ddd.`),
};

// Le stesse auto viste dall'alto, per il gioco in cui si guida sulla strada: hanno gli stessi nomi di sopra.
const dallAlto = {
  giocatore: { macchina: disegno(`
    ...rwwr...  ...rwwr...
    .yrrwwrry.  .yrrwwrry.
    srrrwwrrrs  drrrwwrrrd
    srrrwwrrrs  srrrwwrrrs
    .rccccccr.  .rccccccr.
    .rccccccr.  .rccccccr.
    .rrrwwrrr.  .rrrwwrrr.
    .rrrwwrrr.  .rrrwwrrr.
    srccccccrs  drccccccrd
    srrrwwrrrs  srrrwwrrrs
    .rrrwwrrr.  .rrrwwrrr.
    ..o....o..  ..y....y..`),
  moto: disegno(`
    ...ss...  ...dd...
    ...dd...  ...ss...
    ...yy...  ...yy...
    ss.mm.ss  ss.mm.ss
    .fmmmmf.  .fmmmmf.
    ..wwww..  ..wwww..
    ..wccw..  ..wccw..
    ..wwww..  ..wwww..
    .bbbbbb.  .bbbbbb.
    ..mmmm..  ..mmmm..
    ...dd...  ...ss...
    ...oo...  ...yy...`) },
  cattivo: { auto: disegno(`
    ...pppp...
    .pppppppp.
    spppppppps
    spccccccps
    .pccccccp.
    .pppppppp.
    .pppppppp.
    .pccccccp.
    spppppppps
    spppppppps
    .rrpppprr.`),
  moto: disegno(`
    ...dd...
    ss.pp.ss
    .fppppf.
    ..kkkk..
    ..kddk..
    ..kkkk..
    .pppppp.
    ..pppp..
    ...pp...
    ...ss...
    ...rr...`) },
};

export const FIGURE = Object.freeze({ giocatore: Object.freeze(giocatore), buono: Object.freeze(buono), cattivo: Object.freeze(cattivo) });

export const DALL_ALTO = Object.freeze({ giocatore: Object.freeze(dallAlto.giocatore), cattivo: Object.freeze(dallAlto.cattivo) });

export const TEMI = congela({
  oro: { colori: { fondo: 't', stelle: 'o', bordo: 'y', evidenza: 'y' }, sfondo: 'griglia' },
  spazio: { colori: { fondo: 'n', stelle: 'b', bordo: 'c', evidenza: 'y' }, sfondo: 'stelle' },
  mare: { colori: { fondo: 'n', stelle: 'b', bordo: 'c', evidenza: 'w' }, sfondo: 'onde' },
  bosco: { colori: { fondo: 't', stelle: 'g', bordo: 'l', evidenza: 'y' }, sfondo: 'alberi' },
  fuoco: { colori: { fondo: 't', stelle: 'r', bordo: 'o', evidenza: 'y' }, sfondo: 'lava' },
  ghiaccio: { colori: { fondo: 'n', stelle: 's', bordo: 'c', evidenza: 'w' }, sfondo: 'neve' },
  citta: { colori: { fondo: 'n', stelle: 'o', bordo: 'm', evidenza: 'c' }, sfondo: 'palazzi' },
  notte: { colori: { fondo: 'n', stelle: 'p', bordo: 'p', evidenza: 'm' }, sfondo: 'stelle' },
});

// ogni nota o pausa dura mezza battuta al bpm indicato
export const MUSICHE = congela({
  allegra: { note: 'c5 e5 g5 e5 f5 a5 g5 - e5 g5 e5 c5 d5 e5 d5 - c5 e5 g5 e5 f5 a5 c6 - b5 g5 a5 b5 c6 - c5 -', bpm: 132, onda: 'square' },
  tesa: { note: 'a3 - a3 c4 a3 - g3 a3 a3 - a3 c4 d#4 d4 c4 g3 f3 - f3 a3 f3 - e3 f3 g#3 - b3 - e4 d4 c4 b3', bpm: 150, onda: 'saw' },
  spaziale: { note: 'a3 e4 a4 c5 e5 c5 a4 e4 f3 c4 f4 a4 c5 a4 f4 c4 c4 g4 c5 e5 g5 e5 c5 g4 g3 d4 g4 b4 d5 b4 g4 d4', bpm: 112, onda: 'triangle' },
  calma: { note: 'g4 - b4 d5 - b4 a4 - g4 - e4 - g4 - - - a4 - c5 e5 - c5 b4 - g4 - a4 - g4 - - -', bpm: 84, onda: 'triangle' },
  eroica: { note: 'c4 - c4 c4 g4 - - e4 f4 - e4 d4 c5 - - g4 a4 - g4 f4 e4 - c4 - d4 e4 f4 d4 g4 - g4 -', bpm: 128, onda: 'square' },
  nessuna: null,
});
