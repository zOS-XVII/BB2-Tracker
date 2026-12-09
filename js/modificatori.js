// Abilità e strumenti che cambiano statistiche e mosse (Acqua Magica, Tecnico, Ferromascella, Pelle Gelo, Bandascelta...).
// Solo logica: riceve i nomi inglesi (quelli della guida) e restituisce moltiplicatori con il motivo; i nomi nella lingua
// scelta li mette tracker.js. Valori della settima/ottava generazione dove la hack li ha aggiornati (-ate ×1,2), quelli
// di quinta per il resto (Gemme ×1,5).

// tipi (come TIPI_EN in tipi.js)
const T = { normal: 0, fighting: 1, flying: 2, poison: 3, ground: 4, rock: 5, bug: 6, ghost: 7, steel: 8, fire: 9, water: 10,
  grass: 11, electric: 12, psychic: 13, ice: 14, dragon: 15, dark: 16, fairy: 17 };
// statistiche: 0 PS, 1 Att, 2 Dif, 3 AttSp, 4 DifSp, 5 Vel
const ATT = 1, DIF = 2, ASP = 3, DSP = 4, VEL = 5;

/** Nome confrontabile: «ThunderPunch», «Thunder Punch» e «Thunder-Punch» sono lo stesso. */
export const norma = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const insieme = (...nomi) => new Set(nomi.map(norma));

// ---- famiglie di mosse
const MORSO = insieme('Bite', 'Crunch', 'Fire Fang', 'Ice Fang', 'Thunder Fang', 'Poison Fang', 'Hyper Fang', 'Psychic Fangs',
  'Jaw Lock', 'Fishious Rend');
const PUGNI = insieme('Bullet Punch', 'Comet Punch', 'Dizzy Punch', 'Double Iron Bash', 'Drain Punch', 'Dynamic Punch', 'Fire Punch',
  'Focus Punch', 'Hammer Arm', 'Headlong Rush', 'Ice Hammer', 'Ice Punch', 'Jet Punch', 'Mach Punch', 'Mega Punch', 'Meteor Mash',
  'Power-Up Punch', 'Rage Fist', 'Shadow Punch', 'Sky Uppercut', 'Surging Strikes', 'Thunder Punch', 'Wicked Blow', 'Plasma Fists');
const IMPULSI = insieme('Aura Sphere', 'Dark Pulse', 'Dragon Pulse', 'Origin Pulse', 'Terrain Pulse', 'Water Pulse');
const SUONO = insieme('Boomburst', 'Bug Buzz', 'Chatter', 'Clanging Scales', 'Clangorous Soul', 'Clangorous Soulblaze', 'Disarming Voice',
  'Echoed Voice', 'Eerie Spell', 'Hyper Voice', 'Overdrive', 'Psychic Noise', 'Relic Song', 'Round', 'Snarl', 'Snore', 'Sparkling Aria',
  'Torch Song', 'Uproar', 'Alluring Voice', 'Grass Whistle', 'Growl', 'Metal Sound', 'Noble Roar', 'Parting Shot', 'Perish Song',
  'Roar', 'Screech', 'Sing', 'Supersonic', 'Confide', 'Heal Bell', 'Howl');
const TAGLIO = insieme('Aerial Ace', 'Air Cutter', 'Air Slash', 'Aqua Cutter', 'Behemoth Blade', 'Bitter Blade', 'Ceaseless Edge',
  'Cross Poison', 'Cut', 'Fury Cutter', 'Kowtow Cleave', 'Leaf Blade', 'Night Slash', 'Population Bomb', 'Psycho Cut', 'Razor Leaf',
  'Razor Shell', 'Sacred Sword', 'Secret Sword', 'Slash', 'Solar Blade', 'Stone Axe', 'X-Scissor', 'Mighty Cleave', 'Psyblade',
  'Tachyon Cutter');
const CONTRACCOLPO = insieme('Brave Bird', 'Double-Edge', 'Flare Blitz', 'Head Charge', 'Head Smash', 'High Jump Kick', 'Jump Kick',
  'Submission', 'Take Down', 'Volt Tackle', 'Wood Hammer', 'Wild Charge', 'Wave Crash', 'Light of Ruin', 'Supercell Slam');
// mosse fisiche SENZA contatto (le altre fisiche lo hanno) e speciali CON contatto
const FISICHE_SENZA_CONTATTO = insieme('Earthquake', 'Rock Slide', 'Stone Edge', 'Bulldoze', 'Rock Tomb', 'Rock Blast', 'Bullet Seed',
  'Icicle Spear', 'Icicle Crash', 'Seed Bomb', 'Bone Club', 'Bonemerang', 'Bone Rush', 'Shadow Bone', 'Magnitude', 'Fissure',
  'Self-Destruct', 'Selfdestruct', 'Explosion', 'Egg Bomb', 'Barrage', 'Pin Missile', 'Twineedle', 'Poison Sting', 'Gunk Shot',
  'Rock Throw', 'Smack Down', 'Sky Attack', 'Razor Leaf', 'Rock Wrecker', 'Sacred Fire', 'Spike Cannon', 'Precipice Blades',
  'Thousand Arrows', 'Thousand Waves', 'Diamond Storm', 'Scale Shot', 'Stone Axe', 'Freeze Shock', 'Fling', 'Natural Gift', 'Present',
  'Beat Up', 'Fusion Bolt', 'Magnet Bomb', 'Metal Burst', 'Triple Arrows', 'Ice Shard', 'Spirit Shackle', 'Pay Day', 'Glacial Lance',
  'Grav Apple', 'Leafage', 'Pyro Ball', 'Attack Order', 'Psycho Cut', 'Aqua Cutter', 'Air Cutter', 'Feint', 'Drum Beating',
  'Bullet Seed', 'Mountain Gale', 'Bitter Malice', 'Ice Spinner', 'Bulldoze', 'Dragon Darts', 'Tera Blast', 'Snipe Shot');
const SPECIALI_CON_CONTATTO = insieme('Petal Dance', 'Trump Card', 'Wring Out', 'Grass Knot', 'Draining Kiss', 'Infestation');
const BALISTICHE = insieme('Acid Spray', 'Aura Sphere', 'Barrage', 'Beak Blast', 'Bullet Seed', 'Egg Bomb', 'Electro Ball', 'Energy Ball',
  'Focus Blast', 'Gyro Ball', 'Ice Ball', 'Magnet Bomb', 'Mist Ball', 'Mud Bomb', 'Octazooka', 'Pollen Puff', 'Pyro Ball', 'Rock Blast',
  'Rock Wrecker', 'Searing Shot', 'Seed Bomb', 'Shadow Ball', 'Sludge Bomb', 'Weather Ball', 'Zap Cannon', 'Syrup Bomb');

export const contatto = (nome, cat) => (cat === 1 ? !FISICHE_SENZA_CONTATTO.has(norma(nome)) : SPECIALI_CON_CONTATTO.has(norma(nome)));

// ---- strumenti
const POTENZIA_TIPO = {   // ×1,2 alle mosse del tipo
  charcoal: T.fire, mysticwater: T.water, miracleseed: T.grass, magnet: T.electric, nevermeltice: T.ice, blackbelt: T.fighting,
  poisonbarb: T.poison, softsand: T.ground, sharpbeak: T.flying, twistedspoon: T.psychic, silverpowder: T.bug, hardstone: T.rock,
  spelltag: T.ghost, dragonfang: T.dragon, blackglasses: T.dark, metalcoat: T.steel, silkscarf: T.normal, fairyfeather: T.fairy,
  flameplate: T.fire, splashplate: T.water, meadowplate: T.grass, zapplate: T.electric, icicleplate: T.ice, fistplate: T.fighting,
  toxicplate: T.poison, earthplate: T.ground, skyplate: T.flying, mindplate: T.psychic, insectplate: T.bug, stoneplate: T.rock,
  spookyplate: T.ghost, dracoplate: T.dragon, dreadplate: T.dark, ironplate: T.steel, pixieplate: T.fairy,
  seaincense: T.water, waveincense: T.water, roseincense: T.grass, oddincense: T.psychic, rockincense: T.rock,
};
const GEMME = Object.fromEntries(Object.entries(T).map(([n, t]) => [n + 'gem', t]));   // ×1,5 una volta
const BACCHE_RESISTENZA = {   // dimezzano un colpo superefficace del tipo (Chilan: qualsiasi colpo Normale)
  occaberry: T.fire, passhoberry: T.water, wacanberry: T.electric, rindoberry: T.grass, yacheberry: T.ice, chopleberry: T.fighting,
  kebiaberry: T.poison, shucaberry: T.ground, cobaberry: T.flying, payapaberry: T.psychic, tangaberry: T.bug, chartiberry: T.rock,
  kasibberry: T.ghost, habanberry: T.dragon, colburberry: T.dark, babiriberry: T.steel, chilanberry: T.normal, roseliberry: T.fairy,
};
const SFERE = {   // Adamasfera, Splendisfera, Grigiosfera: ×1,2 ai tipi del leggendario
  adamantorb: ['dialga', [T.dragon, T.steel]], lustrousorb: ['palkia', [T.water, T.dragon]], griseousorb: ['giratina', [T.ghost, T.dragon]],
};

// ---- abilità che cambiano il tipo delle mosse Normali (×1,2)
// dragonize: abilità nuova di BB2 («Boosts Normal moves and makes them Dragon type»), come le altre «-pelle»
const PELLI = { aerilate: T.flying, pixilate: T.fairy, refrigerate: T.ice, galvanize: T.electric, dragonize: T.dragon };
// abilità che potenziano un tipo quando i PS sono a un terzo o meno
const AFFANNO = { blaze: T.fire, torrent: T.water, overgrow: T.grass, swarm: T.bug };

const ROMPI = insieme('Mold Breaker', 'Teravolt', 'Turboblaze');

/**
 * Moltiplicatori delle statistiche per abilità e strumento (non le modifiche in lotta, che sono a parte).
 * @param {object} p { ab, str, specie, stato, ps, psMax, puoEvolvere } (nomi inglesi)
 * @returns {Array<Array<{fonte:'ab'|'str', x:number}>>} per ogni statistica (0-5) i motivi
 */
export function modStatistiche(p) {
  const r = [[], [], [], [], [], []];
  const ab = norma(p.ab), str = norma(p.str), sp = norma(p.specie);
  const add = (i, fonte, x) => r[i].push({ fonte, x });
  const malato = !!p.stato;                 // un problema di stato qualsiasi
  const pct = p.psMax ? p.ps / p.psMax : 1;
  switch (ab) {
    case 'hugepower': case 'purepower': add(ATT, 'ab', 2); break;
    case 'hustle': case 'gorillatactics': add(ATT, 'ab', 1.5); break;
    case 'guts': if (malato) add(ATT, 'ab', 1.5); break;
    case 'marvelscale': if (malato) add(DIF, 'ab', 1.5); break;
    case 'quickfeet': if (malato) add(VEL, 'ab', 1.5); break;
    case 'furcoat': add(DIF, 'ab', 2); break;
    case 'slowstart': add(ATT, 'ab', 0.5); add(VEL, 'ab', 0.5); break;
    case 'defeatist': if (pct <= 0.5) { add(ATT, 'ab', 0.5); add(ASP, 'ab', 0.5); } break;
    default: break;
  }
  // paralisi: Velocità ×0,25 come in quinta generazione (Piedisvelti la ignora)
  if (p.statoC === 'par' && ab !== 'quickfeet') add(VEL, 'stato', 0.25);
  switch (str) {
    case 'choiceband': add(ATT, 'str', 1.5); break;
    case 'choicespecs': add(ASP, 'str', 1.5); break;
    case 'choicescarf': add(VEL, 'str', 1.5); break;
    case 'assaultvest': add(DSP, 'str', 1.5); break;
    case 'eviolite': if (p.puoEvolvere) { add(DIF, 'str', 1.5); add(DSP, 'str', 1.5); } break;
    case 'lightball': if (sp.startsWith('pikachu')) { add(ATT, 'str', 2); add(ASP, 'str', 2); } break;
    case 'thickclub': if (/^(cubone|marowak)/.test(sp)) add(ATT, 'str', 2); break;
    case 'deepseatooth': if (sp.startsWith('clamperl')) add(ASP, 'str', 2); break;
    case 'deepseascale': if (sp.startsWith('clamperl')) add(DSP, 'str', 2); break;
    case 'metalpowder': if (sp === 'ditto') add(DIF, 'str', 2); break;
    case 'quickpowder': if (sp === 'ditto') add(VEL, 'str', 2); break;
    case 'souldew': if (/^lati(as|os)/.test(sp)) { add(ASP, 'str', 1.5); add(DSP, 'str', 1.5); } break;
    case 'ironball': case 'machobrace': case 'powerweight': case 'powerbracer': case 'powerbelt': case 'powerlens':
    case 'powerband': case 'poweranklet': add(VEL, 'str', 0.5); break;
    default: break;
  }
  return r;
}

/**
 * Una mossa con l'abilità e lo strumento di chi la usa (e di chi la riceve, se si sa).
 * @param {object} m { nome, tipo, cat, pot, secondario } (nome inglese; cat 0 stato, 1 fisica, 2 speciale)
 * @param {object} att { ab, str, specie, stato, ps, psMax, tipi }
 * @param {object|null} dif { ab, str, tipi, ps, psMax } o null fuori lotta
 * @param {(tipo:number, tipi:number[]) => number} efficacia
 * @returns {{ tipo:number, x:number, eff:number|null, adattabilita:boolean, motivi:Array<{lato:'att'|'dif', fonte:'ab'|'str', x:number|string}> }}
 */
export function modMossa(m, att, dif, efficacia) {
  const motivi = [];
  let x = 1, tipo = m.tipo;
  const n = norma(m.nome);
  const ab = norma(att.ab), str = norma(att.str);
  const per = (lato, fonte, k) => { if (k !== 1) { x *= k; motivi.push({ lato, fonte, x: k }); } };
  const danno = m.cat !== 0 && m.pot > 0;
  if (!danno) return { tipo, x: 1, eff: null, adattabilita: false, motivi };

  // 1. il tipo della mossa
  if (PELLI[ab] != null && tipo === T.normal) { tipo = PELLI[ab]; motivi.push({ lato: 'att', fonte: 'ab', x: 'tipo' }); per('att', 'ab', 1.2); }
  else if (ab === 'normalize') { if (tipo !== T.normal) motivi.push({ lato: 'att', fonte: 'ab', x: 'tipo' }); tipo = T.normal; per('att', 'ab', 1.2); }
  else if (ab === 'liquidvoice' && SUONO.has(n)) { tipo = T.water; motivi.push({ lato: 'att', fonte: 'ab', x: 'tipo' }); }

  // 2. abilità di chi la usa
  const pct = att.psMax ? att.ps / att.psMax : 1;
  const tocca = contatto(m.nome, m.cat);
  switch (ab) {
    case 'technician': if (m.pot <= 60) per('att', 'ab', 1.5); break;
    case 'strongjaw': if (MORSO.has(n)) per('att', 'ab', 1.5); break;
    // thunderfist (BB2): «Absorbs Electric moves. Boosts punching moves.» = Assorbivolt + Ferropugno
    case 'ironfist': case 'thunderfist': if (PUGNI.has(n)) per('att', 'ab', 1.2); break;
    case 'megalauncher': if (IMPULSI.has(n)) per('att', 'ab', 1.5); break;
    case 'toughclaws': if (tocca) per('att', 'ab', 1.3); break;
    case 'sharpness': if (TAGLIO.has(n)) per('att', 'ab', 1.5); break;
    // stunshock (BB2, Toxtricity Giga): «Boosts sound moves. Its contact moves may poison.» = la parte d'attacco di Punk Rock
    case 'punkrock': case 'stunshock': if (SUONO.has(n)) per('att', 'ab', 1.3); break;
    case 'reckless': if (CONTRACCOLPO.has(n)) per('att', 'ab', 1.2); break;
    case 'sheerforce': if (m.secondario) per('att', 'ab', 1.3); break;
    case 'steelworker': case 'steelyspirit': if (tipo === T.steel) per('att', 'ab', 1.5); break;
    case 'waterbubble': if (tipo === T.water) per('att', 'ab', 2); break;
    case 'transistor': if (tipo === T.electric) per('att', 'ab', 1.5); break;
    case 'dragonsmaw': if (tipo === T.dragon) per('att', 'ab', 1.5); break;
    case 'rockypayload': if (tipo === T.rock) per('att', 'ab', 1.5); break;
    case 'toxicboost': if (m.cat === 1 && att.statoC === 'avv') per('att', 'ab', 1.5); break;
    case 'flareboost': if (m.cat === 2 && att.statoC === 'bru') per('att', 'ab', 1.5); break;
    default:
      if (AFFANNO[ab] === tipo && pct <= 1 / 3) per('att', 'ab', 1.5);
  }
  // scottatura: danni fisici dimezzati (Dentistretti la ignora)
  if (m.cat === 1 && att.statoC === 'bru' && ab !== 'guts') per('att', 'stato', 0.5);
  // 3. strumento di chi la usa
  if (POTENZIA_TIPO[str] === tipo) per('att', 'str', 1.2);
  else if (GEMME[str] === tipo) per('att', 'str', 1.5);
  else if (SFERE[str] && norma(att.specie).startsWith(SFERE[str][0]) && SFERE[str][1].includes(tipo)) per('att', 'str', 1.2);
  if (str === 'lifeorb') per('att', 'str', 1.3);
  if (str === 'muscleband' && m.cat === 1) per('att', 'str', 1.1);
  if (str === 'wiseglasses' && m.cat === 2) per('att', 'str', 1.1);
  if (str === 'punchingglove' && PUGNI.has(n)) per('att', 'str', 1.1);

  // 4. chi la riceve: immunità e riduzioni (Rompiforma e simili le ignorano)
  let eff = dif ? efficacia(tipo, dif.tipi) : null;
  if (dif) {
    if (ab === 'scrappy' && eff === 0 && (tipo === T.normal || tipo === T.fighting) && dif.tipi.includes(T.ghost)) {
      eff = efficacia(tipo, dif.tipi.filter((t) => t !== T.ghost));
      motivi.push({ lato: 'att', fonte: 'ab', x: 'tipo' });
    }
    if (ab === 'tintedlens' && eff > 0 && eff < 1) per('att', 'ab', 2);
    if (str === 'expertbelt' && eff > 1) per('att', 'str', 1.2);
    const dab = ROMPI.has(ab) ? '' : norma(dif.ab), dstr = norma(dif.str);
    const zero = () => { eff = 0; motivi.push({ lato: 'dif', fonte: 'ab', x: 0 }); };
    switch (dab) {
      case 'levitate': if (tipo === T.ground) zero(); break;
      case 'flashfire': case 'wellbakedbody': if (tipo === T.fire) zero(); break;
      // stormcommander (BB2): «Draws Water moves» come Acquascolo
      case 'waterabsorb': case 'stormdrain': case 'stormcommander': if (tipo === T.water) zero(); break;
      case 'dryskin': if (tipo === T.water) zero(); else if (tipo === T.fire) per('dif', 'ab', 1.25); break;
      case 'voltabsorb': case 'lightningrod': case 'motordrive': case 'thunderfist': if (tipo === T.electric) zero(); break;
      case 'sapsipper': if (tipo === T.grass) zero(); break;
      case 'eartheater': if (tipo === T.ground) zero(); break;
      case 'soundproof': if (SUONO.has(n)) zero(); break;
      case 'bulletproof': if (BALISTICHE.has(n)) zero(); break;
      case 'wonderguard': if (eff != null && eff <= 1) zero(); break;
      case 'thickfat': if (tipo === T.fire || tipo === T.ice) per('dif', 'ab', 0.5); break;
      case 'heatproof': if (tipo === T.fire) per('dif', 'ab', 0.5); break;
      case 'waterbubble': if (tipo === T.fire) per('dif', 'ab', 0.5); break;
      case 'purifyingsalt': if (tipo === T.ghost) per('dif', 'ab', 0.5); break;
      case 'fluffy': if (tocca) per('dif', 'ab', 0.5); if (tipo === T.fire) per('dif', 'ab', 2); break;
      // auraguard (BB2): «Halves damage from contact moves»
      case 'auraguard': if (tocca) per('dif', 'ab', 0.5); break;
      case 'filter': case 'solidrock': case 'prismarmor': if (eff > 1) per('dif', 'ab', 0.75); break;
      case 'multiscale': case 'shadowshield': if (dif.psMax && dif.ps === dif.psMax) per('dif', 'ab', 0.5); break;
      case 'icescales': if (m.cat === 2) per('dif', 'ab', 0.5); break;
      case 'punkrock': if (SUONO.has(n)) per('dif', 'ab', 0.5); break;
      default: break;
    }
    const bacca = BACCHE_RESISTENZA[dstr];
    if (bacca != null && bacca === tipo && (eff > 1 || bacca === T.normal) && eff !== 0) per('dif', 'str', 0.5);
  }
  return { tipo, x, eff, adattabilita: ab === 'adaptability', motivi };
}

/** La mossa ha un effetto secondario (per Forzabruta): probabilità di effetto, tentennamento o modifiche. */
export const haSecondario = (d) => !!d && d.pot > 0 && (d.probEffetto > 0 || d.tentennamento > 0 || (d.modifiche ?? []).some((x) => x.prob > 0));

// ---------------------------------------------------------------- effetti sul campo
// Si deducono dalle mosse usate (i PP che calano): durata in turni, statistiche che cambiano (Riflesso dimezza i danni
// fisici: come Difesa ×2), meteo. lato: 'proprio' = la squadra di chi la usa, 'tutti' = tutto il campo.
export const CAMPO = {
  reflect: { lato: 'proprio', turni: 5, argilla: true, stat: { [DIF]: 2 } },
  lightscreen: { lato: 'proprio', turni: 5, argilla: true, stat: { [DSP]: 2 } },
  auroraveil: { lato: 'proprio', turni: 5, argilla: true, stat: { [DIF]: 2, [DSP]: 2 } },
  tailwind: { lato: 'proprio', turni: 4, stat: { [VEL]: 2 } },
  safeguard: { lato: 'proprio', turni: 5 },
  mist: { lato: 'proprio', turni: 5 },
  luckychant: { lato: 'proprio', turni: 5 },
  trickroom: { lato: 'tutti', turni: 5, alterna: true },
  wonderroom: { lato: 'tutti', turni: 5, alterna: true },
  magicroom: { lato: 'tutti', turni: 5, alterna: true },
  gravity: { lato: 'tutti', turni: 5 },
  raindance: { lato: 'tutti', turni: 5, meteo: 'pioggia', roccia: 'damprock' },
  sunnyday: { lato: 'tutti', turni: 5, meteo: 'sole', roccia: 'heatrock' },
  sandstorm: { lato: 'tutti', turni: 5, meteo: 'sabbia', roccia: 'smoothrock' },
  hail: { lato: 'tutti', turni: 5, meteo: 'grandine', roccia: 'icyrock' },
  snowscape: { lato: 'tutti', turni: 5, meteo: 'grandine', roccia: 'icyrock' },
};
/** Mosse che rompono gli schermi della squadra avversaria (Riflesso, Schermoluce, Velaurora). */
export const ROMPISCHERMI = insieme('Brick Break', 'Psychic Fangs', 'Raging Bull', 'Defog');
/** Abilità che portano il meteo quando il Pokémon entra in campo. */
export const METEO_ABILITA = { drizzle: 'pioggia', drought: 'sole', sandstream: 'sabbia', snowwarning: 'grandine' };
export const ROCCIA_METEO = { pioggia: 'damprock', sole: 'heatrock', sabbia: 'smoothrock', grandine: 'icyrock' };

/**
 * Statistiche cambiate dal campo: schermi e Vento in coda della propria squadra, meteo con le abilità che lo usano.
 * @param {object} p { ab, tipi }
 * @param {{ effetti: Array<{chiave:string, id:number}>, meteo: string|null }} c
 * @returns {Array<Array<{fonte:'mossa'|'ab'|'meteo', id?:number, x:number}>>}
 */
export function modCampoStat(p, c) {
  const r = [[], [], [], [], [], []];
  for (const e of c?.effetti ?? []) for (const [i, x] of Object.entries(CAMPO[e.chiave]?.stat ?? {})) r[i].push({ fonte: 'mossa', id: e.id, x });
  const ab = norma(p.ab), m = c?.meteo;
  if (m) {
    if ((ab === 'swiftswim' && m === 'pioggia') || (ab === 'chlorophyll' && m === 'sole') || (ab === 'sandrush' && m === 'sabbia')
      || (ab === 'slushrush' && m === 'grandine')) r[VEL].push({ fonte: 'ab', x: 2 });
    if (ab === 'solarpower' && m === 'sole') r[ASP].push({ fonte: 'ab', x: 1.5 });
    if (ab === 'flowergift' && m === 'sole') { r[ATT].push({ fonte: 'ab', x: 1.5 }); r[DSP].push({ fonte: 'ab', x: 1.5 }); }
    if (m === 'sabbia' && (p.tipi ?? []).includes(T.rock)) r[DSP].push({ fonte: 'meteo', x: 1.5 });
  }
  return r;
}

/** Mossa cambiata dal meteo: Fuoco/Acqua con sole e pioggia, Palla Clima, Solarraggio, Silicoforza. */
export function modCampoMossa(m, att, meteo) {
  const motivi = [];
  let x = 1, tipo = m.tipo;
  if (!meteo || m.cat === 0 || !(m.pot > 0)) return { tipo, x, motivi };
  const n = norma(m.nome);
  const per = (fonte, k) => { x *= k; motivi.push({ lato: 'att', fonte, x: k }); };
  if (n === 'weatherball') {
    tipo = { sole: T.fire, pioggia: T.water, sabbia: T.rock, grandine: T.ice }[meteo];
    motivi.push({ lato: 'att', fonte: 'meteo', x: 'tipo' });
    per('meteo', 2);
  }
  if (meteo === 'sole') { if (tipo === T.fire) per('meteo', 1.5); else if (tipo === T.water) per('meteo', 0.5); }
  if (meteo === 'pioggia') { if (tipo === T.water) per('meteo', 1.5); else if (tipo === T.fire) per('meteo', 0.5); }
  if ((n === 'solarbeam' || n === 'solarblade') && meteo !== 'sole') per('meteo', 0.5);
  if (norma(att.ab) === 'sandforce' && meteo === 'sabbia' && [T.rock, T.ground, T.steel].includes(tipo)) per('ab', 1.3);
  return { tipo, x, motivi };
}
