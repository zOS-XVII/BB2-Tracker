// Guida di Boundless Black 2 dentro il tracker: le pagine della wiki di zOS (Pokémon > Boundless Black 2)
// rifatte in JavaScript semplice, come stringhe HTML. Nessuna dipendenza: i dati arrivano già caricati in ctx.G.
//
//   pagina(tipo, id, ctx)   -> { titolo, html } oppure null se la pagina non esiste
//   dopoDisegno(radice, ctx) -> collega le parti interattive (ricerche, filtri, varianti, calcolatore del DexNav)
//
// Tutto è cliccabile come in una wiki: ogni nome passa da ctx.link(tipo, id, html).
// Le scelte (storia, starter, modalità, stagione, ricerca del Pokédex...) restano in memoria cambiando pagina.

// ------------------------------------------------------------------ sezioni del menu

/** Etichette dell'interfaccia: [italiano, inglese] (da testi.ts della wiki). */
const ETICHETTE = {
  selvatici: ['Pokémon selvatici', 'Wild Pokémon'],
  allenatori: ['Allenatori', 'Trainers'],
  strutture: ['Strutture', 'Venues'],
  strumenti: ['Strumenti chiave', 'Key Items'],
  mt: ['MT', 'TMs'],
  tutor: ['Tutor', 'Move Tutors'],
  livelli: ['Level cap', 'Level caps'],
  leggendari: ['Leggendari', 'Legendaries'],
  warp: ['Warp Ride', 'Warp Ride'],
  segreti: ['Segreti', 'Secrets'],
  pokedex: ['Pokédex', 'Pokédex'],
  mostra: ['Mostra', 'Show'],
  formeBase: ['Normali', 'Regular'],
  formeLegg: ['Leggendari', 'Legendaries'],
  formeLeggSp: ['Leggendari, misteriosi e Ultracreature', 'Legendaries, mythicals and Ultra Beasts'],
  formeMega: ['Mega', 'Mega'],
  formeGiga: ['Gigamax', 'Gigantamax'],
  formeAltre: ['Altre forme', 'Other forms'],
  formeAltreSp: ['Archeorisveglio, Zacian e Zamazenta Re, forme di lotta (Aegislash Spada, Wishiwashi Banco, Greninja di Ash…)', 'Primal, Crowned Zacian and Zamazenta, battle forms (Blade Aegislash, School Wishiwashi, Ash-Greninja…)'],
  dexnav: ['DexNav', 'DexNav'],
  fonte: ['Dati dalla guida di', 'Data from the guide by'],
  // filtri
  storia: ['Storia', 'Story'],
  prePartita: ['Pre-Lega', 'Pre-game'],
  postPartita: ['Post-Lega', 'Post-game'],
  johto: ['Johto', 'Johto'],
  tutti: ['Tutto', 'All'],
  starter: ['Starter', 'Starter'],
  modalita: ['Modalità', 'Mode'],
  facile: ['Facile', 'Easy'],
  normale: ['Normale', 'Normal'],
  sfida: ['Challenge', 'Challenge'],
  debRes: ['Debolezze e resistenze', 'Weaknesses and resistances'],
  doveMt: ['Dove', 'Where'],
  posizioneIgnota: ['Posizione non indicata nella guida', 'Location not listed in the guide'],
  fonteMt: ['Posizioni delle MT: nuova guida di Boundless Black 2 (low-priority); dove manca, Nero 2 / Bianco 2 (PokémonDB).',
    'TM locations: the new Boundless Black 2 guide (low-priority); where missing, Black 2 / White 2 (PokémonDB).'],
  fonteTutor: ['Dati dalla nuova guida di Boundless Black 2:', 'Data from the new Boundless Black 2 guide:'],
  mosseTutor: ['Mosse dai tutor', 'Tutor moves'],
  imparanoTutor: ['La imparano dal tutor', 'Learned from a tutor'],
  costo: ['Costo', 'Cost'],
  postLega: ['Post-Lega', 'Post-game'],
  stagione: ['Stagione', 'Season'],
  cerca: ['Cerca…', 'Search…'],
  cercaDex: ['Cerca nome, tipo o abilità', 'Search name, type or ability'],
  cercaLuogo: ['Cerca luogo o Pokémon', 'Search place or Pokémon'],
  cercaAllenatore: ['Cerca allenatore, luogo o Pokémon', 'Search trainer, place or Pokémon'],
  nessunRisultato: ['Nessun risultato.', 'No results.'],
  // Pokémon
  num: ['N°', 'No.'],
  nome: ['Nome', 'Name'],
  tipo: ['Tipo', 'Type'],
  totale: ['Totale', 'Total'],
  statBase: ['Statistiche base', 'Base stats'],
  abilitaT: ['Abilità', 'Abilities'],
  abilitaNascosta: ['Nascosta', 'Hidden'],
  evoluzione: ['Evoluzione', 'Evolution'],
  nonSiEvolve: ['Non si evolve.', 'Does not evolve.'],
  mosseLivello: ['Mosse per livello', 'Level-up moves'],
  mosseMt: ['MT e MN', 'TMs and HMs'],
  mosseUovo: ['Mosse uovo', 'Egg moves'],
  tutorT: ['Tutor', 'Tutor'],
  mosseUguali: ['Stesse mosse di', 'Same moves as'],
  dove: ['Dove trovarlo', 'Where to find it'],
  nonSelvatico: ['Non si trova allo stato selvatico.', 'Not found in the wild.'],
  usatoDa: ['Usato dagli allenatori', 'Used by trainers'],
  nessunAllenatore: ['Nessun allenatore lo usa.', 'No trainer uses it.'],
  forme: ['Forme', 'Forms'],
  // mosse
  mossa: ['Mossa', 'Move'],
  mosse: ['Mosse', 'Moves'],
  categoria: ['Cat.', 'Cat.'],
  potenza: ['Pot.', 'Pow'],
  precisione: ['Prec.', 'Acc'],
  pp: ['PP', 'PP'],
  lv: ['Lv.', 'Lv'],
  evo: ['Evo', 'Evo'],
  imparanoLivello: ['La imparano salendo di livello', 'Learned by level-up'],
  imparanoMt: ['La imparano con MT/MN', 'Learned by TM/HM'],
  imparanoUovo: ['La imparano come mossa uovo', 'Learned as an Egg move'],
  nessuno: ['Nessuno.', 'None.'],
  // abilità
  conAbilita: ['Pokémon con questa abilità', 'Pokémon with this ability'],
  // luoghi
  luogo: ['Luogo', 'Place'],
  incontri: ['Pokémon selvatici', 'Wild Pokémon'],
  allenatoriQui: ['Allenatori', 'Trainers'],
  leggendariQui: ['Leggendari e segreti', 'Legendaries and secrets'],
  strumentiQui: ['Strumenti', 'Items'],
  strumentiTrovati: ['Strumenti', 'Items'],
  // allenatori
  chi: ['Chi', 'Who'],
  set: ['Set possibili', 'Possible sets'],
  tuoStarter: ['Il tuo starter', 'Your starter'],
  dalGioco: ['letto dal gioco', 'read from the game'],
  // vari
  probabilita: ['Prob.', 'Odds'],
  livello: ['Livello', 'Level'],
  nessunCap: ['Nessun limite', 'No cap'],
  pokemonT: ['Pokémon', 'Pokémon'],
  ordina: ['Ordina', 'Sort'],
};

/** Le sezioni della guida, nell'ordine del menu. */
export const SEZIONI = ['pokedex', 'selvatici', 'allenatori', 'strutture', 'strumenti', 'mt', 'tutor', 'livelli', 'leggendari', 'segreti', 'dexnav', 'warp']
  .map((id) => ({ id, it: ETICHETTE[id][0], en: ETICHETTE[id][1] }));

// ------------------------------------------------------------------ scelte ricordate (in memoria, per tutta la sessione)

const stato = {
  fase: 'pre',            // 'pre' | 'post' | 'johto' | 'all'
  starter: 0,             // 0 Snivy, 1 Tepig, 2 Oshawott
  modalita: 'normal',     // 'easy' | 'normal' | 'challenge'
  stagione: 0,            // 0 primavera ... 3 inverno
  dexQ: '', dexTipo: null, dexOrd: { k: 'd', dir: 1 },
  // filtro per voto delle statistiche base: quale statistica ('b' = totale, 0-5) e quali lettere (vuoto = tutte)
  dexVotoK: 'b', dexVoti: [],
  // gruppi di forme nascosti nel Pokédex ('legg', 'mega', 'giga', 'altre'; 'base' = le forme normali)
  dexNascoste: [],
  selvQ: '', selvTipo: null,
  lr: 25, n: 5,           // calcolatore del DexNav
  daGioco: {},            // scelte lette dal gioco dal tracker (starter, stagione)
};
const STARTER = ['Snivy', 'Tepig', 'Oshawott'];
const FASI = [['pre', 'prePartita'], ['post', 'postPartita'], ['johto', 'johto'], ['all', 'tutti']];
const MODI = [['easy', 'facile'], ['normal', 'normale'], ['challenge', 'sfida']];
const NUMERICI = new Set(['starter', 'stagione']);
const GIORNI_IT = { Sun: 'Dom', Mon: 'Lun', Tue: 'Mar', Wed: 'Mer', Thu: 'Gio', Fri: 'Ven', Sat: 'Sab' };

// ------------------------------------------------------------------ utilità

/** Come slug() della wiki: minuscole senza accenti, trattini al posto del resto. */
export function slug(s) {
  return String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
/** Testo scuro sui colori chiari. */
function testoSu(colore) {
  const n = parseInt(colore.slice(1), 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 165 ? '#1a1a1a' : '#ffffff';
}
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Voti delle statistiche (come nella wiki): rosso scuro, ocra, verde, smeraldo, ciano
const COLORI_VOTO = { D: '#9b2226', C: '#c8961e', B: '#2a9d6a', A: '#10b981', S: '#22d3ee' };
const SOGLIE_STAT = [[120, 'S'], [100, 'A'], [80, 'B'], [50, 'C'], [0, 'D']];
const SOGLIE_TOTALE = [[600, 'S'], [500, 'A'], [420, 'B'], [330, 'C'], [0, 'D']];

/** Voto da D a S di una statistica base (o del totale), con il colore della sua fascia. */
function voto(v, totale = false) {
  const l = (totale ? SOGLIE_TOTALE : SOGLIE_STAT).find(([min]) => v >= min)[1];
  const c = COLORI_VOTO[l];
  return { l, c, ink: testoSu(c) };
}
const etVoto = (v, totale = false) => {
  const x = voto(v, totale);
  return `<span class="g-voto" style="--c:${x.c};--ink:${x.ink}">${x.l}</span>`;
};
const totale = (m) => m.s.reduce((a, b) => a + b, 0);

function inFase(f) {
  return stato.fase === 'all' || !f || !f.length || f.includes(stato.fase);
}
function livelloDa(lv, dl) {
  const m = stato.modalita;
  return String(m === 'easy' ? Math.max(1, lv - dl) : m === 'challenge' ? lv + dl : lv);
}
/** Variante di un allenatore mostrata all'inizio, seguendo starter, modalità e fase scelte. */
function variantePredefinita(st, v) {
  if (st) return stato.starter;
  if (!v || !v.length) return 0;
  if (stato.modalita === 'challenge') {
    const fase = stato.fase === 'post' ? v.findIndex((x) => x.ch && x.late) : -1;
    const i = fase >= 0 ? fase : v.findIndex((x) => x.ch && !x.late);
    if (i >= 0) return i;
  }
  if (stato.fase === 'post') {
    const i = v.findIndex((x) => x.late && !x.ch);
    if (i >= 0) return i;
  }
  const i = v.findIndex((x) => !x.late && !x.ch);
  return i >= 0 ? i : 0;
}
const codVarianti = (v) => (v ?? []).map((x) => (x.late ? 'l' : '') + (x.ch ? 'c' : '')).join('|');
const decVarianti = (s) => (s == null ? [] : s.split('|').map((x) => ({ late: x.includes('l'), ch: x.includes('c') })));

// ------------------------------------------------------------------ indici sui dati (calcolati una volta per ogni G)

const cacheIndici = new WeakMap();

function indici(G) {
  let I = cacheIndici.get(G);
  if (I) return I;
  const dex = G.dex;
  const mons = dex.mons;
  const monPerK = new Map(mons.map((m) => [m.k, m]));
  const posMon = new Map(mons.map((m, i) => [m.k, i]));
  const monPerNome = new Map();
  for (const m of mons) if (!monPerNome.has(m.n.toLowerCase())) monPerNome.set(m.n.toLowerCase(), m.k);
  const mossaPerNome = new Map(Object.entries(dex.moves).map(([id, m]) => [m[0].toLowerCase(), id]));
  const abilitaPerNome = new Map(Object.entries(dex.abilities).map(([id, a]) => [a[0].toLowerCase(), id]));

  const varie = G.varie ?? {};
  const leggende = [...(varie.leggendari?.l ?? []), ...(varie.segreti?.l ?? [])];
  const righeStrumenti = [...(varie.strumenti ?? []), ...(varie.mt ?? [])].flatMap((s) => s.g.flatMap((g) => g.r));

  // luoghi con una pagina: selvatici, allenatori e i "Dove" dei leggendari che sono nomi esatti
  const luoghi = new Map();
  for (const l of G.selvatici ?? []) luoghi.set(slug(l.n), l.n);
  for (const l of G.allenatori ?? []) luoghi.set(slug(l.n), l.n);
  for (const e of leggende) for (const [k, x] of e.fatti ?? []) {
    if (k === 'Where' && !/[,(]|\d+F\b|B\dF\b/.test(x) && !luoghi.has(slug(x))) luoghi.set(slug(x), x);
  }
  // e tutti i luoghi della mappa (anche le città senza selvatici né allenatori: hanno strumenti, MT, tutor...)
  for (const M of Object.values(MAPPE)) for (const n of Object.keys(M.luoghi)) {
    const s = slug(n);
    if (![...luoghi.keys()].some((k) => k === s || k.startsWith(s + '-'))) luoghi.set(s, n);
  }
  const strutture = new Map((G.strutture ?? []).map((s) => [slug(s.n), s]));

  // allenatori: id stabile = posizione nell'elenco (come nella wiki)
  const elencoAllenatori = [];
  for (const l of G.allenatori ?? []) {
    for (const a of l.a) elencoAllenatori.push({ id: elencoAllenatori.length, a, luogo: l.n, fase: a.f ?? l.f });
  }
  const allenatoriPerK = new Map();
  for (const r of elencoAllenatori) {
    for (const k of new Set(r.a.p.map((p) => p.k).filter(Boolean))) {
      if (!allenatoriPerK.has(k)) allenatoriPerK.set(k, []);
      allenatoriPerK.get(k).push(r);
    }
  }
  // dove si trova ogni Pokémon selvatico
  const dovePerK = new Map();
  for (const l of G.selvatici ?? []) {
    for (const met of l.m) {
      for (const e of met.l ?? []) {
        if (!e.k) continue;
        if (!dovePerK.has(e.k)) dovePerK.set(e.k, []);
        dovePerK.get(e.k).push({ luogo: l.n, metodo: met.h, o: e.o, lv: e.lv, stag: e.s && l.stagioni ? e.s.map((i) => l.stagioni[i]).join(', ') : l.stagione });
      }
    }
  }
  I = { monPerK, posMon, monPerNome, mossaPerNome, abilitaPerNome, leggende, righeStrumenti, luoghi, strutture,
    elencoAllenatori, allenatoriPerK, dovePerK, reLuoghi: {} };
  cacheIndici.set(G, I);
  return I;
}

// ------------------------------------------------------------------ contesto di una pagina

/** Raccoglie dati, lingua e funzioni di link in un oggetto solo (come il servizio Bb2 della wiki). */
function crea(ctx) {
  const G = ctx.G;
  const I = indici(G);
  const it = ctx.lang() === 'it';
  const e = (s) => ctx.esc(s == null ? '' : String(s));
  const t = (s) => (s == null || s === '' ? '' : ctx.tr(String(s)));
  const d = {
    ctx, G, I, it, e, t,
    /** testo tradotto ed escapato */
    te: (s) => e(t(s)),
    /** etichetta dell'interfaccia */
    l: (k) => ETICHETTE[k][it ? 0 : 1],
    /** scelta al volo fra italiano e inglese */
    x: (a, b) => (it ? a : b),
    img: (file, cls = '') => (file ? `<img class="g-spr ${cls}" src="${e(ctx.img(file))}" alt="" loading="lazy">` : ''),
    link: (tipo, id, html) => ctx.link(tipo, String(id), html),
    statNomi: it ? ['PS', 'Att.', 'Dif.', 'Att. Sp.', 'Dif. Sp.', 'Vel.'] : ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'],
  };
  return d;
}

// ---- link a ogni voce (testo semplice se la voce non ha una pagina)

function mon(d, k) { return k ? d.I.monPerK.get(k) : undefined; }
function linkMon(d, k, html) {
  return k && d.I.monPerK.has(k) ? d.link('pokemon', k, html) : html;
}
/** Nome del Pokémon tradotto e cliccabile. */
const nomeMon = (d, k, n) => linkMon(d, k, d.te(n ?? mon(d, k)?.n));

function idMossa(d, m) {
  if (m == null) return null;
  const s = String(m);
  if (d.G.dex.moves[s]) return s;
  return typeof m === 'string' ? d.I.mossaPerNome.get(s.toLowerCase()) ?? null : null;
}
function nomeMossa(d, m) {
  const id = idMossa(d, m);
  return d.t(id ? d.G.dex.moves[id][0] : m);
}
function linkMossa(d, m, html) {
  const id = idMossa(d, m);
  const h = html ?? d.e(nomeMossa(d, m));
  return id ? d.link('mossa', id, h) : h;
}
function idAbilita(d, a) {
  if (a == null) return null;
  const s = String(a);
  if (d.G.dex.abilities[s]) return s;
  return typeof a === 'string' ? d.I.abilitaPerNome.get(s.toLowerCase()) ?? null : null;
}
function linkAbilita(d, a, html) {
  const id = idAbilita(d, a);
  const h = html ?? d.te(id ? d.G.dex.abilities[id][0] : a);
  return id ? d.link('abilita', id, h) : h;
}
// ---- mappa di Unima (mappa del gioco di Boundless Black 2, 256x168): posizione di ogni luogo in coordinate 1024x672.
// c = città (nome sempre visibile con «Nomi»), l = percorso, grotta, luogo
const MAPPA_UNIMA = {
  'Aspertia City': [56, 612, 'c'], 'Floccesy Town': [132, 508, 'c'], 'Virbank City': [276, 508, 'c'], 'Castelia City': [528, 520, 'c'],
  'Nimbasa City': [528, 364, 'c'], 'Driftveil City': [296, 364, 'c'], 'Mistralton City': [160, 268, 'c'], 'Icirrus City': [296, 172, 'c'],
  'Opelucid City': [528, 172, 'c'], 'Lacunosa Town': [760, 172, 'c'], 'Undella Town': [896, 268, 'c'], 'Humilau City': [940, 144, 'c'],
  'Lentimas Town': [748, 268, 'c'], 'Black City': [760, 364, 'c'], 'Nacrene City': [812, 472, 'c'], 'Striaton City': [912, 472, 'c'],
  'Accumula Town': [928, 552, 'c'], 'Nuvema Town': [928, 632, 'c'], 'Pokémon League': [680, 60, 'c'],
  'Route 1': [926, 590], 'Route 2': [918, 506], 'Route 3': [858, 470], 'Route 4': [528, 470], 'Route 5': [458, 366], 'Route 6': [222, 314],
  'Route 7': [226, 222], 'Route 8': [350, 170], 'Route 9': [486, 174], 'Route 11': [590, 174], 'Route 12': [706, 174], 'Route 13': [826, 218],
  'Route 14': [826, 318], 'Route 15': [705, 364], 'Route 16': [590, 366], 'Route 17': [850, 632], 'Route 18': [812, 631], 'Route 19': [58, 534],
  'Route 20': [198, 506], 'Route 21': [937, 181], 'Route 22': [886, 142], 'Route 23': [782, 98],
  'Floccesy Ranch': [164, 472], 'Pledge Grove': [164, 552], 'Virbank Complex': [256, 552], 'Castelia Sewers': [623, 572],
  'Relic Passage': [420, 472], 'Desert Resort': [460, 416], 'Lostlorn Forest': [584, 336], 'Driftveil Drawbridge': [390, 358],
  'Marvelous Bridge': [650, 358], 'Chargestone Cave': [165, 321], 'Mistralton Cave': [256, 284],
  'Celestial Tower': [216, 200], 'Twist Mountain': [288, 220], 'Clay Tunnel': [288, 308], 'Dragonspiral Tower': [264, 124], 'Moor of Icirrus': [352, 144],
  // (posizioni prese dalla mappa del gioco: Pokéwood, Isola Libertà, PWT, Centro Pokétrasporto, Ruine Controllo Medaglia)
  'Pokéstar Studios': [255, 459], 'Liberty Garden': [296, 579], 'Pokémon World Tournament': [305, 412], 'PokéTransfer Lab': [706, 335],
  'Badge Check Gates': [616, 103],
  'Tubeline Bridge': [414, 166], 'Village Bridge': [654, 166], 'Strange House': [792, 236], 'Reversal Mountain': [824, 268], 'Undella Bay': [924, 240],
  'Abundant Shrine': [788, 308], 'Seaside Cave': [940, 212], 'Giant Chasm': [832, 144], 'Victory Road': [736, 64], 'Wellspring Cave': [860, 440],
  'Dreamyard': [956, 472], 'Pinwheel Forest': [776, 500], 'Skyarrow Bridge': [646, 490], 'P2 Laboratory': [856, 604], 'Nature Preserve': [26, 118],
  'Entralink': [527, 267],
};
// luoghi dentro un altro luogo della mappa: niente punto proprio (coprirebbe il nome di quello grande), si evidenzia quello
const DENTRO = {
  'Iceberg Chamber': 'Twist Mountain', 'Guidance Chamber': 'Mistralton Cave', 'Underground Ruins': 'Clay Tunnel', 'Rock Peak Chamber': 'Clay Tunnel',
  'Iron Chamber': 'Clay Tunnel', 'Castelia Park': 'Castelia City', 'Relic Castle': 'Desert Resort', 'Dragon\'s Den': 'Blackthorn City',
};
// ---- mappa di Johto (la zona aggiunta da Boundless Black 2; immagine 644x427): coordinate in 1024x679
const MAPPA_JOHTO = {
  'Olivine City': [259, 361, 'c'], 'Cianwood City': [149, 482, 'c'], 'Ecruteak City': [402, 240, 'c'], 'Violet City': [475, 361, 'c'], 'Goldenrod City': [367, 461, 'c'],
  'Azalea Town': [402, 601, 'c'], 'Mahogany Town': [547, 240, 'c'], 'Blackthorn City': [692, 240, 'c'], 'Cherrygrove City': [585, 522, 'c'], 'New Bark Town': [730, 520, 'c'],
  'Route 29': [655, 520], 'Route 30': [584, 453], 'Route 31': [533, 361], 'Dark Cave': [692, 291], 'Route 32': [475, 477],
  'Ruins of Alph': [439, 402], 'Union Cave': [474, 561], 'Route 33': [475, 598], 'Slowpoke Well': [440, 601], 'Ilex Forest': [367, 601],
  'Route 34': [367, 533], 'Route 35': [367, 410], 'National Park': [367, 361], 'Route 36': [421, 361], 'Route 37': [402, 302],
  'Burned Tower': [367, 192], 'Bell Tower': [405, 192], 'Sprout Tower': [523, 321], 'Route 38': [331, 240], 'Route 39': [259, 302],
  'Route 40': [223, 366], 'Route 41': [191, 479], 'Whirl Islands': [221, 482], 'Route 47': [81, 475],
  'Route 48': [76, 439], 'Route 42': [512, 240], 'Mt. Mortar': [475, 242], 'Route 43': [547, 167],
  'Lake of Rage': [547, 100], 'Route 44': [620, 240], 'Ice Path': [741, 199], 'Route 45': [693, 374],
  'Route 46': [657, 480], 'Route 27': [890, 522], 'Tohjo Falls': [800, 520], 'Route 26': [979, 445], 'Victory Road (Johto)': [979, 361],
  'Route 28': [925, 361], 'Mt. Silver': [873, 361],
  'Safari Zone Gate': [79, 378],
  'Olivine Lighthouse': [307, 359],
  'Indigo Plateau': [981, 281, 'c'],
};
const MAPPE = {
  unima: { img: 'img/unima.png', alt: 672, luoghi: MAPPA_UNIMA, nome: ['Mappa di Unima', 'Unova map'] },
  johto: { img: 'img/johto.png', alt: 679, luoghi: MAPPA_JOHTO, nome: ['Mappa di Johto', 'Johto map'] },
};
/** La regione (unima | johto) di un luogo della mappa. */
const regioneDi = (luogo) => Object.keys(MAPPE).find((k) => MAPPE[k].luoghi[DENTRO[luogo] ?? luogo]) ?? null;
/** Il luogo della mappa per un nome della guida («Relic Castle: depths» -> Relic Castle, «Mt. Silver 1F» -> Mt. Silver), o null. */
const luogoMappa = (nome) => {
  const base = String(nome ?? '').replace(/\s*:.*$/, '').trim();
  if (regioneDi(base)) return DENTRO[base] ?? base;
  if (/^Mt\. Silver\b/.test(base)) return 'Mt. Silver';
  return null;
};
/** La mappa di una regione con i luoghi evidenziati (passando col mouse si vede il nome; clic: pagina del luogo). */
function mappaRegione(d, regione, evidenziati, qui = null) {
  const M = MAPPE[regione];
  const pin = Object.entries(M.luoghi).map(([nome, [x, y, tipo]]) => {
    const on = evidenziati.has(nome);
    const s = slug(nome);
    const r = tipo === 'c' ? 15 : 11;
    // vicino ai bordi il nome si allinea verso l'interno (altrimenti resta tagliato)
    const anc = x < 170 ? 'start' : x > 854 ? 'end' : 'middle';
    const tx = anc === 'start' ? Math.max(6, x - r) : anc === 'end' ? Math.min(1018, x + r) : x;
    const ty = y - r - 8 < 30 ? y + r + 30 : y - r - 8;
    const et = `<text x="${tx}" y="${ty}" text-anchor="${anc}">${d.te(nome)}</text>`;
    const corpo = `<circle class="g-pin-alone" cx="${x}" cy="${y}" r="${r + 9}"/><circle class="g-pin-punto" cx="${x}" cy="${y}" r="${r}"/>${et}`;
    const cl = `g-pin g-pin-${tipo === 'c' ? 'c' : 'l'}${on ? ' g-pin-on' : ''}${nome === qui ? ' g-pin-qui' : ''}`;
    // luoghi divisi in parti nella guida (Cava Pietrelettrica: 1F, B1F...): la pagina le raccoglie tutte
    const dest = partiLuogo(d, s).length ? ['luogo', s] : d.I.strutture.has(s) ? ['struttura', s] : null;
    // collegamento SVG con gli stessi attributi dei collegamenti del tracker (a.vl con data-v / data-id)
    return dest
      ? `<a class="vl ${cl}" data-pin="${d.e(nome)}" data-v="${dest[0]}" data-id="${d.e(dest[1])}" href="#v=${dest[0]}:${encodeURIComponent(dest[1])}">${corpo}</a>`
      : `<g class="${cl}" data-pin="${d.e(nome)}">${corpo}</g>`;
  });
  // prima i luoghi non evidenziati, poi quelli evidenziati (sopra), poi le città
  const ordinati = [...pin.filter((h) => !h.includes('g-pin-on')), ...pin.filter((h) => h.includes('g-pin-on') && !h.includes('g-pin-qui')),
    ...pin.filter((h) => h.includes('g-pin-qui'))];
  // con tanti luoghi evidenziati i nomi si vedono passando col mouse (altrimenti si sovrappongono)
  const quanti = [...evidenziati].filter((n) => M.luoghi[n]).length;
  return `<div class="g-mappa g-mappa-${regione}${quanti > 6 ? ' g-tanti' : ''}" data-g-mappa>
    <img src="${M.img}" alt="" loading="lazy">
    <svg viewBox="0 0 1024 ${M.alt}" aria-label="${d.e(d.ctx.t(...M.nome))}">${ordinati.join('')}</svg>
    <button type="button" class="g-chip g-mappa-nomi" data-g-mappanomi aria-pressed="false">${d.e(d.ctx.t('Nomi', 'Names'))}</button>
  </div>`;
}

function linkLuogo(d, nome, html) {
  if (!nome) return '';
  const s = slug(nome);
  const h = html ?? d.te(nome);
  if (d.I.luoghi.has(s)) return d.link('luogo', s, h);
  if (d.I.strutture.has(s)) return d.link('struttura', s, h);
  return h;
}
const linkStrumento = (d, nome, html) => (nome ? d.link('strumento', nome, html ?? d.te(nome)) : '');
const linkNatura = (d, nome) => (nome ? d.link('natura', nome, d.te(nome)) : '');
const linkAllenatore = (d, r, html) => d.link('allenatore', String(r.id), html);
const linkSez = (d, id) => d.link('sez', id, d.e(d.l(id)));
/** Categoria della mossa come riquadro colorato: Fisico (rosso), Speciale (blu), Stato (grigio). */
const categoria = (d, c) => `<span class="cat-badge cat-${c}">${d.te(d.G.dex.cats[c])}</span>`;
/** Icona di un Pokémon: quella nitida del tracker se c'è, altrimenti quella della guida. */
const icona = (d, k, file, cls = 'g-ic') => d.ctx.icona?.(k, cls) ?? d.img(file, cls);
const tipi = (d, ts) => `<span class="g-tipi">${(ts ?? []).map((t) => d.ctx.chipTipo(t)).join('')}</span>`;
const colore = (d, t) => d.G.dex.colours[t] ?? '#888';

/** Regex che trova i nomi dei luoghi (nella lingua scelta) dentro un testo, dal più lungo. */
function reLuoghi(d) {
  const chiave = d.it ? 'it' : 'en';
  if (d.I.reLuoghi[chiave]) return d.I.reLuoghi[chiave];
  const per = new Map();
  for (const [s, n] of d.I.luoghi) for (const x of [n, d.t(n)]) if (x.length >= 4 || /^[A-Z]{3}$/.test(x)) per.set(x.toLowerCase(), s);
  for (const [s, st] of d.I.strutture) for (const x of [st.n, d.t(st.n)]) if (x.length >= 4 && !per.has(x.toLowerCase())) per.set(x.toLowerCase(), 'struttura:' + s);
  const alt = [...per.keys()].sort((a, b) => b.length - a.length).map(escRe);
  const re = alt.length ? new RegExp('(?<![\\p{L}\\d])(?:' + alt.join('|') + ')(?![\\p{L}\\d])', 'giu') : null;
  return (d.I.reLuoghi[chiave] = { re, per });
}
/** Testo descrittivo tradotto, con i nomi dei luoghi citati trasformati in link (come in una wiki). */
function testo(d, s) {
  const tx = d.t(s);
  const { re, per } = reLuoghi(d);
  if (!re) return d.e(tx);
  let out = '', i = 0;
  for (const m of tx.matchAll(re)) {
    const dest = per.get(m[0].toLowerCase());
    out += d.e(tx.slice(i, m.index));
    out += dest.startsWith('struttura:') ? d.link('struttura', dest.slice(10), d.e(m[0])) : d.link('luogo', dest, d.e(m[0]));
    i = m.index + m[0].length;
  }
  return out + d.e(tx.slice(i));
}

// ------------------------------------------------------------------ pezzi riusati

const scatola = (titolo, corpo, cls = '') => `<section class="g-box ${cls}">${titolo ? `<h3 class="g-testa">${titolo}</h3>` : ''}<div class="g-corpo">${corpo}</div></section>`;
const h2 = (s) => `<h2 class="g-h2">${s}</h2>`;
const vuoto = (s) => `<p class="g-vuoto">${s}</p>`;
const etichetta = (s, cls = '') => `<span class="g-et ${cls}">${s}</span>`;
const chip = (attr, testoHtml, premuto, stile = '') => `<button type="button" class="g-chip" ${attr} aria-pressed="${premuto}"${stile ? ` style="${stile}"` : ''}>${testoHtml}</button>`;

function titoloPagina(d, nome, extra = '') {
  const tr = d.t(nome);
  return `<div class="g-titolo"><h1 class="g-h1">${d.e(tr)}</h1>${d.it && tr !== nome ? `<span class="g-en">${d.e(nome)}</span>` : ''}${extra}</div>`;
}
const briciole = (...parti) => `<div class="g-briciole">${parti.join(' <span class="smorto">›</span> ')}</div>`;
const fonte = (d) => `<p class="g-fonte">${d.e(d.l('fonte'))} <a href="https://magickappy.github.io/boundless-black-2/docs/" target="_blank" rel="noopener">MagicKappy</a></p>`;

/** Barra dei filtri: storia e, per gli allenatori, starter e modalità. */
function filtri(d, allenatori = false) {
  const gruppo = (nome, chips) => `<div class="g-gruppo"><span class="smorto">${d.e(nome)}</span>${chips}</div>`;
  let h = gruppo(d.l('storia'), FASI.map(([v, et]) => chip(`data-g-imposta="fase" data-g-val="${v}"`, d.e(d.l(et)), stato.fase === v)).join(''));
  if (allenatori) {
    h += gruppo(d.l('starter') + (stato.daGioco.starter ? ` · ${d.l('dalGioco')}` : ''), STARTER.map((s, i) => chip(`data-g-imposta="starter" data-g-val="${i}"`, d.te(s), stato.starter === i)).join(''));
    h += gruppo(d.l('modalita'), MODI.map(([v, et]) => chip(`data-g-imposta="modalita" data-g-val="${v}"`, d.e(d.l(et)), stato.modalita === v)).join(''));
  }
  return `<div class="g-filtri">${h}</div>`;
}
const cerca = (d, segnaposto, valore = '', attr = 'data-g-cerca') => `<input class="g-cerca" type="search" ${attr} placeholder="${d.e(segnaposto)}" value="${d.e(valore)}">`;

/** Testo da cercare (in minuscolo), con i nomi inglesi e quelli tradotti. */
const testoRicerca = (d, parti) => d.e(parti.filter(Boolean).flatMap((x) => [x, d.t(x)]).join(' ').toLowerCase());

/** Livello di un Pokémon di un allenatore (cambia con la modalità). */
function livello(d, p) {
  if (p.lv == null) return p.lt ? d.e(p.lt) : '';
  return `<span data-g-lv="${p.lv}:${p.dl ?? 0}">${livelloDa(p.lv, p.dl ?? 0)}</span>`;
}

/** Un Pokémon della squadra di un allenatore. */
function poke(d, p, nascosto) {
  const lv = livello(d, p);
  const fatti = [];
  if (p.na) fatti.push(linkNatura(d, p.na));
  if (p.ab?.length) fatti.push(p.ab.map((a) => linkAbilita(d, a)).join(' / '));
  if (p.it) fatti.push(`<span class="g-tenuto">${linkStrumento(d, p.it)}</span>`);
  const mosse = p.m.map((m) => {
    const id = idMossa(d, m);
    const c = id ? colore(d, d.G.dex.moves[id][1]) : '#555';
    return `<li><i class="g-punto" style="--c:${c}"></i>${linkMossa(d, m)}</li>`;
  }).join('');
  return `<div class="g-poke${nascosto ? ' g-nov' : ''}"${p.v != null ? ` data-g-v="${p.v}"` : ''}>
    <div class="g-poke-alto">
      <span class="g-foto">${linkMon(d, p.k, d.img(p.i))}</span>
      <div class="g-poke-dati">
        <div class="g-poke-nome">${nomeMon(d, p.k, p.n)}${lv ? ` <span class="smorto g-nowrap">${d.e(d.l('lv'))} ${lv}</span>` : ''}</div>
        ${tipi(d, p.t)}
      </div>
    </div>
    ${fatti.length ? `<div class="g-fatti">${fatti.join(' <span class="smorto">·</span> ')}</div>` : ''}
    ${mosse ? `<ul class="g-mosse">${mosse}</ul>` : ''}
  </div>`;
}

/** Attributi del contenitore di un allenatore: servono a dopoDisegno per cambiare variante. */
function attrAllenatore(a, forza) {
  return `data-g-all${a.st ? ' data-g-st' : ''}${a.v?.length ? ` data-g-vv="${codVarianti(a.v)}"` : ''}${forza ? ' data-g-forza' : ''}`;
}

/** Scheda completa di un allenatore, con le varianti (starter, rivincite, modalità sfida, livelli di una struttura). */
function schedaAllenatore(d, a, { rif = null, forza = false, tier = 0, attr = '', classe = '' } = {}) {
  const scelta = forza ? tier : variantePredefinita(a.st, a.v);
  const nome = d.te(a.n);
  const et = [
    ...(a.cap ?? []).map((c) => etichetta(d.te(c))),
    ...(a.tag ?? []).map((c) => etichetta(d.te(c), 'g-tag')),
    a.note ? etichetta(d.te(a.note)) : '',
  ].join('');
  let h = `<article class="g-box g-allenatore${classe}" ${attrAllenatore(a, forza)} ${attr}>
    <div class="g-all-chi">
      ${a.i ? `<span class="g-foto g-foto-all">${d.img(a.i)}</span>` : ''}
      <div class="g-all-nomi">
        <div class="smorto g-piccolo">${d.te(a.c)}</div>
        <div class="g-all-nome">${rif ? linkAllenatore(d, rif, nome) : nome}</div>
        ${et ? `<div class="g-etichette">${et}</div>` : ''}
      </div>
    </div>`;
  if (a.st) {
    h += `<div class="g-varianti"><span class="smorto">${d.e(d.l('tuoStarter'))}</span>${STARTER.map((s, i) => chip(`data-g-scegli="${i}"`, d.te(s), scelta === i)).join('')}</div>`;
  } else if (a.v?.length && !forza) {
    h += `<div class="g-varianti">${a.v.map((v, i) => chip(`data-g-scegli="${i}"`, d.te(v.l), scelta === i)).join('')}</div>`;
  }
  if (a.chi?.length) {
    h += `<details class="g-chi-elenco"><summary>${d.e(d.l('chi'))} (${a.chi.length})</summary><p>${a.chi.map((c) => `${d.e(c[0])} <span class="smorto">(${d.te(c[1])})</span>`).join(', ')}</p></details>`;
  }
  if (a.set?.length) {
    h += `<div class="g-sotto smorto">${d.e(d.l('set'))}</div><div class="g-set-elenco">${a.set.map((s) => {
      const parti = [s.it ? `<span class="g-tenuto">${linkStrumento(d, s.it)}</span>` : '', s.na ? linkNatura(d, s.na) : '', s.ev ? 'EV ' + d.e(ev(d, s.ev)) : '',
        (s.m ?? []).map((m) => linkMossa(d, m)).join(' / ')].filter(Boolean);
      return `<div class="g-set">${linkMon(d, s.k, icona(d, s.k, s.i))}<div><div>${nomeMon(d, s.k, s.n)}</div>${parti.length ? `<div class="g-fatti">${parti.join(' <span class="smorto">·</span> ')}</div>` : ''}</div></div>`;
    }).join('')}</div>`;
  }
  if (a.p.length) {
    h += `<div class="g-squadra">${a.p.map((p) => poke(d, p, p.v != null && p.v !== scelta)).join('')}</div>`;
  }
  return h + '</article>';
}
/** "HP/Def" degli EV dei set -> sigle italiane */
function ev(d, s) {
  if (!d.it) return s;
  const m = { HP: 'PS', Atk: 'Att', Def: 'Dif', SpA: 'AtSp', SpD: 'DfSp', Spe: 'Vel' };
  return s.split('/').map((x) => m[x] ?? x).join('/');
}

/** Riga compatta di un allenatore (negli elenchi), con le icone della squadra. */
function rigaAllenatore(d, r, attrExtra = '', nascosta = false) {
  const a = r.a;
  const v = variantePredefinita(a.st, a.v);
  const icone = a.p.map((p) => {
    const lv = livello(d, p);
    return `<span class="g-mini${p.v != null && p.v !== v ? ' g-nov' : ''}"${p.v != null ? ` data-g-v="${p.v}"` : ''} title="${d.te(p.n)}">${linkMon(d, p.k, icona(d, p.k, p.i) + (lv ? `<span class="g-mini-lv">${lv}</span>` : ''))}</span>`;
  }).join('');
  return `<div class="g-riga-all${nascosta ? ' g-nof' : ''}" ${attrAllenatore(a, false)} ${attrExtra}>
    <span class="g-foto">${d.img(a.i)}</span>
    <div class="g-riga-chi">${linkAllenatore(d, r, d.te(a.n))} <span class="smorto g-piccolo">· ${d.te(a.c)}</span>
      ${(a.cap ?? []).map((c) => etichetta(d.te(c))).join('')}${(a.tag ?? []).map((c) => etichetta(d.te(c), 'g-tag')).join('')}</div>
    <div class="g-icone">${icone}</div>
  </div>`;
}

/** Gli incontri selvatici di un luogo. */
function incontri(d, l) {
  let h = '';
  if (l.stagione) h += etichetta(d.te(l.stagione));
  if (l.stagioni) {
    h += `<div class="g-varianti">${l.stagioni.map((s, i) => chip(`data-g-imposta="stagione" data-g-val="${i}"`, d.te(s), stato.stagione === i)).join('')}${stato.daGioco.stagione ? ` <span class="smorto">${d.l('dalGioco')}</span>` : ''}</div>`;
  }
  for (const m of l.m) {
    h += `<div class="g-metodo"><h4 class="g-h4">${d.te(m.h)}</h4>`;
    if (m.uguale) h += `<p class="smorto g-piccolo">${d.te(m.uguale)}</p>`;
    if (m.l) {
      h += '<ol class="g-incontri">' + m.l.map((e) => {
        const cls = 'g-r-' + (e.r ?? (m.grotta ? 'grotta' : 'nessuna'));
        const nos = e.s && !e.s.includes(stato.stagione) ? ' g-nos' : '';
        const tm = mon(d, e.k)?.t ?? [];
        const qr = testoRicerca(d, [e.n, ...tm.map((t) => d.G.dex.types[t])]);
        return `<li class="${cls}${nos}"${e.s ? ` data-g-s="${e.s.join(' ')}"` : ''} data-g-r="${qr}" data-g-t="${tm.join(' ')}">
          <span class="g-odds">${d.e(e.o)}</span>
          <span class="g-icona">${linkMon(d, e.k, icona(d, e.k, e.i))}</span>
          <span class="g-inc-nome">${nomeMon(d, e.k, e.n)}</span>
          <span class="g-inc-tipi">${(mon(d, e.k)?.t ?? []).map((t) => d.ctx.chipTipo(t)).join('')}</span>
          <span class="smorto g-nowrap">${d.e(d.l('lv'))} ${d.e(e.lv)}</span></li>`;
      }).join('') + '</ol>';
    }
    if (m.strumenti?.length) {
      h += `<p class="g-piccolo smorto">${d.e(d.l('strumentiTrovati'))}: ${m.strumenti.map((s) => linkStrumento(d, s)).join(', ')}</p>`;
    }
    h += '</div>';
  }
  return h;
}

/** Un leggendario o un segreto: immagine grande, nome con livello e tipi, requisito, dove e come. */
function leggenda(d, e, attrExtra = '') {
  const tipiMon = mon(d, e.k)?.t ?? [];
  const med = /^(\d+) badges?$/i.exec(e.req ?? '')?.[1];
  const req = e.req
    ? `<div class="g-leg-req"><span class="g-leg-pill">${d.te(e.req)}</span>${med != null
      ? `<span class="g-pips">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<i class="g-pip${i < +med ? ' g-on' : ''}"></i>`).join('')}</span>` : ''}</div>` : '';
  const fatti = (e.fatti ?? []).map(([k, x]) => `<div class="g-leg-fatto"><span class="g-leg-k">${d.te(k)}</span>
      <span class="g-leg-v">${k === 'Where' && d.I.luoghi.has(slug(x)) ? linkLuogo(d, x) : testo(d, x)}</span></div>`).join('');
  return `<article class="g-box g-leg" ${attrExtra}>
    <div class="g-leg-art">${linkMon(d, e.k, d.img(e.art || e.i, 'g-leg-img'))}</div>
    <div class="g-leg-corpo">
      <div class="g-leg-testa">
        <span class="g-leg-nome">${e.i ? linkMon(d, e.k, icona(d, e.k, e.i, 'g-ic g-leg-ic')) : ""}${nomeMon(d, e.k, e.n)}</span>
        ${e.lv ? `<span class="g-leg-lv">${d.e(d.l('lv'))} ${d.e(e.lv)}</span>` : ''}
      </div>
      ${tipiMon.length ? tipi(d, tipiMon) : ''}
      ${req}
      ${fatti ? `<div class="g-leg-fatti">${fatti}</div>` : ''}
    </div>
  </article>`;
}

/** Nome di uno strumento chiave o di una MT: la MT porta anche alla sua mossa. */
function nomeStrumento(d, n) {
  const m = /^(TM|HM)(\d+) (.+)$/.exec(n);
  const id = m ? idMossa(d, m[3]) : null;
  if (id) {
    const sigla = d.it ? (m[1] === 'TM' ? 'MT' : 'MN') + m[2] : m[1] + m[2];
    return `${linkMt(d, m[1] + m[2], d.e(sigla))} ${linkMossa(d, id)}`;
  }
  return linkStrumento(d, n);
}

/** Riga di una tabella di strumenti (riusata nella pagina di un luogo). */
function rigaStrumento(d, r, attrExtra = '') {
  const foto = (r.sh ?? []).map((s) => `<img class="g-shot" src="${d.e(d.ctx.img(s))}" alt="" loading="lazy">`).join('');
  if (r.set) {
    return `<div class="g-insieme" ${attrExtra}>
      <p>${testo(d, r.w)}</p>
      <ul class="g-lista-str">${r.set.map((x) => `<li>${linkStrumento(d, x.n, d.img(x.i, 'g-ic') + d.te(x.n))}</li>`).join('')}</ul>${foto}</div>`;
  }
  let med = '';
  if (r.b != null) {
    const et = r.ch ? d.t('Champion') : r.b === 0 ? d.t('Any time') : r.b + ' ' + (d.it ? (r.b === 1 ? 'medaglia' : 'medaglie') : (r.b === 1 ? 'badge' : 'badges'));
    med = `<div class="g-medaglie"><span class="smorto">${d.e(et)}</span><span class="g-pips">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<i class="g-pip${i < r.b ? ' g-on' : ''}"></i>`).join('')}</span></div>`;
  }
  return `<div class="g-riga-str" ${attrExtra}>
    <span class="g-icona">${r.n ? linkStrumento(d, r.n, d.img(r.i, 'g-ic')) : d.img(r.i, 'g-ic')}</span>
    <div class="g-str-testo"><div>${r.n ? nomeStrumento(d, r.n) : ''}</div><div class="g-dove">${testo(d, r.w)}</div>${med}</div>
    ${foto ? `<div class="g-shots">${foto}</div>` : ''}
  </div>`;
}

/** Tabella semplice (strutture, Warp Ride): celle tradotte, luoghi cliccabili. */
function tabella(d, tab) {
  return `<div class="g-scorri"><table class="g-tab"><tr>${tab[0].map((c) => `<th>${d.te(c)}</th>`).join('')}</tr>${tab.slice(1).map((r) => `<tr>${r.map((c) => `<td>${testo(d, c)}</td>`).join('')}</tr>`).join('')}</table></div>`;
}

/** Elenco di Pokémon con icona (mosse, abilità, Warp Ride). */
function listaMon(d, voci) {
  return `<ul class="g-lista-mon">${voci.map(({ k, n, i, extra = '' }) => `<li>${linkMon(d, k, icona(d, k, i) + `<span>${d.te(n)}</span>`)}${extra}</li>`).join('')}</ul>`;
}

/** Tabella di mosse di un Pokémon. */
function tabMosse(d, testa, righe) {
  return `<div class="g-scorri"><table class="g-tab g-tab-mosse">
    <tr><th>${d.e(testa)}</th><th>${d.e(d.l('mossa'))}</th><th>${d.e(d.l('tipo'))}</th><th>${d.e(d.l('categoria'))}</th>
      <th class="g-n">${d.e(d.l('potenza'))}</th><th class="g-n">${d.e(d.l('precisione'))}</th><th class="g-n">${d.e(d.l('pp'))}</th></tr>
    ${righe.map(([x, id, sMt, xh]) => {
      const m = d.G.dex.moves[id];
      if (!m) return '';
      return `<tr><td class="g-nowrap">${xh ?? (sMt ? linkMt(d, sMt, d.e(x)) : d.e(x))}</td><td>${linkMossa(d, String(id))}</td><td>${tipi(d, [m[1]])}</td><td>${categoria(d, m[2])}</td>
        <td class="g-n">${m[3] || '—'}</td><td class="g-n">${m[4] && m[4] <= 100 ? m[4] : '—'}</td><td class="g-n">${m[5]}</td></tr>`;
    }).join('')}
  </table></div>`;
}
const sigleMt = (d, t) => (d.it ? t.replace('TM', 'MT').replace('HM', 'MN') : t);

// ------------------------------------------------------------------ sezioni (le schede della wiki)

function sezione(d, id) {
  switch (id) {
    case 'pokedex': return pokedex(d);
    case 'selvatici': return selvatici(d);
    case 'allenatori': return allenatori(d);
    case 'strutture': return strutture(d);
    case 'strumenti': case 'mt': return strumenti(d, id);
    case 'tutor': return elencoTutor(d);
    case 'livelli': return livelli(d);
    case 'leggendari': case 'segreti': return leggendari(d, id);
    case 'dexnav': return dexnav(d);
    case 'warp': return warp(d);
    default: return null;
  }
}
const titoloSez = (d, id) => `<div class="g-titolo"><h1 class="g-h1">${d.e(d.l(id))}</h1></div>`;

// ---- Pokédex

/** Ordine di tutti i Pokémon secondo la scelta, e quali passano ricerca e filtro del tipo. */
function righeDex(d) {
  const D = d.G.dex;
  const q = stato.dexQ.trim().toLowerCase().replace(/^#/, '');
  const t = stato.dexTipo;
  const num = /^\d+$/.test(q) ? +q : null;
  const passa = (m) => (t == null || m.t.includes(t)) && votoOk(m) && !stato.dexNascoste.includes(gruppoForma(m)) && (!q || (num != null ? m.d === num : testoDex(d, m).includes(q)));
  let r = D.mons;
  const { k, dir } = stato.dexOrd;
  if (k !== 'd' || dir !== 1) {
    const val = (m) => (k === 'd' ? m.d : k === 'n' ? d.t(m.n).toLowerCase() : k === 'b' ? totale(m) : m.s[+k]);
    r = r.map((m, i) => ({ m, i, v: val(m) })).sort((a, b) => (a.v < b.v ? -1 : a.v > b.v ? 1 : a.i - b.i) * dir).map((x) => x.m);
  }
  return r.map((m) => ({ m, ok: passa(m) }));
}
function testoDex(d, m) {
  const D = d.G.dex;
  return [m.n, d.t(m.n), ...m.t.flatMap((t) => [D.types[t], d.t(D.types[t])]),
    ...[...m.a, m.h ?? 0].filter(Boolean).flatMap((a) => [D.abilities[a]?.[0] ?? '', d.t(D.abilities[a]?.[0])])].join(' ').toLowerCase();
}
/** Gruppo della forma per il filtro «Mostra»: normali, leggendari, Mega (anche Necrozma Ultra e Terapagos Astrale), Gigamax, altre
 *  (Archeorisveglio, i Re di spada e scudo e le forme che si prendono in lotta). */
const GRUPPI_FORMA = ['base', 'legg', 'mega', 'giga', 'altre'];
/** Numeri del Pokédex nazionale di leggendari, misteriosi e Ultracreature (le loro forme normali e regionali). */
const intervallo = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const LEGGENDARI = new Set([144, 145, 146, 150, 151, 243, 244, 245, 249, 250, 251, ...intervallo(377, 386), ...intervallo(480, 494),
  ...intervallo(638, 649), ...intervallo(716, 721), 772, 773, ...intervallo(785, 809), ...intervallo(888, 898), 905,
  ...intervallo(1001, 1004), 1007, 1008, ...intervallo(1014, 1017), 1024, 1025]);
function gruppoForma(m) {
  if (!m.tag) return LEGGENDARI.has(m.d) ? 'legg' : 'base';
  if (m.tag === 'Mega') return /^Gigantamax /.test(m.n) ? 'giga' : 'mega';
  return 'altre';
}
/** Filtro delle statistiche base: il voto (D-S) della statistica scelta è tra le lettere scelte. */
const valoreVoto = (m) => (stato.dexVotoK === 'b' ? totale(m) : m.s[stato.dexVotoK]);
function votoOk(m) {
  return !stato.dexVoti.length || stato.dexVoti.includes(voto(valoreVoto(m), stato.dexVotoK === 'b').l);
}
/** Il valore a destra di ogni riga: la statistica usata per ordinare; se no quella del filtro dei voti; se no il totale. */
function valoreDex(m) {
  const k = typeof stato.dexOrd.k === 'number' ? stato.dexOrd.k : stato.dexVoti.length ? stato.dexVotoK : 'b';
  const numero = typeof k === 'number';
  const v = numero ? m.s[k] : totale(m);
  return `${v}${etVoto(v, !numero)}`;
}
function pokedex(d) {
  const D = d.G.dex;
  const righe = righeDex(d);
  const k = stato.dexOrd.k;
  const opz = [['d', d.l('num')], ['n', d.l('nome')], ['b', d.l('totale')], ...d.statNomi.map((s, i) => [String(i), s])]
    .map(([v, s]) => `<option value="${v}"${String(k) === v ? ' selected' : ''}>${d.e(s)}</option>`).join('');
  const chipTipi = chip('data-g-dextipo=""', d.e(d.l('tutti')), stato.dexTipo == null) + D.types.map((t, i) =>
    chip(`data-g-dextipo="${i}"`, d.te(t), stato.dexTipo === i, `--c:${colore(d, i)};--ink:${testoSu(colore(d, i))}`)).join('');
  const opzVoto = [['b', d.l('totale')], ...d.statNomi.map((s, i) => [String(i), s])]
    .map(([v, s]) => `<option value="${v}"${String(stato.dexVotoK) === v ? ' selected' : ''}>${d.e(s)}</option>`).join('');
  const chipVoti = chip('data-g-dexvoto=""', d.e(d.l('tutti')), !stato.dexVoti.length) + ['S', 'A', 'B', 'C', 'D'].map((l) =>
    chip(`data-g-dexvoto="${l}"`, l, stato.dexVoti.includes(l), `--c:${COLORI_VOTO[l]};--ink:${testoSu(COLORI_VOTO[l])}`)).join('');
  const nomiForma = { base: 'formeBase', legg: 'formeLegg', mega: 'formeMega', giga: 'formeGiga', altre: 'formeAltre' };
  const spieg = { legg: 'formeLeggSp', altre: 'formeAltreSp' };
  const chipForme = GRUPPI_FORMA.map((g) => chip(`data-g-dexforma="${g}"${spieg[g] ? ` title="${d.e(d.l(spieg[g]))}"` : ''}`,
    d.e(d.l(nomiForma[g])), !stato.dexNascoste.includes(g))).join('');
  const elenco = righe.map(({ m, ok }) => `<div class="g-dex-voce${ok ? '' : ' g-noq'}" data-k="${d.e(m.k)}">${d.link('pokemon', m.k,
    `<span class="g-dex-num smorto">#${String(m.d).padStart(3, '0')}</span><span class="g-icona">${icona(d, m.k, m.i)}</span>` +
    `<span class="g-dex-nome">${d.te(m.n)}${m.tag ? ` <span class="g-et g-tag">${d.e(gruppoForma(m) === 'giga' ? 'Gigamax' : m.tag)}</span>` : ''}</span>` +
    // i tipi come riquadri (non cliccabili: la riga intera porta già alla pagina del Pokémon)
    `<span class="g-dex-tipi">${m.t.map((t) => `<span class="tipo" style="--c:${colore(d, t)}">${d.te(D.types[t])}</span>`).join('')}</span>` +
    `<span class="g-val">${valoreDex(m)}</span>`)}</div>`).join('');
  const conta = righe.filter((r) => r.ok).length;
  return {
    titolo: d.l('pokedex'),
    html: `${titoloSez(d, 'pokedex')}<div data-g-dex>
      <div class="g-filtri">
        ${cerca(d, d.l('cercaDex'), stato.dexQ, 'data-g-dexq')}
        <div class="g-gruppo"><span class="smorto">${d.e(d.l('ordina'))}</span><select class="g-select" data-g-dexord>${opz}</select>
          <button type="button" class="g-chip" data-g-dexdir>${stato.dexOrd.dir > 0 ? '↑' : '↓'}</button>
          <span class="smorto g-piccolo"><span data-g-conta>${conta}</span> ${d.e(d.l('pokemonT'))}</span></div>
        <div class="g-gruppo g-dex-tipi">${chipTipi}</div>
        <div class="g-gruppo g-dex-forme"><span class="smorto">${d.e(d.l('mostra'))}</span>${chipForme}</div>
        <div class="g-gruppo g-dex-voti"><span class="smorto">${d.e(d.l('statBase'))}</span><select class="g-select" data-g-dexvotok>${opzVoto}</select>${chipVoti}</div>
      </div>
      <div class="g-box g-dex-elenco" data-g-dexelenco>${elenco}</div>
      <p class="g-vuoto${conta ? ' g-nascosto' : ''}" data-g-dexvuoto>${d.e(d.l('nessunRisultato'))}</p>
    </div>${fonte(d)}`,
  };
}

// ---- Pokémon selvatici

function selvatici(d) {
  const luoghi = (d.G.selvatici ?? []).map((l) => {
    return `<section class="g-box${inFase(l.f) ? '' : ' g-nof'}" data-g-f="${d.e((l.f ?? []).join(' '))}" data-g-luogo="${testoRicerca(d, [l.n])}">
      <h3 class="g-testa">${linkLuogo(d, l.n)}</h3><div class="g-corpo">${incontri(d, l)}</div></section>`;
  }).join('');
  return {
    titolo: d.l('selvatici'),
    html: `${titoloSez(d, 'selvatici')}${filtri(d)}<div data-g-selv>
      <div class="g-filtri">${cerca(d, d.ctx.t('Cerca un Pokémon, un tipo o un luogo', 'Search a Pokémon, a type or a place'), stato.selvQ, 'data-g-selvq')}
        <div class="g-gruppo g-dex-tipi">${chip('data-g-selvtipo=""', d.e(d.l('tutti')), stato.selvTipo == null)}${d.G.dex.types.map((t, i) =>
          chip(`data-g-selvtipo="${i}"`, d.te(t), stato.selvTipo === i, `--c:${colore(d, i)};--ink:${testoSu(colore(d, i))}`)).join('')}</div></div>
      <div class="g-colonne g-col-selv">${luoghi}</div>${vuotoFiltro(d)}</div>${fonte(d)}`,
  };
}
const vuotoFiltro = (d) => `<p class="g-vuoto g-nascosto" data-g-vuoto>${d.e(d.l('nessunRisultato'))}</p>`;

// ---- allenatori

function allenatori(d) {
  const gruppi = [];
  for (const r of d.I.elencoAllenatori) {
    const ultimo = gruppi[gruppi.length - 1];
    if (ultimo && ultimo.luogo === r.luogo) ultimo.r.push(r);
    else gruppi.push({ luogo: r.luogo, r: [r] });
  }
  const html = gruppi.map((g) => {
    // ogni allenatore con la scheda completa (squadra con abilità, strumento e mosse), come nella guida
    const schede = g.r.map((r) => {
      const q = testoRicerca(d, [r.a.n, r.a.c, r.luogo, ...r.a.p.map((p) => p.n)]);
      return schedaAllenatore(d, r.a, { rif: r, attr: `data-g-f="${d.e((r.fase ?? []).join(' '))}" data-g-q="${q}"`, classe: inFase(r.fase) ? '' : ' g-nof' });
    }).join('');
    return `<section class="g-luogo-all" data-g-gruppo><h3 class="g-titolo-luogo">${linkLuogo(d, g.luogo)}</h3>${schede}</section>`;
  }).join('');
  return {
    titolo: d.l('allenatori'),
    html: `${titoloSez(d, 'allenatori')}${filtri(d, true)}<div class="g-filtri">${cerca(d, d.l('cercaAllenatore'))}</div>
      <div class="g-elenco-all">${html}</div>${vuotoFiltro(d)}${fonte(d)}`,
  };
}

// ---- strutture

function strutture(d) {
  const carte = (d.G.strutture ?? []).map((s) => {
    const viste = new Set();
    for (const b of s.b) if (b.a?.i && viste.size < 8) viste.add(b.a.i);
    const n = s.b.filter((b) => b.a).length;
    const tiers = s.tiers?.length
      ? `<span class="g-str-tl smorto">${d.te(s.tl)}</span><span class="g-str-chips">${s.tiers.map((t) => `<span class="g-str-chip">${d.te(t)}</span>`).join('')}</span>` : '';
    return `<div class="g-box g-carta-str">${d.link('struttura', slug(s.n),
      `<span class="g-str-tit">${d.te(s.n)}<span class="g-str-n">${n} ${d.e(d.l('allenatori').toLowerCase())}</span></span>` +
      `<span class="g-str-icone">${[...viste].map((i) => d.img(i)).join('')}</span>` +
      `<span class="g-str-info">${tiers}</span>`)}</div>`;
  }).join('');
  return { titolo: d.l('strutture'), html: `${titoloSez(d, 'strutture')}<div class="g-strutture">${carte}</div>${fonte(d)}` };
}

// ---- strumenti chiave e MT

/**
 * Tutte le MT e MN: le mosse dalla guida (MT insegnabili ai Pokémon), con tipo, categoria, potenza, precisione, PP,
 * descrizione ed effetti (dalla ROM) e dove trovarle: dalla guida per le MT nuove, da Nero 2 / Bianco 2 se la mossa
 * è la stessa del gioco originale.
 */
/** MT/MN -> id della mossa (dalle mosse insegnabili dei Pokémon della guida). */
function mtPerSigla(d) {
  const perSigla = new Map();
  for (const m of d.G.dex.mons) for (const [s, id] of m.tm ?? []) if (!perSigla.has(s)) perSigla.set(s, id);
  for (const [s, x] of Object.entries(d.G.guida2?.mt ?? {})) if (!perSigla.has(s)) perSigla.set(s, x.m);
  return perSigla;
}

/** Dove si trova una MT/MN: dalla guida di BB2 per le MT nuove, da Nero 2 / Bianco 2 se la mossa è la stessa. */
function doveMt(d, s, m) {
  const g2 = d.G.guida2?.mt?.[s];
  if (g2?.en) {
    const tag = g2.tag === 'postlg' && !/post/i.test(g2.en) ? ` ${etichetta(d.e(d.l('postLega')))}` : '';
    return { html: testo(d, g2.en) + tag, q: [g2.en, g2.it] };
  }
  // nella guida di BB2: sezione MT e strumenti chiave (MN07), anche dentro i gruppi venduti insieme (Centro
  // Commerciale di Fiordoropoli: MT98, MT100...)
  let nuova = null;
  const tua = (n) => { const x = /^(TM|HM)(\d+)/.exec(n ?? ''); return x && x[1] + x[2] === s; };
  for (const sez of [...(d.G.varie?.mt ?? []), ...(d.G.varie?.strumenti ?? [])]) {
    for (const g of sez.g ?? []) {
      for (const r of g.r ?? []) {
        if (!nuova && (tua(r.n) || r.set?.some((x) => tua(x.n)))) nuova = { w: r.w, quando: g.l };
      }
    }
  }
  const orig = d.ctx.mtOriginali ?? {};
  const pari = (x, y) => String(x).toLowerCase().replace(/[^a-z]/g, '') === String(y).toLowerCase().replace(/[^a-z]/g, '');
  const o = orig[s] && pari(orig[s].mossa, m[0]) ? orig[s] : null;   // stessa mossa del gioco originale: stessa posizione
  const html = nuova
    ? `${testo(d, nuova.w)}${nuova.quando ? ` <span class="smorto">(${d.te(nuova.quando)})</span>` : ''}`
    : o ? `${d.e(d.it ? o.it : o.en)} <span class="smorto">(${d.e(d.it ? 'come in Nero 2 / Bianco 2' : 'as in Black 2 / White 2')})</span>`
      : `<span class="smorto">${d.e(d.l('posizioneIgnota'))}</span>`;
  return { html, q: [nuova?.w, o?.en, o?.it].filter(Boolean) };
}

/** La sigla di una MT/MN nella lingua scelta (MT01, MN03...). */
const siglaMt = (d, s) => (d.it ? (s.startsWith('TM') ? 'MT' : 'MN') + s.slice(2) : s);
const linkMt = (d, s, html) => d.link('mt', s, html ?? d.e(siglaMt(d, s)));

// ------------------------------------------------------------------ tutor (cocci)

/** Gruppo di tutor (Cocci Rossi, Blu, Gialli, Verdi, Tutor speciali) e la voce di una mossa. */
const gruppoTutor = (d, g) => d.G.guida2?.gruppi?.find((x) => x.id === g) ?? null;
const voceTutor = (d, g, id) => d.G.guida2?.tutor?.find((t) => t[0] === g && t[2] === +id) ?? null;
/** Il costo di una mossa dal tutor: pallino del colore dei cocci + quanti (o il nome del tutor speciale) e dove. */
function costoTutor(d, g, id) {
  const gr = gruppoTutor(d, g), v = voceTutor(d, g, id);
  if (!gr) return '';
  const quanto = v ? (typeof v[1] === 'number' ? `${v[1]} ${d.it ? 'cocci' : 'shards'}` : d.t(v[1])) : d.t(gr.en);
  const dove = v?.[3] && v[3] !== v[1] ? v[3] : gr.luogo;
  return `<span class="g-cocci" style="--c:${gr.colore}" title="${d.e(d.t(gr.en))} · ${d.e(d.t(dove))}">${d.link('sez', 'tutor', d.e(quanto))}</span>${
    dove && dove !== 'Various' ? ` <span class="smorto">${testo(d, dove)}</span>` : ''}`;
}

function elencoTutor(d) {
  const g2 = d.G.guida2;
  if (!g2?.gruppi) return { titolo: d.l('tutor'), html: `${titoloSez(d, 'tutor')}${vuoto(d.e(d.l('nessuno')))}` };
  const quanti = new Map();
  for (const x of d.G.dex.mons) if (!x.same) for (const [, id] of x.tut ?? []) quanti.set(id, (quanti.get(id) ?? 0) + 1);
  const box = g2.gruppi.map((gr) => {
    const voci = g2.tutor.filter((t) => t[0] === gr.id);
    if (!voci.length) return '';
    const righe = voci.map((t) => {
      const m = d.G.dex.moves[t[2]];
      if (!m) return '';
      const costo = typeof t[1] === 'number' ? `<b>${t[1]}</b>` : d.te(t[1]);
      const dove = gr.id === 5 && t[3] !== t[1] ? ` <span class="smorto">${testo(d, t[3])}</span>` : '';
      return `<tr data-g-q="${testoRicerca(d, [m[0], d.t(m[0]), d.t(gr.en), t[3], d.t(t[3])])}"><td class="g-nowrap">${costo}${dove}</td><td>${linkMossa(d, String(t[2]))}</td><td>${tipi(d, [m[1]])}</td><td>${categoria(d, m[2])}</td>
        <td class="g-n">${m[3] > 1 ? m[3] : '—'}</td><td class="g-n">${m[4] && m[4] <= 100 ? m[4] : '—'}</td><td class="g-n">${m[5]}</td>
        <td class="g-n smorto">${quanti.get(t[2]) ?? 0}</td></tr>`;
    }).join('');
    const titolo = `<span class="g-cocci" style="--c:${gr.colore}">${d.te(gr.en)}</span>${gr.luogo && gr.luogo !== 'Various' ? ` <span class="smorto">· ${testo(d, gr.luogo)}</span>` : ''}`;
    return scatola(titolo, `<div class="g-scorri"><table class="g-tab g-tab-mosse">
      <tr><th>${d.e(d.l(gr.id === 5 ? 'tutorT' : 'costo'))}</th><th>${d.e(d.l('mossa'))}</th><th>${d.e(d.l('tipo'))}</th><th>${d.e(d.l('categoria'))}</th>
        <th class="g-n">${d.e(d.l('potenza'))}</th><th class="g-n">${d.e(d.l('precisione'))}</th><th class="g-n">${d.e(d.l('pp'))}</th><th class="g-n">${d.e(d.l('pokemonT'))}</th></tr>
      ${righe}</table></div>`, 'g-box-tab');
  }).join('');
  return {
    titolo: d.l('tutor'),
    html: `${titoloSez(d, 'tutor')}<div class="g-filtri">${cerca(d, d.l('cerca'))}</div>${box}${vuotoFiltro(d)}
      <p class="g-fonte">${d.e(d.l('fonteTutor'))} <a href="https://low-priority.github.io/boundless-black-2-Data/tutors${d.it ? '_it' : ''}.html" target="_blank" rel="noopener">low-priority</a></p>`,
  };
}

function elencoMt(d) {
  const perSigla = mtPerSigla(d);
  const num = (s) => parseInt(s.slice(2), 10);
  const ordine = [...perSigla.keys()].sort((a, b) => (a.startsWith('HM') - b.startsWith('HM')) || num(a) - num(b));
  const righe = ordine.map((s) => {
    const id = perSigla.get(s);
    const m = d.G.dex.moves[id];
    if (!m) return '';
    const sigla = siglaMt(d, s);
    const dv = doveMt(d, s, m);
    const dove = dv.html;
    const eff = d.ctx.effettiHtml?.(id) ?? '';
    const descr = d.ctx.descrMossa?.(id) ?? '';
    const q = testoRicerca(d, [sigla, s, m[0], ...dv.q]);
    return `<article class="g-mt" data-g-q="${q}">
      <div class="g-mt-alto">
        <span class="g-mt-sigla">${linkMt(d, s)}</span>
        <span class="g-mt-nome">${linkMossa(d, String(id))}</span>
        <span class="g-mt-badge">${tipi(d, [m[1]])}${categoria(d, m[2])}</span>
        <span class="g-mt-num"><small>${d.e(d.l('potenza'))}</small><b>${m[3] > 1 ? m[3] : '—'}</b></span>
        <span class="g-mt-num"><small>${d.e(d.l('precisione'))}</small><b>${m[4] && m[4] <= 100 ? m[4] : '—'}</b></span>
        <span class="g-mt-num"><small>${d.e(d.l('pp'))}</small><b>${m[5]}</b></span>
      </div>
      ${descr || eff ? `<p class="g-mt-descr">${d.e(descr)}${descr && eff ? ' ' : ''}${eff ? `<span class="g-eff-frase">${eff}.</span>` : ''}</p>` : ''}
      <div class="g-mt-dove"><span class="smorto">${d.e(d.l('doveMt'))}:</span> ${dove}</div>
    </article>`;
  }).join('');
  return {
    titolo: d.l('mt'),
    html: `${titoloSez(d, 'mt')}<div class="g-filtri">${cerca(d, d.l('cerca'))}</div>
      <div class="g-box g-elenco-mt">${righe}</div>${vuotoFiltro(d)}<p class="smorto g-piccolo">${d.e(d.l('fonteMt'))}</p>${fonte(d)}`,
  };
}

function strumenti(d, quali) {
  if (quali === 'mt') return elencoMt(d);
  // ordine scelto dall'utente: trucchi e strumenti evolutivi / statistiche / lotta prima degli strumenti forma
  const ORDINE = ['Tools', 'Cheats', 'Evolution Items', 'Stat Items', 'Battle Items', 'Form Items', 'Mega Stones', 'Cosplay Pikachu Costumes'];
  const pos = (h) => { const i = ORDINE.indexOf(h); return i < 0 ? ORDINE.length : i; };
  const sezioni = [...(d.G.varie?.[quali] ?? [])].sort((a, b) => (quali === 'strumenti' ? pos(a.h) - pos(b.h) : 0));
  const ancora = (h) => 'sez-' + slug(h);
  const indice = `<div class="g-box g-indice"><div class="g-corpo">${sezioni.map((s) => `<button type="button" class="g-chip" data-g-vai="${ancora(s.h)}">${d.te(s.h)}</button>`).join('')}</div></div>`;
  // strumenti evolutivi: quasi tutti al mercato di Libecciopoli; foto del commesso e del suo menu (img/ del tracker)
  const FOTO_SEZIONE = {
    'Evolution Items': {
      img: ['img/mercato-libecciopoli.webp', 'img/mercato-libecciopoli-pietre.webp', 'img/mercato-libecciopoli-strumenti.webp'],
      testo: d.x('Il mercato di Libecciopoli: il commesso indipendente (a sinistra, dietro il bancone) vende pietre evolutive, strumenti evolutivi e mele.',
        "Driftveil City's market: the independent clerk (on the left, behind the counter) sells evolution stones, evolution items and apples."),
    },
  };
  const fotoSezione = (h) => {
    const f = FOTO_SEZIONE[h];
    return f ? `<figure class="g-foto-luogo"><div class="g-foto-fila">${f.img.map((src) => `<img class="g-shot" src="${d.e(src)}" alt="" loading="lazy">`).join('')}</div><figcaption>${d.e(f.testo)}</figcaption></figure>` : '';
  };
  const corpo = sezioni.map((s) => `<section class="g-box" data-g-gruppo data-g-ancora="${ancora(s.h)}"><h3 class="g-testa">${d.te(s.h)}</h3><div class="g-corpo">${fotoSezione(s.h)}${
    s.g.map((g) => `<div data-g-gruppo>${g.l ? `<div class="g-gruppo-str">${d.te(g.l)}${g.d ? ` <span class="smorto">${d.te(g.d)}</span>` : ''}</div>` : ''}${
      g.r.map((r) => rigaStrumento(d, r, `data-g-q="${testoRicerca(d, [r.n, r.w, ...(r.set ?? []).map((x) => x.n)])}"`)).join('')}</div>`).join('')
  }</div></section>`).join('');
  return {
    titolo: d.l(quali),
    html: `${titoloSez(d, quali)}<div class="g-filtri">${cerca(d, d.l('cerca'))}</div>${sezioni.length > 1 ? indice : ''}${corpo}${vuotoFiltro(d)}${fonte(d)}`,
  };
}

// ---- livelli massimi

function livelli(d) {
  // una riga alta per fase: medaglie (con i pallini), livello massimo in grande, fino a quando vale
  const righe = (d.G.varie?.livelli ?? []).map((l) => {
    const med = /^(\d+)/.exec(l.s)?.[1];
    const pallini = med != null ? `<span class="g-pips">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<i class="g-pip${i < +med ? ' g-on' : ''}"></i>`).join('')}</span>` : '';
    return `<div class="g-lc">
      <div class="g-lc-fase"><b>${d.te(l.s)}</b>${pallini}</div>
      <div class="g-lc-cap">${l.cap === 'No cap' ? `<span class="g-lc-pill g-lc-no">${d.e(d.l('nessunCap'))}</span>` : `<span class="g-lc-pill">${d.e(d.l('lv'))} ${d.e(l.cap)}</span>`}</div>
      <div class="g-lc-fino">${testo(d, l.fino)}</div>
    </div>`;
  }).join('');
  return { titolo: d.l('livelli'), html: `${titoloSez(d, 'livelli')}<div class="g-box g-livelli">${righe}</div>${fonte(d)}` };
}

// ---- leggendari e segreti

function leggendari(d, quali) {
  const dati = d.G.varie?.[quali] ?? { nota: '', l: [] };
  const carte = dati.l.map((e) => leggenda(d, e, `data-g-q="${testoRicerca(d, [e.n, ...(e.fatti ?? []).map((f) => f[1])])}"`)).join('');
  return {
    titolo: d.l(quali),
    html: `${titoloSez(d, quali)}${dati.nota ? `<p class="smorto g-nota">${testo(d, dati.nota)}</p>` : ''}
      <div class="g-filtri">${cerca(d, d.l('cercaLuogo'))}</div><div class="g-leggendari">${carte}</div>${vuotoFiltro(d)}${fonte(d)}`,
  };
}

// ---- Warp Ride

function warp(d) {
  const html = (d.G.varie?.warp ?? []).map((g) => {
    let testa = '';
    for (const b of g.b) {
      if (b.p) testa += `<p class="smorto">${testo(d, b.p)}</p>`;
      if (b.h) testa += `<h4 class="g-h4">${d.te(b.h)}${b.sm ? ` <span class="smorto">· ${d.te(b.sm)}</span>` : ''}</h4>`;
      if (b.tab) testa += tabella(d, b.tab);
    }
    const liste = g.b.filter((b) => b.l).map((b) => listaMon(d, b.l)).join('');
    return scatola(d.te(g.h), `<div class="g-warp">${g.sh ? `<img class="g-shot g-warp-shot" src="${d.e(d.ctx.img(g.sh))}" alt="" loading="lazy">` : ''}<div>${testa}</div></div>${liste}`);
  }).join('');
  return { titolo: d.l('warp'), html: `${titoloSez(d, 'warp')}${html}${fonte(d)}` };
}

// ---- DexNav (guida con calcolatore; regole ORAS, come nella wiki)

/** Probabilità per fascia di livello di ricerca (ORAS): abilità nascosta, mossa uovo, potenziale 3/2/1 stelle. */
const FASCE = [
  { da: 0, a: 4, ha: 0, uovo: 20, p3: 0, p2: 0, p1: 0 },
  { da: 5, a: 9, ha: 0, uovo: 50, p3: 0, p2: 0, p1: 10 },
  { da: 10, a: 24, ha: 5, uovo: 55, p3: 0, p2: 10, p1: 15 },
  { da: 25, a: 49, ha: 15, uovo: 60, p3: 5, p2: 15, p1: 20 },
  { da: 50, a: 99, ha: 20, uovo: 65, p3: 5, p2: 20, p1: 15 },
  { da: 100, a: 999, ha: 25, uovo: 80, p3: 10, p2: 25, p1: 10 },
];
const BOOST_CASUALE = 0.04;   // il "boost" capita anche a caso nel 4% dei Pokémon nascosti
const SHINY_BB2 = 1 / 512;    // probabilità shiny normale in Boundless Black 2 (dal sito della hack)

const fascia = (lr) => FASCE.find((f) => lr >= f.da && lr <= f.a) ?? FASCE[FASCE.length - 1];
/** Stelle di potenziale senza boost: si prova 3, poi 2, poi 1. */
function stelleBase(lr) {
  const f = fascia(lr);
  const p3 = f.p3 / 100, p2 = (1 - p3) * f.p2 / 100, p1 = (1 - p3) * (1 - f.p2 / 100) * f.p1 / 100;
  return [1 - p3 - p2 - p1, p1, p2, p3];
}
/** Con il boost il potenziale prende una stella in più (massimo 3). */
const conBoost = (s) => [0, s[0], s[1], s[2] + s[3]];
function target(lr) {
  const base = Math.min(lr, 100) * 6 + Math.max(0, Math.min(lr, 200) - 100) * 2 + Math.max(0, lr - 200);
  return Math.ceil(base / 100) / 10000;
}
function pct(v) {
  if (v === 0) return '0%';
  if (v < 0.01) return (v * 100).toFixed(2) + '% (1/' + Math.round(1 / v) + ')';
  return (v * 100).toFixed(v < 0.1 ? 1 : 0) + '%';
}
/** Il risultato del calcolatore (HTML), con livello di ricerca e incontro della catena scelti. */
function esitoDexNav(it) {
  const lr = stato.lr, n = stato.n;
  const f = fascia(lr);
  const boost = n % 5 === 0;
  const pBoost = boost ? 1 : BOOST_CASUALE;
  const base = stelleBase(lr), forte = conBoost(base);
  const stelle = base.map((x, i) => x * (1 - pBoost) + forte[i] * pBoost);
  const uovo = pBoost + (1 - pBoost) * f.uovo / 100;
  // shiny forzato: 1 prova, +4 col boost, +5 al 50° incontro, +10 al 100°
  const t = target(lr);
  const prove = (k) => 1 - Math.pow(1 - t, k);
  const extra = (n === 50 ? 5 : 0) + (n === 100 ? 10 : 0);
  const forzato = prove(1 + 4 + extra) * pBoost + prove(1 + extra) * (1 - pBoost);
  const shiny = 1 - (1 - forzato) * (1 - SHINY_BB2);
  const bonusLv = Math.floor((n % 100) / 5);
  const barre = [
    ['★★★', stelle[3], '#f0c040'],
    ['★★ ' + (it ? 'o più' : 'or more'), stelle[2] + stelle[3], '#e0b040'],
    ['★ ' + (it ? 'o più' : 'or more'), 1 - stelle[0], '#c9a040'],
    [it ? 'Abilità nascosta' : 'Hidden ability', f.ha / 100, '#5aa9ff'],
    [it ? 'Mossa uovo' : 'Egg move', uovo, '#7bd88f'],
    ['Shiny', shiny, '#ff8ad8'],
  ];
  const frase = boost
    ? `<span class="g-et g-tag">BOOST</span> ${it ? 'Questo incontro ha il boost (multiplo di 5).' : 'This encounter is boosted (a multiple of 5).'}`
    : (it ? 'Nessun boost sicuro su questo incontro (4% di boost casuale).' : 'No guaranteed boost on this encounter (4% random boost).');
  return `<p class="g-esito">${frase} ${it ? 'Livelli in più' : 'Extra levels'}: <b>+${bonusLv + (boost ? 10 : 0)}</b>
      <span class="smorto">(${it ? 'catena' : 'chain'} +${bonusLv}${boost ? ', boost +10' : ''})</span>.</p>
    <div class="g-barre-calcolo">${barre.map(([et, v, c]) => `<span>${et}</span><span class="g-n">${pct(v)}</span><i><em style="width:${(v * 100).toFixed(2)}%;--c:${c}"></em></i>`).join('')}</div>`;
}
function righeFasce(it) {
  const attuale = fascia(stato.lr);
  return FASCE.map((f, i) => `<tr data-g-fascia="${i}"${f === attuale ? ' class="g-attuale"' : ''}><td>${f.a > 900 ? f.da + '+' : f.da + '–' + f.a}</td>
    <td class="g-n">${f.ha}%</td><td class="g-n">${f.uovo}%</td><td class="g-n">${f.p3}%</td><td class="g-n">${f.p2}%</td><td class="g-n">${f.p1}%</td></tr>`).join('');
}
function dexnav(d) {
  const it = d.it;
  const ok = '<span class="g-ok">✔ BB2</span>';
  const route19 = d.link('luogo', 'route-19', d.e(d.t('Route 19')));
  const strum = linkSez(d, 'strumenti');
  const html = `${titoloSez(d, 'dexnav')}<div data-g-dexnav>
    ${scatola(it ? 'Da sapere prima' : 'Read this first', it
      ? `<p>L'autore di Boundless Black 2 non ha pubblicato le regole numeriche del suo DexNav. Le tabelle e il calcolatore qui sotto usano
        le regole del <b>DexNav originale di Rubino Omega e Zaffiro Alpha</b> (da cui deriva), prese da Bulbapedia: sono il miglior
        riferimento disponibile, ma nella hack alcuni numeri potrebbero essere diversi. Quello che è confermato per Boundless Black 2 è segnato con ${ok}.</p>`
      : `<p>The author of Boundless Black 2 has not published the numbers behind its DexNav. The tables and the calculator below use the
        rules of the <b>original DexNav from Omega Ruby and Alpha Sapphire</b> (which it is based on), taken from Bulbapedia: the best
        reference available, but some numbers may differ in the hack. What is confirmed for Boundless Black 2 is marked ${ok}.</p>`, 'g-avviso')}
    ${scatola((it ? 'Come ottenerlo' : 'How to get it') + ' ' + ok, it
      ? `<p>Te lo dà <b>Belle</b> dopo la sua lezione sulla cattura al ${route19}, all'inizio del gioco (nessuna medaglia richiesta).
        Lo trovi anche in ${strum}.</p>
        <p>La schermata elenca i Pokémon del luogo divisi tra <b>terra</b> e <b>acqua</b>, con il <b>livello di ricerca</b> e il
        <b>bonus di livello</b>; l'abilità nascosta resta «Capture first!» finché non ne hai catturato uno.
        <span class="smorto">(descrizione dei siti dei fan)</span></p>`
      : `<p><b>Bianca</b> gives it to you after her catching lesson on ${route19}, at the very start (no badges needed).
        It is also listed under ${strum}.</p>
        <p>The screen lists the Pokémon of the place split into <b>land</b> and <b>water</b>, with the <b>search level</b> and the
        <b>level bonus</b>; the hidden ability shows "Capture first!" until you have caught one.
        <span class="smorto">(as described by fan sites)</span></p>`)}
    ${scatola(it ? 'Come si usa' : 'How to use it', `<ol class="g-passi">${(it ? [
      'Apri il DexNav in un luogo con Pokémon selvatici e scegli quello che vuoi.',
      'Avvia la <b>ricerca</b>: il Pokémon si nasconde a pochi passi (erba che si muove, polvere, acqua increspata).',
      '<b>Avvicinati camminando</b>: se corri o vai in bici vicino a lui scappa, e la catena si rompe.',
      'Entra nel punto: parte la lotta. <b>Catturalo o mettilo KO</b> per far salire catena e livello di ricerca.',
    ] : [
      'Open the DexNav in a place with wild Pokémon and pick the one you want.',
      'Start the <b>search</b>: the Pokémon hides a few steps away (rustling grass, dust, rippling water).',
      '<b>Walk up to it</b>: running or cycling close to it scares it off, and breaks the chain.',
      'Step on the spot: the battle starts. <b>Catch it or knock it out</b> to raise the chain and the search level.',
    ]).map((x) => `<li>${x}</li>`).join('')}</ol>`)}

    ${h2(it ? 'Livello di ricerca' : 'Search level')}
    ${scatola('', `${it
      ? `<p>Ogni specie ha il suo <b>livello di ricerca</b>: sale ogni volta che incontri quella specie. Più è alto, più il DexNav
        ti mostra del Pokémon nascosto prima della lotta, e più è probabile che sia speciale.</p>`
      : `<p>Every species has its own <b>search level</b>: it goes up each time you meet that species. The higher it is, the more the
        DexNav tells you about the hidden Pokémon before the battle, and the more likely it is to be special.</p>`}
      <table class="g-tab">
        <tr><th class="g-n">${it ? 'Liv. ricerca' : 'Search lv'}</th><th>${it ? 'Cosa vedi in più' : 'What you also see'}</th></tr>
        <tr><td class="g-n">0</td><td>${it ? 'Il livello del Pokémon' : 'Its level'}</td></tr>
        <tr><td class="g-n">2</td><td>${it ? 'La prima mossa (! = mossa uovo)' : 'Its first move (! = egg move)'}</td></tr>
        <tr><td class="g-n">3</td><td>${it ? 'L\'abilità (! = nascosta) o lo strumento' : 'Its ability (! = hidden) or held item'}</td></tr>
        <tr><td class="g-n">5</td><td>${it ? 'Il potenziale: una stella per ogni IV perfetto (fino a 3)' : 'Its potential: a star for each perfect IV (up to 3)'}</td></tr>
      </table>`)}
    ${scatola(it ? 'Probabilità per livello di ricerca' : 'Chances by search level', `<div class="g-scorri"><table class="g-tab">
        <tr><th>${it ? 'Liv.' : 'Lv'}</th><th class="g-n">${it ? 'Ab. nascosta' : 'Hidden ab.'}</th><th class="g-n">${it ? 'Mossa uovo' : 'Egg move'}</th>
          <th class="g-n">★★★</th><th class="g-n">★★</th><th class="g-n">★</th></tr>
        ${righeFasce(it)}
      </table></div>
      <p class="smorto g-piccolo">${it ? 'Le stelle si provano in ordine: prima 3, poi 2, poi 1.' : 'Stars are rolled in order: 3 first, then 2, then 1.'}</p>`)}

    ${h2(it ? 'La catena' : 'The chain')}
    ${scatola('', `<ul class="g-passi">${(it ? [
      'La catena sale di 1 ogni volta che <b>catturi o metti KO</b> un Pokémon trovato dal DexNav.',
      'Si <b>rompe</b> se il Pokémon scappa (hai corso), se fuggi o perdi la lotta, se lo lasci sparire o cambi zona, o se lotti contro un altro Pokémon nel frattempo.',
      'Ogni <b>5 incontri</b> (5°, 10°, 15°…) scatta il <b>boost</b>: +10 livelli, <b>mossa uovo sicura</b>, <b>+1 stella</b> di potenziale (massimo 3) e più possibilità di shiny. Il boost capita anche a caso nel 4% dei casi.',
      '<b>Bonus di livello</b>: +1 livello ogni 5 incontri della catena, fino a +19; al 100° incontro torna a 0.',
      'Al <b>50°</b> e al <b>100°</b> incontro la probabilità di shiny forzato è più alta.',
      'Usa il <b>Repellente</b>: gli incontri normali nell\'erba non interrompono la caccia.',
    ] : [
      'The chain goes up by 1 each time you <b>catch or knock out</b> a Pokémon found with the DexNav.',
      'It <b>breaks</b> if the Pokémon flees (you ran), if you run from or lose the battle, if you let it vanish or change area, or if you battle another Pokémon meanwhile.',
      'Every <b>5 encounters</b> (5th, 10th, 15th…) you get the <b>boost</b>: +10 levels, a <b>guaranteed egg move</b>, <b>+1 potential star</b> (max 3) and better shiny odds. The boost also happens at random 4% of the time.',
      '<b>Level bonus</b>: +1 level every 5 encounters in the chain, up to +19; at the 100th encounter it goes back to 0.',
      'The <b>50th</b> and <b>100th</b> encounters have higher odds of a forced shiny.',
      'Use a <b>Repel</b>: normal encounters in the grass won\'t get in the way.',
    ]).map((x) => `<li>${x}</li>`).join('')}</ul>`)}

    ${h2(it ? 'Calcolatore' : 'Calculator')}
    ${scatola('', `<div class="g-campi">
        <label>${it ? 'Livello di ricerca della specie' : 'Search level of the species'}
          <input class="g-num" type="number" min="0" max="999" value="${stato.lr}" data-g-dn="lr"></label>
        <label>${it ? 'Incontro n° della catena' : 'Encounter no. in the chain'}
          <input class="g-num" type="number" min="1" max="999" value="${stato.n}" data-g-dn="n"></label>
        <div class="g-rapidi">${[5, 10, 25, 50, 100].map((x) => `<button type="button" class="g-chip" data-g-dn-n="${x}">${x}°</button>`).join('')}</div>
      </div>
      <div data-g-dn-esito>${esitoDexNav(it)}</div>
      <p class="smorto g-piccolo">${it ? 'Shiny: probabilità normale di Boundless Black 2 1/512, più lo shiny "forzato" del DexNav (regola ORAS).' : 'Shiny: Boundless Black 2 base rate 1/512, plus the DexNav "forced" shiny (ORAS rule).'}</p>`)}

    ${h2(it ? 'Ricette: come ottenere…' : 'Recipes: how to get…')}
    ${scatola('★★★ ' + (it ? 'Potenziale a 3 stelle' : '3-star potential'), it
      ? `<p>Porta la specie ad almeno <b>livello di ricerca 25</b> e fai una catena: sugli incontri <b>5°, 10°, 15°…</b> il boost
        aggiunge una stella. Con il boost: ~19% di 3 stelle dal liv. 25, ~24% dal 50, <b>~33% dal 100</b>; senza boost solo 5–10%.</p>
        <p class="smorto g-piccolo">Le stelle contano solo gli IV forzati a 31: gli altri possono essere 31 per caso.</p>`
      : `<p>Get the species to at least <b>search level 25</b> and build a chain: on encounters <b>5, 10, 15…</b> the boost adds a star.
        With the boost: ~19% for 3 stars from lv 25, ~24% from 50, <b>~33% from 100</b>; without it only 5–10%.</p>
        <p class="smorto g-piccolo">Stars only count the IVs forced to 31: others may be 31 by chance.</p>`)}
    ${scatola(it ? 'Abilità nascosta' : 'Hidden ability', it
      ? `<p>Possibile dal <b>livello di ricerca 10</b> (5%), poi 15% dal 25, 20% dal 50, <b>25% dal 100</b>. La catena non la aumenta.</p>
        <p>${ok} Scorciatoia: il ${linkStrumento(d, 'Ability Patch', '<b>Cerotto abilità</b>')} dà l'abilità nascosta a qualunque Pokémon
        (ragazza dei ricordi, area del World Tournament, 100.000 $, dalla 5ª medaglia).</p>`
      : `<p>Possible from <b>search level 10</b> (5%), then 15% from 25, 20% from 50, <b>25% from 100</b>. The chain doesn't raise it.</p>
        <p>${ok} Shortcut: an ${linkStrumento(d, 'Ability Patch', '<b>Ability Patch</b>')} gives any Pokémon its hidden ability
        (reminder girl, World Tournament grounds, $100,000, from 5 badges).</p>`)}
    ${scatola(it ? 'Mossa uovo' : 'Egg move', it
      ? `<p><b>Sicura su ogni incontro con il boost</b> (5°, 10°, 15°… della catena). Altrimenti 20% al liv. 0, 50% dal 5, fino all'80% dal 100.
        La mossa viene dalle mosse uovo del primo stadio dell'evoluzione e prende il posto della prima mossa.</p>`
      : `<p><b>Guaranteed on every boosted encounter</b> (5th, 10th, 15th… of the chain). Otherwise 20% at lv 0, 50% from 5, up to 80% from 100.
        It comes from the egg moves of the first stage and replaces the first move.</p>`)}
    ${scatola((it ? 'Natura e IV' : 'Nature and IVs') + ' ' + ok, (it
      ? `<p>Il DexNav non sceglie la natura. In Boundless Black 2 non serve: con le <b>Mente</b> (20.000 $) cambi l'effetto della natura,
        con ${linkStrumento(d, 'Bottle Cap', '<b>Tappo d\'argento</b>')} (50.000 $) e ${linkStrumento(d, 'Gold Bottle Cap', '<b>Tappo d\'oro</b>')} (300.000 $) porti gli IV a 31,
        e la ${linkStrumento(d, 'Ability Capsule', '<b>Capsula abilità</b>')} (30.000 $) scambia le abilità normali. Tutto dalla ragazza dei ricordi,
        dalla 5ª medaglia; c'è anche il menu dei trucchi del Wii a casa.</p>`
      : `<p>The DexNav doesn't pick the nature. In Boundless Black 2 you don't need it to: <b>Mints</b> ($20,000) change the nature's effect,
        a ${linkStrumento(d, 'Bottle Cap', '<b>Bottle Cap</b>')} ($50,000) or ${linkStrumento(d, 'Gold Bottle Cap', '<b>Gold Bottle Cap</b>')} ($300,000) sets IVs to 31,
        and an ${linkStrumento(d, 'Ability Capsule', '<b>Ability Capsule</b>')} ($30,000) swaps the normal abilities. All from the reminder girl,
        from 5 badges; there's also the Wii cheat menu at home.</p>`) + `<p>→ ${strum}</p>`)}
    <p class="g-fonte">${it ? 'Fonti' : 'Sources'}:
      <a href="https://bulbapedia.bulbagarden.net/wiki/DexNav" target="_blank" rel="noopener">Bulbapedia – DexNav</a> (${it ? 'regole ORAS' : 'ORAS rules'}) ·
      <a href="https://magickappy.github.io/boundless-black-2/" target="_blank" rel="noopener">Boundless Black 2</a> (${it ? 'shiny 1/512, Mente, Tappi, Cerotto' : 'shiny 1/512, Mints, Caps, Patch'}) ·
      <a href="https://magickappy.github.io/boundless-black-2/docs/" target="_blank" rel="noopener">${it ? 'guida della hack' : 'hack docs'}</a></p>
  </div>`;
  return { titolo: d.l('dexnav'), html };
}

// ------------------------------------------------------------------ voci: Pokémon, mossa, abilità, luogo, allenatore, struttura

function trovaMon(d, id) {
  if (d.I.monPerK.has(id)) return d.I.monPerK.get(id);
  const k = d.I.monPerNome.get(id.toLowerCase());
  return k ? d.I.monPerK.get(k) : undefined;
}

/** Le evoluzioni collegate (Megaevoluzioni comprese), come nella guida. */
function famiglia(d, k) {
  const E = d.G.dex.edges ?? [];
  const visti = new Set([k]);
  const coda = [k];
  while (coda.length) {
    const x = coda.pop();
    for (const [a, b] of E) {
      const y = a === x ? b : b === x ? a : null;
      if (y && !visti.has(y)) { visti.add(y); coda.push(y); }
    }
  }
  return E.filter(([a]) => visti.has(a));
}

function paginaPokemon(d, id) {
  const p = trovaMon(d, id);
  if (!p) return null;
  const mons = d.G.dex.mons;
  const tot = totale(p);
  const maxStat = Math.max(180, ...p.s);
  const pos = d.I.posMon.get(p.k);
  const prec = mons[pos - 1], succ = mons[pos + 1];
  const nav = `<div class="g-nav">${linkSez(d, 'pokedex')}<span class="g-frecce">${prec ? d.link('pokemon', prec.k, '‹ ' + d.te(prec.n)) : ''}${succ ? d.link('pokemon', succ.k, d.te(succ.n) + ' ›') : ''}</span></div>`;

  // testa: immagine, nome, tipi, numero, totale e forme
  const forme = mons.filter((x) => x.d === p.d);
  const testa = `<section class="g-box g-testa-mon"><div class="g-corpo g-testa-mon-in">
    <span class="g-grande">${d.ctx.spriteGrande?.(p.k) ?? d.img(p.i, 'g-big')}</span>
    <div class="g-testa-mon-dati">
      ${titoloPagina(d, p.n, p.tag ? ` <span class="g-et g-tag">${d.e(gruppoForma(p) === 'giga' ? 'Gigamax' : p.tag)}</span>` : '')}
      <div>${tipi(d, p.t)}</div>
      <div class="g-piccolo"><span class="smorto">${d.e(d.l('num'))} ${p.d} · ${d.e(d.l('totale'))} ${tot}</span> ${etVoto(tot, true)}</div>
      ${forme.length > 1 ? `<div class="g-varianti">${forme.map((f) => `<span class="g-forma${f.k === p.k ? ' g-corrente' : ''}">${d.link('pokemon', f.k, d.te(f.n))}</span>`).join('')}</div>` : ''}
    </div></div></section>`;

  // statistiche con voto e barra
  const barre = p.s.map((v, i) => {
    const vt = voto(v);
    return `<span class="smorto">${d.e(d.statNomi[i])}</span><span class="g-n">${v}</span>${etVoto(v)}<i class="g-barra"><em style="width:${(v / maxStat * 100).toFixed(1)}%;--c:${vt.c}"></em></i>`;
  }).join('') + `<span class="g-tot">${d.e(d.l('totale'))}</span><span class="g-n g-tot">${tot}</span><span class="g-tot">${etVoto(tot, true)}</span><span class="g-tot"></span>`;
  const stat = scatola(d.e(d.l('statBase')), `<div class="g-stat">${barre}</div>`);

  // abilità
  const ab = (a, nascosta) => {
    const x = d.G.dex.abilities[a];
    return `<p class="g-ab">${linkAbilita(d, a)}${nascosta ? ' ' + etichetta(d.e(d.l('abilitaNascosta')), 'g-tag') : ''}<br><span class="smorto g-piccolo">${d.te(x?.[1])}</span></p>`;
  };
  const abilita = scatola(d.e(d.l('abilitaT')), p.a.map((a) => ab(a, false)).join('') + (p.h ? ab(p.h, true) : ''));

  // evoluzioni
  const fam = famiglia(d, p.k);
  const voceEvo = (k) => {
    const m = mon(d, k);
    return `<span class="g-evo-mon${k === p.k ? ' g-corrente' : ''}">${linkMon(d, k, icona(d, k, m?.i) + d.te(m?.n))}</span>`;
  };
  const evo = scatola(d.e(d.l('evoluzione')), fam.length
    ? `<ul class="g-evo">${fam.map(([a, b, come]) => `<li>${voceEvo(a)} <span class="smorto">→</span> ${voceEvo(b)} <span class="smorto g-piccolo">${d.te(come)}</span></li>`).join('')}</ul>`
    : vuoto(d.e(d.l('nonSiEvolve'))));

  // dove trovarlo
  const dove = d.I.dovePerK.get(p.k) ?? [];
  const leg = d.I.leggende.filter((e) => e.k === p.k);
  let doveH = '';
  if (dove.length) {
    // elenco (righe alte) e mappa di Unima con i luoghi evidenziati; passando su una riga si accende il suo punto
    const sulMappa = new Set(dove.map((r) => luogoMappa(r.luogo)).filter(Boolean));
    // una riga per luogo (con stagione), e dentro i modi di trovarlo: metodo, probabilità, livelli
    const gruppi = new Map();
    for (const r of dove) {
      const g = `${r.luogo}|${r.stag ?? ''}`;
      if (!gruppi.has(g)) gruppi.set(g, { luogo: r.luogo, stag: r.stag, voci: [] });
      const voci = gruppi.get(g).voci;
      if (!voci.some((v) => v.metodo === r.metodo && v.o === r.o && v.lv === r.lv)) voci.push(r);     // righe uguali una volta sola
    }
    const classe = (o) => { const pct = parseInt(o, 10); return pct >= 20 ? 'g-r-common' : pct >= 10 ? 'g-r-uncommon' : pct >= 5 ? 'g-r-rare' : 'g-r-very-rare'; };
    const righe = [...gruppi.values()].map((g) => {
      const pin = luogoMappa(g.luogo);
      const migliore = g.voci.reduce((a, r) => Math.max(a, parseInt(r.o, 10) || 0), 0);
      return `<div class="g-dove-riga ${classe(String(migliore))}"${pin ? ` data-g-pin="${d.e(pin)}"` : ''}>
        <span class="g-dove-luogo">${linkLuogo(d, g.luogo)}${g.stag ? ' ' + etichetta(d.te(g.stag)) : ''}${pin && regioneDi(pin) === 'unima' ? '' : ' <span class="g-et">Johto</span>'}</span>
        <span class="g-dove-modi">${g.voci.map((r) => `<span class="g-dove-modo"><span class="g-dove-met">${d.te(r.metodo)}</span>
          <b class="g-dove-pct ${classe(r.o)}">${d.e(r.o)}</b><span class="g-dove-lv">${d.e(d.l('lv'))} ${d.e(r.lv)}</span></span>`).join('')}</span>
      </div>`;
    }).join('');
    doveH += `<section class="g-box g-dove"><div class="g-dove-in${sulMappa.size ? '' : ' g-senza-mappa'}">
      ${sulMappa.size ? `<div class="g-dove-mappa">${Object.keys(MAPPE).filter((k) => [...sulMappa].some((n) => regioneDi(n) === k))
        .map((k) => mappaRegione(d, k, sulMappa)).join('')}</div>` : ''}
      <div class="g-dove-elenco">${righe}</div>
    </div></section>`;
  }
  doveH += leg.map((e) => leggenda(d, e)).join('');
  if (!doveH) doveH = vuoto(d.e(d.l('nonSelvatico')));

  // mosse (le forme con "same" usano quelle della forma base)
  const mm = p.same ? mon(d, p.same) : p;
  let mosse = '';
  if (p.same) mosse += `<p class="smorto">${d.e(d.l('mosseUguali'))} ${nomeMon(d, p.same)}.</p>`;
  if (mm?.lv?.length) mosse += scatola(d.e(d.l('mosseLivello')), tabMosse(d, d.l('lv'), mm.lv.map(([l, id]) => [l || d.l('evo'), id])), 'g-box-tab');
  if (mm?.tm?.length) mosse += scatola(d.e(d.l('mosseMt')), tabMosse(d, d.l('mt'), mm.tm.map(([t, id]) => [sigleMt(d, t), id, t])), 'g-box-tab');
  if (mm?.tut?.length) mosse += scatola(d.e(d.l('mosseTutor')), tabMosse(d, d.l('tutorT'), mm.tut.map(([g, id]) => ['', id, null, costoTutor(d, g, id)])), 'g-box-tab');
  if (mm?.egg?.length) mosse += scatola(d.e(d.l('mosseUovo')), tabMosse(d, '', mm.egg.map((id) => ['', id])), 'g-box-tab');
  if (!mosse) mosse = vuoto(d.e(d.l('nessuno')));

  // allenatori che lo usano
  const usato = d.I.allenatoriPerK.get(p.k) ?? [];
  const usatoH = usato.length
    ? `<section class="g-box"><div class="g-corpo">${usato.map((r) => rigaAllenatore(d, r)).join('')}</div></section>`
    : vuoto(d.e(d.l('nessunAllenatore')));

  return {
    titolo: d.t(p.n),
    html: `${nav}${testa}<div class="g-colonne">${stat}${abilita}${d.ctx.difesa ? scatola(d.e(d.l('debRes')), `<div class="g-difesa">${d.ctx.difesa(p.t)}</div>`) : ''}${evo}</div>
      ${h2(d.e(d.l('dove')))}${doveH}
      ${h2(d.e(d.l('mosse')))}${mosse}
      ${h2(`${d.e(d.l('usatoDa'))} (${usato.length})`)}${usatoH}`,
  };
}

function datiMossa(d, m) {
  // i dati della mossa in grande: tipo, categoria, potenza, precisione, PP
  const cella = (et, v, cl = '') => `<div class="g-md${cl}"><span class="g-md-et">${d.e(d.l(et))}</span><span class="g-md-v">${v}</span></div>`;
  return `<div class="g-mossa-dati">
    ${cella('tipo', tipi(d, [m[1]]), ' g-md-tipo')}
    ${cella('categoria', categoria(d, m[2]), ' g-md-cat')}
    ${cella('potenza', m[3] > 1 ? m[3] : '—')}
    ${cella('precisione', m[4] && m[4] <= 100 ? m[4] : '—')}
    ${cella('pp', m[5])}
  </div>`;
}

function paginaMossa(d, id) {
  const ids = idMossa(d, id);
  if (!ids) return null;
  const m = d.G.dex.moves[ids];
  const n = +ids;
  const lv = [], tm = [], uovo = [], tut = [];
  let sigla = null, gTut = null;
  for (const x of d.G.dex.mons) {
    if (x.same) continue;
    const l = x.lv?.filter(([, i]) => i === n);
    if (l?.length) lv.push({ ...x, extra: ` <span class="smorto g-piccolo">· ${l.map(([q]) => (q ? d.l('lv') + ' ' + q : d.l('evo'))).join(', ')}</span>` });
    const t = x.tm?.find(([, i]) => i === n);
    if (t) { tm.push(x); sigla ??= t[0]; }
    if (x.egg?.includes(n)) uovo.push(x);
    const u = x.tut?.find(([, i]) => i === n);
    if (u) { tut.push(x); gTut ??= u[0]; }
  }
  const extraTut = gTut != null ? ` <span class="g-piccolo">· ${costoTutor(d, gTut, n)}</span>` : '';
  const extraMt = sigla ? ` <span class="smorto g-piccolo">· ${linkMt(d, sigla, d.e(sigleMt(d, sigla)))}</span>` : '';
  const gruppi = [['imparanoLivello', lv], ['imparanoMt', tm.map((x) => ({ ...x, extra: extraMt }))], ['imparanoTutor', tut.map((x) => ({ ...x, extra: extraTut }))], ['imparanoUovo', uovo]];
  return {
    titolo: d.t(m[0]),
    html: `${briciole(linkSez(d, 'pokedex'), d.e(d.l('mossa')))}${titoloPagina(d, m[0])}
      ${scatola('', datiMossa(d, m))}
      ${(() => {
        // effetti (dai dati della ROM) e descrizione (dai testi della ROM)
        const eff = d.ctx.effettiHtml?.(n) ?? '';
        const descr = d.ctx.descrMossa?.(n) ?? '';
        if (!eff && !descr) return '';
        // la descrizione del gioco e, nella stessa frase, gli effetti colorati (verde aumenta, rosso diminuisce)
        return scatola('', `<p class="g-descr">${d.e(descr)}${descr && eff ? ' ' : ''}${eff ? `<span class="g-eff-frase">${eff}.</span>` : ''}</p>`);
      })()}
      ${gruppi.map(([t, l]) => `${h2(`${d.e(d.l(t))} (${l.length})`)}${l.length ? scatola('', listaMon(d, l)) : vuoto(d.e(d.l('nessuno')))}`).join('')}`,
  };
}

/** Pagina di una MT/MN: la mossa (potenza, precisione, descrizione), dove si trova, chi la impara. */
function paginaMt(d, s) {
  s = String(s).toUpperCase().replace(/^MT/, 'TM').replace(/^MN/, 'HM');
  const id = mtPerSigla(d).get(s);
  const m = id != null ? d.G.dex.moves[id] : null;
  if (!m) return null;
  const chi = d.G.dex.mons.filter((x) => !x.same && x.tm?.some(([t]) => t === s));
  const eff = d.ctx.effettiHtml?.(id) ?? '';
  const descr = d.ctx.descrMossa?.(id) ?? '';
  const sigla = siglaMt(d, s);
  return {
    titolo: `${sigla} ${d.t(m[0])}`,
    html: `${briciole(linkSez(d, 'mt'), linkMossa(d, String(id)))}
      <div class="g-titolo"><h1 class="g-h1">${d.e(sigla)} ${linkMossa(d, String(id))}</h1></div>
      ${scatola('', datiMossa(d, m))}
      ${descr || eff ? scatola('', `<p class="g-descr">${d.e(descr)}${descr && eff ? ' ' : ''}${eff ? `<span class="g-eff-frase">${eff}.</span>` : ''}</p>`) : ''}
      ${h2(d.e(d.it ? 'Dove si trova' : 'Where to find it'))}${scatola('', `<p class="g-mt-dove">${doveMt(d, s, m).html}</p>`)}
      ${h2(`${d.e(d.l('imparanoMt'))} (${chi.length})`)}${chi.length ? scatola('', listaMon(d, chi)) : vuoto(d.e(d.l('nessuno')))}`,
  };
}

function paginaAbilita(d, id) {
  const ids = idAbilita(d, id);
  if (!ids) return null;
  const a = d.G.dex.abilities[ids];
  const n = +ids;
  const mons = d.G.dex.mons.filter((m) => m.a.includes(n) || m.h === n)
    .map((m) => ({ ...m, extra: m.h === n && !m.a.includes(n) ? ' ' + etichetta(d.e(d.l('abilitaNascosta')), 'g-tag') : '' }));
  return {
    titolo: d.t(a[0]),
    html: `${briciole(linkSez(d, 'pokedex'), d.e(d.l('abilitaT')))}${titoloPagina(d, a[0])}
      ${scatola('', `<p>${d.te(a[1])}</p>`)}
      ${h2(`${d.e(d.l('conAbilita'))} (${mons.length})`)}${mons.length ? scatola('', listaMon(d, mons)) : vuoto(d.e(d.l('nessuno')))}`,
  };
}

function nomeFase(d, f) {
  return d.l(f === 'pre' ? 'prePartita' : f === 'post' ? 'postPartita' : 'johto');
}

/** Le parti di un luogo nella guida: il luogo stesso e quelli che si chiamano «Luogo: ...». */
function partiLuogo(d, s) {
  return [...d.I.luoghi.keys()].filter((k) => k === s || k.startsWith(s + '-'));
}

/** Strumenti di un luogo in poco spazio: icona, nome e dove si trova in piccolo. */
function strumentiCompatti(d, righe) {
  const voci = righe.map((r) => {
    const dove = r.w ? `<span class="g-str-dove">${testo(d, r.w)}</span>` : '';
    // le foto di dove si trova (dalla guida), piccole; clic: grande in un'altra scheda
    const foto = (r.sh ?? []).map((s) => `<a href="${d.e(d.ctx.img(s))}" target="_blank" rel="noopener"><img class="g-shot" src="${d.e(d.ctx.img(s))}" alt="" loading="lazy"></a>`).join('');
    const fotoHtml = foto ? `<span class="g-str-foto">${foto}</span>` : '';
    if (r.set) {
      return `<div class="g-str-mini">${r.set.map((x) => linkStrumento(d, x.n, d.img(x.i, 'g-ic') + d.te(x.n))).join(' ')}${dove}${fotoHtml}</div>`;
    }
    return r.n ? `<div class="g-str-mini">${linkStrumento(d, r.n, d.img(r.i, 'g-ic'))}<span class="g-str-nome">${nomeStrumento(d, r.n)}</span>${dove}${fotoHtml}</div>` : '';
  });
  return `<div class="g-str-compatti">${voci.join('')}</div>`;
}

function paginaLuogo(d, s) {
  const parti = new Set(partiLuogo(d, s));
  if (!parti.size) return null;
  // il nome: quello del luogo, o quello delle sue parti senza «: 1F»
  const nome = d.I.luoghi.get(s) ?? d.I.luoghi.get([...parti][0]).replace(/\s*:.*$/, '');
  const sel = (d.G.selvatici ?? []).filter((l) => parti.has(slug(l.n)));
  const piuParti = new Set(sel.map((l) => l.n)).size > 1;
  const all = d.I.elencoAllenatori.filter((r) => parti.has(slug(r.luogo)));
  const str = d.I.strutture.get(s);
  const reNome = new RegExp('(^|[^\\w])' + escRe(nome) + '(?![\\w])');
  const leg = d.I.leggende.filter((e) => e.fatti?.some(([k, x]) => k === 'Where' && (parti.has(slug(x)) || reNome.test(x))));
  // strumenti: anche dove la guida scrive il nome della città senza «City» / «Town» («Castelia's Game Corner»)
  const corto = nome.replace(/\s+(City|Town)$/, '');
  const reCorto = corto !== nome ? new RegExp('(^|[^\\w])' + escRe(corto) + '(?![\\w])') : reNome;
  const strum = d.I.righeStrumenti.filter((r) => reNome.test(r.w) || reCorto.test(r.w));
  let h = `${briciole(linkSez(d, 'selvatici') + ' · ' + linkSez(d, 'allenatori'))}${titoloPagina(d, nome)}`;
  if (str) h += `<p>${d.link('struttura', s, '→ ' + d.e(d.l('strutture')) + ': ' + d.te(str.n))}</p>`;
  if (strum.length) h += h2(d.e(d.l('strumentiQui'))) + strumentiCompatti(d, strum);
  if (sel.length) {
    h += h2(d.e(d.l('incontri'))) + `<div class="g-colonne g-col-luogo">${sel.map((l) => scatola(
      (piuParti ? etichetta(d.te(l.n.includes(':') ? l.n.replace(/^[^:]*:\s*/, '') : l.n), 'g-parte') : '')
      + (l.f ?? []).map((f) => etichetta(d.e(nomeFase(d, f)))).join(''), incontri(d, l))).join('')}</div>`;
  }
  if (all.length) {
    h += h2(`${d.e(d.l('allenatoriQui'))} (${all.length})`) + filtri(d, true) + all.map((r) => schedaAllenatore(d, r.a, { rif: r })).join('');
  }
  if (leg.length) h += h2(d.e(d.l('leggendariQui'))) + `<div class="g-colonne g-col-luogo">${leg.map((e) => leggenda(d, e)).join('')}</div>`;
  if (!sel.length && !leg.length && !strum.length && !all.length && !str) h += vuoto(d.e(d.l('nessuno')));
  return { titolo: d.t(nome), html: h };
}

function paginaAllenatore(d, id) {
  const m = /^(\d+)(-.*)?$/.exec(id);
  if (!m) return null;
  const n = +m[1];
  const L = d.I.elencoAllenatori;
  const r = L[n];
  if (!r) return null;
  const prec = L[n - 1], succ = L[n + 1];
  const nomeR = (x) => `${d.te(x.a.c)} ${d.te(x.a.n)}`;
  const nav = [prec ? linkAllenatore(d, prec, '‹ ' + nomeR(prec)) : '', succ ? linkAllenatore(d, succ, nomeR(succ) + ' ›') : ''].filter(Boolean).join(' <span class="smorto">·</span> ');
  return {
    titolo: `${d.t(r.a.c)} ${d.t(r.a.n)}`,
    html: `${briciole(linkSez(d, 'allenatori'), linkLuogo(d, r.luogo))}
      <div class="g-titolo"><h1 class="g-h1">${nomeR(r)}</h1></div>
      ${filtri(d, true)}${schedaAllenatore(d, r.a)}
      ${nav ? `<p class="g-nav-all g-piccolo">${nav}</p>` : ''}`,
  };
}

function paginaStruttura(d, s) {
  const v = d.I.strutture.get(s);
  if (!v) return null;
  let h = `${briciole(linkSez(d, 'strutture'))}${titoloPagina(d, v.n)}`;
  if (d.I.luoghi.has(s)) h += `<p>${d.link('luogo', s, '→ ' + d.e(d.l('luogo')) + ': ' + d.te(v.n))}</p>`;
  if (v.settimana) {
    h += `<div class="g-settimana">${v.settimana.map(([g, x]) => `<div class="g-box"><span class="giallo">${d.e(d.it ? GIORNI_IT[g] ?? d.t(g) : g)}</span><span>${d.te(x)}</span></div>`).join('')}</div>`;
  }
  if (v.tiers?.length) {
    h += `<div class="g-filtri"><div class="g-gruppo"><span class="smorto">${d.te(v.tl)}</span>${v.tiers.map((t, i) => chip(`data-g-tier="${i}"`, d.te(t), i === 0)).join('')}</div></div>`;
  }
  for (const b of v.b) {
    let x = '';
    if (b.h) x += `<h3 class="g-h3">${d.te(b.h)}${b.sm ? ` <span class="smorto g-piccolo">· ${d.te(b.sm)}</span>` : ''}</h3>`;
    if (b.p) x += `<p class="smorto">${testo(d, b.p)}</p>`;
    if (b.tab) x += `<section class="g-box">${tabella(d, b.tab)}</section>`;
    if (b.l) x += scatola('', listaMon(d, b.l));
    if (b.a) x += schedaAllenatore(d, b.a, { forza: !!b.a.tiers, tier: 0 });
    h += b.t == null ? x : `<div data-g-t="${b.t}"${b.t !== 0 ? ' class="g-not"' : ''}>${x}</div>`;
  }
  return { titolo: d.t(v.n), html: `<div data-g-tierpag data-g-tiervalore="0">${h}</div>` };
}

// ------------------------------------------------------------------ interfaccia del modulo

/**
 * Una pagina della guida.
 * @param {'sez'|'pokemon'|'mossa'|'abilita'|'luogo'|'allenatore'|'struttura'} tipo
 * @param {string} id sezione (SEZIONI), chiave del Pokémon (k), id di mossa/abilità, slug di luogo/struttura, numero dell'allenatore
 * @returns {{ titolo: string, html: string } | null} null se tipo/id non esistono
 */
export function pagina(tipo, id, ctx) {
  if (!ctx?.G?.dex || id == null) return null;
  const d = crea(ctx);
  const s = String(id);
  let r = null;
  switch (tipo) {
    case 'sez': r = sezione(d, s); break;
    case 'pokemon': r = paginaPokemon(d, s); break;
    case 'mossa': r = paginaMossa(d, s); break;
    case 'mt': r = paginaMt(d, s); break;
    case 'abilita': r = paginaAbilita(d, s); break;
    case 'luogo': r = paginaLuogo(d, s); break;
    case 'allenatore': r = paginaAllenatore(d, s); break;
    case 'struttura': r = paginaStruttura(d, s); break;
    default: r = null;
  }
  if (!r) return null;
  return { titolo: r.titolo, html: `<div class="g-pag" data-g-pag="${d.e(tipo)}">${r.html}</div>` };
}

/** I luoghi disegnati sulle mappe: [nome inglese della guida, regione]. */
export const luoghiSulleMappe = () => [...Object.entries(MAPPE).flatMap(([reg, M]) => Object.keys(M.luoghi).map((k) => [k, reg])),
  ...Object.keys(DENTRO).map((k) => [k, regioneDi(k)])];

/** La mappa della regione con il luogo dove sei (o senza punto, se il luogo non è sulla mappa). */
export function mappaQui(ctx, luogo, regione = null) {
  if (!ctx?.G?.dex) return '';
  const d = crea(ctx);
  const reg = (luogo && regioneDi(luogo)) || regione || 'unima';
  luogo = luogo ? luogoMappa(luogo) : null;
  return `<div class="g-pag" data-g-pag="qui">${mappaRegione(d, reg, new Set(luogo ? [luogo] : []), luogo)}</div>`;
}

/** Scelte lette dal gioco (starter, stagione): valgono come scelte da te; si riapplicano alle pagine aperte. */
export function impostaDalGioco(scelte, radice = null) {
  let cambiato = false;
  for (const [k, v] of Object.entries(scelte)) {
    if (v == null || !(k in stato)) continue;
    stato.daGioco[k] = true;
    if (stato[k] !== v) { stato[k] = v; cambiato = true; }
  }
  if (cambiato && radice) radice.querySelectorAll('.g-pag').forEach((p) => { try { aggiorna(p); } catch { /* niente */ } });
  return cambiato;
}

/** Collega le parti interattive (ricerche, filtri, varianti, calcolatore) dopo che l'HTML è nel DOM. */
export function dopoDisegno(radice, ctx) {
  if (!radice) return;
  const pagine = radice.matches?.('.g-pag') ? [radice] : [...radice.querySelectorAll('.g-pag')];
  for (const pag of pagine) {
    if (pag.dataset.gPronta) continue;
    pag.dataset.gPronta = '1';
    collega(pag, ctx);
    aggiorna(pag);
    filtraSelv(pag);
  }
}

/**
 * Selvatici: con la ricerca restano solo le righe del Pokémon cercato (o dei Pokémon del tipo scritto) e i luoghi dove
 * c'è; se si scrive un luogo, tutto il luogo. Il filtro dei tipi tiene solo i Pokémon di quel tipo.
 */
function filtraSelv(pag) {
  const box = pag.querySelector('[data-g-selv]');
  if (!box) return;
  const q = stato.selvQ.trim().toLowerCase();
  const t = stato.selvTipo;
  const attivo = !!q || t != null;
  box.querySelectorAll('[data-g-selvtipo]').forEach((b) => {
    b.setAttribute('aria-pressed', String((b.dataset.gSelvtipo === '' ? null : +b.dataset.gSelvtipo) === t));
  });
  let visibili = 0;
  box.querySelectorAll('[data-g-luogo]').forEach((sez) => {
    const tuttoIlLuogo = !!q && sez.dataset.gLuogo.includes(q);
    let righe = 0;
    sez.querySelectorAll('li[data-g-r]').forEach((li) => {
      const ok = (t == null || li.dataset.gT.split(' ').includes(String(t))) && (!q || tuttoIlLuogo || li.dataset.gR.includes(q));
      li.classList.toggle('g-noq', !ok);
      if (ok) righe++;
    });
    sez.querySelectorAll('.g-metodo').forEach((m) => m.classList.toggle('g-noq', attivo && !m.querySelector('li[data-g-r]:not(.g-noq)')));
    sez.classList.toggle('g-noq', attivo && !righe);
    if (!sez.classList.contains('g-noq') && !sez.classList.contains('g-nof')) visibili++;
  });
  box.querySelector('[data-g-vuoto]')?.classList.toggle('g-nascosto', visibili > 0);
}

function collega(pag, ctx) {
  pag.addEventListener('mouseover', (ev) => {
    const r = ev.target.closest?.('[data-g-pin]');
    pag.querySelectorAll('.g-pin.g-pin-hover').forEach((p) => p.classList.remove('g-pin-hover'));
    if (r) pag.querySelectorAll(`.g-pin[data-pin="${CSS.escape(r.dataset.gPin)}"]`).forEach((p) => p.classList.add('g-pin-hover'));
  });
  pag.addEventListener('click', (ev) => {
    const nomi = ev.target.closest?.('[data-g-mappanomi]');
    if (nomi) {
      const m = nomi.closest('[data-g-mappa]');
      m.classList.toggle('g-tutti-nomi');
      nomi.setAttribute('aria-pressed', String(m.classList.contains('g-tutti-nomi')));
      return;
    }
    const el = ev.target.closest?.('[data-g-imposta],[data-g-scegli],[data-g-tier],[data-g-vai],[data-g-dextipo],[data-g-dexvoto],[data-g-dexforma],[data-g-dexdir],[data-g-dn-n],[data-g-selvtipo]');
    if (!el || !pag.contains(el)) return;
    const ds = el.dataset;
    if (ds.gImposta != null) {
      const k = ds.gImposta;
      stato[k] = NUMERICI.has(k) ? +ds.gVal : ds.gVal;
      // una scelta generale annulla quelle fatte a mano sui singoli allenatori (come il linkedSignal della wiki)
      pag.querySelectorAll('[data-g-scelta]').forEach((c) => delete c.dataset.gScelta);
      aggiorna(pag);
    } else if (ds.gScegli != null) {
      const c = el.closest('[data-g-all]');
      if (c) c.dataset.gScelta = ds.gScegli;
      aggiorna(pag);
    } else if (ds.gTier != null) {
      const t = el.closest('[data-g-tierpag]');
      if (t) t.dataset.gTiervalore = ds.gTier;
      aggiorna(pag);
    } else if (ds.gVai != null) {
      pag.querySelector(`[data-g-ancora="${ds.gVai}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (ds.gDextipo != null) {
      const t = ds.gDextipo === '' ? null : +ds.gDextipo;
      stato.dexTipo = stato.dexTipo === t ? null : t;
      aggiornaDex(pag, ctx);
    } else if (ds.gDexforma != null) {
      // ogni gruppo di forme si mostra o si nasconde da solo
      const g = ds.gDexforma;
      stato.dexNascoste = stato.dexNascoste.includes(g) ? stato.dexNascoste.filter((x) => x !== g) : [...stato.dexNascoste, g];
      aggiornaDex(pag, ctx);
    } else if (ds.gDexvoto != null) {
      // più lettere insieme (es. S e A); «Tutto» toglie il filtro
      const l = ds.gDexvoto;
      stato.dexVoti = !l ? [] : stato.dexVoti.includes(l) ? stato.dexVoti.filter((x) => x !== l) : [...stato.dexVoti, l];
      aggiornaDex(pag, ctx);
    } else if (ds.gSelvtipo != null) {
      const t = ds.gSelvtipo === '' ? null : +ds.gSelvtipo;
      stato.selvTipo = stato.selvTipo === t ? null : t;
      filtraSelv(pag);
    } else if (ds.gDexdir != null) {
      stato.dexOrd = { ...stato.dexOrd, dir: -stato.dexOrd.dir };
      aggiornaDex(pag, ctx);
    } else if (ds.gDnN != null) {
      stato.n = +ds.gDnN;
      const inp = pag.querySelector('[data-g-dn="n"]');
      if (inp) inp.value = String(stato.n);
      aggiornaDexNav(pag, ctx);
    }
  });
  pag.addEventListener('input', (ev) => {
    const el = ev.target;
    if (el.matches?.('[data-g-cerca]')) filtra(pag);
    else if (el.matches?.('[data-g-dexq]')) { stato.dexQ = el.value; aggiornaDex(pag, ctx); }
    else if (el.matches?.('[data-g-selvq]')) { stato.selvQ = el.value; filtraSelv(pag); }
    else if (el.matches?.('[data-g-dn]')) {
      const k = el.dataset.gDn;
      const v = Math.round(+el.value || 0);
      stato[k] = Math.max(k === 'n' ? 1 : 0, Math.min(999, v));
      aggiornaDexNav(pag, ctx);
    }
  });
  pag.addEventListener('change', (ev) => {
    const el = ev.target;
    if (el.matches?.('[data-g-dexord]')) {
      const k = /^\d$/.test(el.value) ? +el.value : el.value;
      stato.dexOrd = { k, dir: k === 'd' || k === 'n' ? 1 : -1 };
      aggiornaDex(pag, ctx);
    } else if (el.matches?.('[data-g-dexvotok]')) {
      stato.dexVotoK = /^\d$/.test(el.value) ? +el.value : 'b';
      aggiornaDex(pag, ctx);
    }
  });
  pag.addEventListener('keydown', (ev) => {
    // Invio nella ricerca del Pokédex apre il primo risultato
    if (ev.key === 'Enter' && ev.target.matches?.('[data-g-dexq]')) {
      const primo = pag.querySelector('.g-dex-voce:not(.g-noq)');
      if (primo?.firstElementChild) { ev.preventDefault(); primo.firstElementChild.click(); }
    }
  });
}

/** Riapplica le scelte (storia, starter, modalità, stagione, livello della struttura) e la ricerca. */
function aggiorna(pag) {
  pag.querySelectorAll('[data-g-imposta]').forEach((b) => b.setAttribute('aria-pressed', String(String(stato[b.dataset.gImposta]) === b.dataset.gVal)));
  pag.querySelectorAll('[data-g-f]').forEach((el) => el.classList.toggle('g-nof', !inFase(el.dataset.gF ? el.dataset.gF.split(' ') : null)));
  pag.querySelectorAll('[data-g-s]').forEach((el) => el.classList.toggle('g-nos', !el.dataset.gS.split(' ').includes(String(stato.stagione))));
  pag.querySelectorAll('[data-g-lv]').forEach((el) => {
    const [lv, dl] = el.dataset.gLv.split(':').map(Number);
    el.textContent = livelloDa(lv, dl);
  });
  // livello scelto in una struttura
  pag.querySelectorAll('[data-g-tierpag]').forEach((tp) => {
    const tier = +(tp.dataset.gTiervalore ?? 0);
    tp.querySelectorAll('[data-g-tier]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.gTier === tier)));
    tp.querySelectorAll('[data-g-t]').forEach((el) => el.classList.toggle('g-not', +el.dataset.gT !== tier));
  });
  // variante mostrata di ogni allenatore
  pag.querySelectorAll('[data-g-all]').forEach((c) => {
    let v;
    if (c.dataset.gScelta != null) v = +c.dataset.gScelta;
    else if (c.hasAttribute('data-g-forza')) v = +(c.closest('[data-g-tierpag]')?.dataset.gTiervalore ?? 0);
    else v = variantePredefinita(c.hasAttribute('data-g-st'), decVarianti(c.dataset.gVv));
    c.querySelectorAll('[data-g-v]').forEach((p) => p.classList.toggle('g-nov', +p.dataset.gV !== v));
    c.querySelectorAll('[data-g-scegli]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.gScegli === v)));
  });
  filtra(pag);
}

/** Ricerca negli elenchi: nasconde le voci che non c'entrano e i gruppi rimasti vuoti. */
function filtra(pag) {
  const voci = pag.querySelectorAll('[data-g-q]');
  if (!voci.length) return;
  const q = (pag.querySelector('[data-g-cerca]')?.value ?? '').trim().toLowerCase();
  voci.forEach((el) => el.classList.toggle('g-noq', !!q && !el.dataset.gQ.includes(q)));
  const visibile = '[data-g-q]:not(.g-nof):not(.g-noq)';
  pag.querySelectorAll('[data-g-gruppo]').forEach((g) => g.classList.toggle('g-nog', !g.querySelector(visibile)));
  const v = pag.querySelector('[data-g-vuoto]');
  if (v) v.classList.toggle('g-nascosto', !!pag.querySelector(visibile));
}

/** Pokédex: ricerca, filtro del tipo e ordinamento, spostando le righe già disegnate. */
function aggiornaDex(pag, ctx) {
  const box = pag.querySelector('[data-g-dex]');
  const elenco = pag.querySelector('[data-g-dexelenco]');
  if (!box || !elenco || !ctx?.G?.dex) return;
  const d = crea(ctx);
  const righe = righeDex(d);
  const perK = new Map([...elenco.children].map((el) => [el.dataset.k, el]));
  const frag = document.createDocumentFragment();
  let conta = 0;
  for (const { m, ok } of righe) {
    const el = perK.get(m.k);
    if (!el) continue;
    el.classList.toggle('g-noq', !ok);
    if (ok) conta++;
    const val = el.querySelector('.g-val');
    if (val) val.innerHTML = valoreDex(m);
    frag.appendChild(el);
  }
  elenco.appendChild(frag);
  const c = box.querySelector('[data-g-conta]');
  if (c) c.textContent = String(conta);
  box.querySelector('[data-g-dexvuoto]')?.classList.toggle('g-nascosto', conta > 0);
  const dir = box.querySelector('[data-g-dexdir]');
  if (dir) dir.textContent = stato.dexOrd.dir > 0 ? '↑' : '↓';
  const sel = box.querySelector('[data-g-dexord]');
  if (sel) sel.value = String(stato.dexOrd.k);
  box.querySelectorAll('[data-g-dextipo]').forEach((b) => {
    const t = b.dataset.gDextipo === '' ? null : +b.dataset.gDextipo;
    b.setAttribute('aria-pressed', String(stato.dexTipo === t));
  });
  box.querySelectorAll('[data-g-dexvoto]').forEach((b) => {
    const l = b.dataset.gDexvoto;
    b.setAttribute('aria-pressed', String(l ? stato.dexVoti.includes(l) : !stato.dexVoti.length));
  });
  box.querySelectorAll('[data-g-dexforma]').forEach((b) => b.setAttribute('aria-pressed', String(!stato.dexNascoste.includes(b.dataset.gDexforma))));
  const selv = box.querySelector('[data-g-dexvotok]');
  if (selv) selv.value = String(stato.dexVotoK);
}

/** DexNav: ricalcola il risultato e segna la fascia del livello di ricerca. */
function aggiornaDexNav(pag, ctx) {
  const it = ctx.lang() === 'it';
  const esito = pag.querySelector('[data-g-dn-esito]');
  if (esito) esito.innerHTML = esitoDexNav(it);
  const attuale = FASCE.indexOf(fascia(stato.lr));
  pag.querySelectorAll('[data-g-fascia]').forEach((tr) => tr.classList.toggle('g-attuale', +tr.dataset.gFascia === attuale));
}
