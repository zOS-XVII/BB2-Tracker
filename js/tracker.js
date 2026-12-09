// Il tracker: schede a riquadri (l'idea è quella dei tracker IronMON di Poly, il disegno è nostro) nello stile della
// documentazione di Boundless Black 2. Tutto è cliccabile come in una wiki: Pokémon,
// mosse, abilità, strumenti, nature, tipi, luoghi, allenatori portano alla loro pagina (scheda GUIDA).
// Legge la RAM ogni mezzo secondo e ridisegna solo quando qualcosa cambia.
import { lang } from './lingua.js';
import { Osservatore, cercaSquadre } from './squadra.js';
import { LettoreBW2 } from './bw2.js';
import { COLORI, TIPI_EN, TIPI_IT, efficacia, nomeTipo } from './tipi.js';
import * as guida from './guida.js';
import { IMG_GUIDA } from './percorsi.js';
import { effettiMossa } from './effettimosse.js';
import { modStatistiche, modMossa, haSecondario, norma as normaEn, CAMPO, ROMPISCHERMI, METEO_ABILITA, ROCCIA_METEO, modCampoStat, modCampoMossa } from './modificatori.js';

const RAM = 0x02000000;
const SPRITE = (n) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${n}.png`;
const APPUNTI = 'bb2t:appunti';
// immagine che non si carica: prima la riserva (data-alt), poi niente
/** Occhio stilizzato (aperto: si vede tutto; sbarrato: nascosto). */
const occhio = (aperto) => `<svg class="occhio" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.8"/>${aperto ? '' : '<path class="sbarra" d="M4.5 19.5 19.5 4.5"/>'}</svg>`;
const ERRORE_IMG = "if(this.dataset.alt){this.src=this.dataset.alt;this.dataset.alt=''}else this.style.visibility='hidden'";
// natura -> [aumenta, diminuisce] come indici di [PS, Att, Dif, AttSp, DifSp, Vel]
const G5 = [1, 2, 5, 3, 4];
const natura = (n) => (n >= 0 && n < 25 ? [G5[Math.floor(n / 5)], G5[n % 5]] : null);

const T = {
  tuo: ['SQUADRA', 'TEAM'], avversario: ['AVVERSARIO', 'OPPONENT'], doveSei: ['MAPPA', 'MAP'],
  posAttesa: ['Posizione non ancora letta: entra in gioco (dopo «Continua»).', 'Location not read yet: get into the game (after «Continue»).'],
  daSalvataggio: ['Luogo dell’ultimo salvataggio: appena cambi zona (quando il gioco mostra il nome del luogo) ti seguo in tempo reale.', 'Place of your last save: as soon as you change area (when the game shows the place name) I follow you live.'],
  calibra: ['Per calibrare la posizione salva la partita dal menu del gioco (non con uno stato salvato dell’emulatore), poi cambia zona.', 'To calibrate your location save from the in-game menu (not with an emulator save state), then change area.'],
  zoneAssenti: ['I nomi dei luoghi non si sono trovati nella ROM: la posizione non si può mostrare.', 'Place names were not found in the ROM: the location cannot be shown.'],
  fuoriMappa: ['Questo luogo non è sulla mappa.', 'This place is not on the map.'], squadra: ['SQUADRA', 'TEAM'], guida: ['GUIDA', 'GUIDE'],
  stat: [['PS', 'ATT', 'DIF', 'A.SP', 'D.SP', 'VEL'], ['HP', 'ATK', 'DEF', 'SPA', 'SPD', 'SPE']],
  statLunghe: [['PS', 'Attacco', 'Difesa', 'Attacco Sp.', 'Difesa Sp.', 'Velocità'], ['HP', 'Attack', 'Defense', 'Sp. Atk', 'Sp. Def', 'Speed']],
  bst: ['TOT', 'BST'], natura: ['Natura', 'Nature'], amicizia: ['Amicizia', 'Friendship'],
  mosse: ['Mosse', 'Moves'], pot: ['Pot', 'Pow'], prec: ['Prec', 'Acc'], ps: ['PS', 'HP'],
  attesa: ['Squadra non ancora trovata: entra in gioco (dopo il titolo) e aspetta qualche secondo.',
    'Team not found yet: get into the game (past the title screen) and wait a few seconds.'],
  nessunaLotta: ['Nessuna lotta in corso.', 'No battle right now.'],
  note: ['Note', 'Notes'], notePh: ['Scrivi qui le tue note…', 'Write your notes here…'], chiudi: ['Chiudi', 'Close'],
  segni: ['Usa le caselle per segnare le statistiche che ti sembrano alte (+) o basse (−)', 'Use the boxes to mark stats that look high (+) or low (−)'],
  debolezze: ['Nessuna debolezza o resistenza.', 'No weaknesses or resistances.'],
  copertura: ['Copertura', 'Coverage'], debolezzeT: ['Debolezze', 'Weaknesses'], inCampoT: ['in campo', 'on the field'],
  compagno: ['Compagno', 'Partner'], allenatore: ['Allenatore', 'Trainer'],
  nascondi: ['Nascondi statistiche, strumento, natura e mosse non ancora usate', 'Hide stats, item, nature and moves not used yet'], mostraTutte: ['Mostra statistiche, strumento, natura e mosse', 'Show stats, item, nature and moves'],
  strumentoNascosto: ['Strumento: ???', 'Item: ???'],
  mossaNascosta: ['Mossa non ancora usata', 'Move not used yet'],
  statEff: [['', 'Attacco', 'Difesa', 'Attacco Sp.', 'Difesa Sp.', 'Velocità', 'Precisione', 'Elusione', 'Tutte le statistiche'],
    ['', 'Attack', 'Defense', 'Sp. Atk', 'Sp. Def', 'Speed', 'Accuracy', 'Evasion', 'All stats']],
  aChiLaUsa: ['a chi la usa', 'to the user'], alBersaglio: ['al bersaglio', 'to the target'], livelli: ['livelli', 'stages'], livello1: ['livello', 'stage'],
  priorita: ['Priorità', 'Priority'], assorbe: ['Recupera il {n}% dei danni inflitti', 'Restores {n}% of the damage dealt'],
  contraccolpo: ['Contraccolpo: {n}% dei danni inflitti', 'Recoil: {n}% of the damage dealt'], tentenna: ['Tentennamento: {n}%', 'Flinch: {n}%'],
  probabilita: ['probabilità', 'chance'], e: ['e', 'and'],
  danniFissi: ['Danni fissi', 'Fixed damage'], variabile: ['Potenza variabile (a caso o dalla situazione)', 'Variable power (random or situational)'],
  potCalcolata: ['Potenza calcolata', 'Worked-out power'], cerca: ['Cerca Pokémon, mosse, abilità, strumenti, luoghi…', 'Search Pokémon, moves, abilities, items, places…'],
  indietro: ['◀ Indietro', '◀ Back'], abilitaT: ['Abilità', 'Abilities'], sezioni: ['Sezioni', 'Sections'],
  debRes: ['Debolezze e resistenze', 'Weaknesses and resistances'],
  scambia: ['Clic: passa al Pokémon avversario / al tuo', 'Click: switch to the opponent / your Pokémon'],
  tipiAiuto: ['Clic: debolezze e resistenze', 'Click: weaknesses and resistances'],
  nascosta: ['nascosta', 'hidden'], categorie: [['Di stato', 'Fisica', 'Speciale'], ['Status', 'Physical', 'Special']],
  stab: ['Stesso tipo del Pokémon: ×1,5', 'Same type as the Pokémon: ×1.5'],
  stabAdatt: ['con Adattabilità: ×2', 'with Adaptability: ×2'],
  tipoMossa: ['tipo', 'type'],
  immune: ['immune', 'immune'],
  modStat: ['Abilità e strumento', 'Ability and item'],
  meteo: [{ pioggia: 'Pioggia', sole: 'Sole', sabbia: 'Tempesta di sabbia', grandine: 'Grandine' }, { pioggia: 'Rain', sole: 'Sun', sabbia: 'Sandstorm', grandine: 'Hail' }],
  turni: ['turni', 'turns'], turno: ['turno', 'turn'],
  campoAiuto: ['Effetti sul campo dedotti dalle mosse usate (PP che calano): i turni rimasti sono una stima.', 'Field effects worked out from the moves used (PP going down): turns left are an estimate.'],
  statiCorti: [{ par: 'PAR', son: 'SON', con: 'CON', bru: 'BRU', avv: 'AVV' }, { par: 'PAR', son: 'SLP', con: 'FRZ', bru: 'BRN', avv: 'PSN' }],
  statiNomi: [{ par: 'Paralisi', son: 'Sonno', con: 'Congelamento', bru: 'Scottatura', avv: 'Avvelenamento' }, { par: 'Paralysis', son: 'Sleep', con: 'Freeze', bru: 'Burn', avv: 'Poison' }],
  statiAiuto: [{ par: 'Velocità ×0,25', bru: 'danni fisici ×0,5' }, { par: 'Speed ×0.25', bru: 'physical damage ×0.5' }],
  nature: ['Nature', 'Natures'], neutraCorta: ['neutra', 'neutral'],
  stabMutatipo: ['diventa del tipo della prima mossa che usa (una volta per ingresso in campo)', 'becomes the type of the first move it uses (once per switch-in)'],
  tipiCambiati: ['Tipo cambiato in lotta', 'Type changed in battle'],
  esp: ['Esperienza', 'Experience'], nessuno: ['nessuno strumento', 'no item'],
  guidaAssente: ['Guida non disponibile: qui ci sono solo i dati letti dalla ROM.', 'Guide not available: only data read from the ROM here.'],
  nessunRisultato: ['Nessun risultato.', 'No results.'], scegliPokemon: ['Scegli un Pokémon dall’elenco.', 'Pick a Pokémon from the list.'],
  vediPokemon: ['Clic: mostra i Pokémon di questo gruppo', 'Click: show the Pokémon in this group'],
  strumento: ['Strumento', 'Item'], nellaGuida: ['Nella guida', 'In the guide'], tieni: ['Nella tua squadra', 'In your team'],
  aumenta: ['Aumenta', 'Raises'], diminuisce: ['Diminuisce', 'Lowers'], neutra: ['Natura neutra: nessun effetto sulle statistiche.', 'Neutral nature: no effect on stats.'],
  tutteNature: ['Tutte le nature', 'All natures'], attacco: ['In attacco', 'Attacking'], difesa: ['In difesa', 'Defending'],
  pokemonTipo: ['Pokémon di questo tipo', 'Pokémon of this type'], tipo: ['Tipo', 'Type'],
  categoria: ['Categoria', 'Category'], elusione: ['Elusione', 'Evasion'], potenza: ['Potenza', 'Power'], precisione: ['Precisione', 'Accuracy'],
  mossaT: ['Mossa', 'Move'], abilitaS: ['Abilità', 'Ability'], pokemon: ['Pokémon', 'Pokémon'], luogo: ['Luogo', 'Place'],
};
const tr = (k) => T[k][lang() === 'it' ? 0 : 1];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num3 = (n) => String(n).padStart(3, '0');
const multEt = (m) => (m === 0.25 ? '×¼' : m === 0.5 ? '×½' : `×${m}`);
const norma = (s) => String(s ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
const normaLuogo = (s) => norma(s).replace(/[^a-z0-9]+/g, '');

// ---------------------------------------------------------------- esperienza (per la barra)
// gruppi di crescita nell'ordine dei giochi: medio-veloce, irregolare, fluttuante, medio-lento, veloce, lento
function espPerLivello(gruppo, l) {
  if (l <= 1) return 0;
  const c = l ** 3;
  switch (gruppo) {
    case 0: return c;
    case 1: return Math.floor(l < 50 ? (c * (100 - l)) / 50 : l < 68 ? (c * (150 - l)) / 100 : l < 98 ? (c * Math.floor((1911 - 10 * l) / 3)) / 500 : (c * (160 - l)) / 100);
    case 2: return Math.floor(l < 15 ? (c * (Math.floor((l + 1) / 3) + 24)) / 50 : l < 36 ? (c * (l + 14)) / 50 : (c * (Math.floor(l / 2) + 32)) / 50);
    case 3: return Math.max(0, Math.floor(1.2 * c - 15 * l * l + 100 * l - 140));
    case 4: return Math.floor((4 * c) / 5);
    case 5: return Math.floor((5 * c) / 4);
    default: return null;
  }
}
/** Percentuale verso il livello successivo, o null se i numeri non tornano (meglio niente barra che una sbagliata). */
function barraEsp(p, gruppo) {
  if (p.livello >= 100 || gruppo == null) return null;
  const a = espPerLivello(gruppo, p.livello), b = espPerLivello(gruppo, p.livello + 1);
  if (a == null || b == null || p.esperienza < a || p.esperienza >= b) return null;
  return { pct: Math.floor((100 * (p.esperienza - a)) / (b - a)), mancano: b - p.esperienza };
}

// ---------------------------------------------------------------- icone
const svg = (corpo, cl, titolo) => `<svg class="ic ${cl}" viewBox="0 0 12 12" aria-hidden="true"><title>${titolo}</title>${corpo}</svg>`;
function iconaEff(m) {
  if (m == null || m === 1) return '<span class="eff"></span>';
  if (m === 0) return `<span class="eff">${svg('<path d="M2 2 10 10M10 2 2 10"/>', 'e0', '×0')}</span>`;
  if (m >= 4) return `<span class="eff">${svg('<polyline points="2,6 6,2 10,6"/><polyline points="2,10 6,6 10,10"/>', 'e4', '×4')}</span>`;
  if (m >= 2) return `<span class="eff">${svg('<polyline points="2,8 6,4 10,8"/>', 'e2', '×2')}</span>`;
  if (m <= 0.25) return `<span class="eff">${svg('<polyline points="2,2 6,6 10,2"/><polyline points="2,6 6,10 10,6"/>', 'eq', '×¼')}</span>`;
  return `<span class="eff">${svg('<polyline points="2,4 6,8 10,4"/>', 'eh', '×½')}</span>`;
}
// icone di categoria: stato (cerchio pieno), fisica (stella), speciale (cerchi concentrici), come nella guida
const ICONE_CAT = [
  '<svg class="ic cat c0" viewBox="0 0 12 12"><circle cx="6" cy="6" r="3.4"/></svg>',
  '<svg class="ic cat c1" viewBox="0 0 12 12"><path d="M6 .5 7.3 4 11 3 8.6 6 11 9 7.3 8 6 11.5 4.7 8 1 9 3.4 6 1 3 4.7 4Z"/></svg>',
  '<svg class="ic cat c2" viewBox="0 0 12 12"><path fill-rule="evenodd" d="M6 1a5 5 0 1 1 0 10A5 5 0 0 1 6 1Zm0 2.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8Z"/></svg>',
];

function leggiAppunti() {
  try { return JSON.parse(localStorage.getItem(APPUNTI) ?? '{}') ?? {}; } catch { return {}; }
}

/**
 * @param {{leggi: (a: number, n: number) => Promise<Uint8Array>, dim: () => number}} fonte la RAM del DS
 * @param {object} dati i dati di gioco letti dalla ROM (datirom.js)
 * @param {HTMLElement} el dove disegnare
 * @param {{nomi: object, G: object|null}} extra nomi nelle due lingue e guida
 */
export function avviaTracker(fonte, dati, el, extra) {
  const oss = new Osservatore();
  let ultimaScansione = 0;
  let occupato = false;
  const st = {
    scheda: 'tuo', pila: [], da: null, cerca: '', tipiAperti: false, noteAperte: false, regioneMappa: 'unima', copAperta: null, copApertaAvv: null, selMio: null, selAvv: 0, errore: null, squadre: 0, inLotta: false,
  };
  const appunti = leggiAppunti();
  // mosse dell'avversario: si possono nascondere finché non le usa (si scopre dai PP che calano), a scelta dell'utente
  let nascondiMosse = false;
  try { nascondiMosse = localStorage.getItem('bb2t:nascondiMosse') === '1'; } catch { /* niente */ }
  const viste = new Map();       // Pokémon dell'avversario (idMon) -> { pp: PP all'inizio, usate: Set di mosse }
  // chi è chi: il PID non basta (due Pokémon uguali dello stesso allenatore hanno lo stesso PID): in lotta anche la
  // struttura di lotta
  const idMon = (p) => (p.slotLotta != null ? `${p.pid}:${p.slotLotta}` : String(p.pid));
  function osservaAvversari() {
    for (const p of oss.avversaria?.membri ?? []) {
      let v = viste.get(idMon(p));
      if (!v) { v = { pp: p.pp.slice(), usate: new Set() }; viste.set(idMon(p), v); }
      p.mosse.forEach((m, i) => {
        if (!m) return;
        if (p.pp[i] < v.pp[i]) v.usate.add(m);
        else if (p.pp[i] > v.pp[i]) v.pp[i] = p.pp[i];      // PP recuperati (Baccamela...): si riparte da lì
      });
    }
  }
  // ---- effetti sul campo (Riflesso, Schermoluce, Vento in coda, Distortozona, meteo): dalle mosse usate dai due lati.
  // Un turno finisce quando un lato usa di nuovo una mossa (nello stesso turno ognuno ne usa una).
  const campo = { turno: 1, lati: new Set(), effetti: [], pp: new Map(), attivi: {} };
  function azzeraCampo() { campo.turno = 1; campo.lati.clear(); campo.effetti = []; campo.pp.clear(); campo.attivi = {}; }
  function aggiungiEffetto(e) {
    const def = CAMPO[e.chiave];
    if (def?.meteo || e.meteo) campo.effetti = campo.effetti.filter((x) => !x.meteo);           // un meteo alla volta
    else if (def?.alterna && campo.effetti.some((x) => x.chiave === e.chiave)) {                   // Distortozona di nuovo: finisce
      campo.effetti = campo.effetti.filter((x) => x.chiave !== e.chiave);
      return;
    } else campo.effetti = campo.effetti.filter((x) => !(x.chiave === e.chiave && x.lato === e.lato));
    campo.effetti.push(e);
  }
  function osservaCampo() {
    const lati = [['mio', oss.mia?.membri ?? []], ['avv', oss.avversaria?.membri ?? []]];
    for (const [lato, membri] of lati) {
      // chi entra in campo con Piovischio, Siccità, Sabbiafiume, Scendineve porta il meteo
      const primo = membri[0];
      if (primo && campo.attivi[lato] !== idMon(primo)) {
        campo.attivi[lato] = idMon(primo);
        const ab = abilitaDi(primo);
        const meteo = ab != null ? METEO_ABILITA[normaEn(N.abilita(ab, 'en'))] : null;
        if (meteo) {
          const roccia = normaEn(primo.strumento ? N.strumento(primo.strumento, 'en') : '') === ROCCIA_METEO[meteo];
          aggiungiEffetto({ chiave: 'ab:' + meteo, meteo, lato: 'tutti', ab, da: campo.turno, turni: roccia ? 8 : 5 });
        }
      }
      for (const p of membri) {
        const k = lato + ':' + idMon(p);
        const prima = campo.pp.get(k);
        campo.pp.set(k, p.pp.slice());
        if (!prima) continue;
        p.mosse.forEach((m, i) => {
          if (!m || !(p.pp[i] < prima[i])) return;
          if (campo.lati.has(lato)) { campo.turno++; campo.lati.clear(); }
          campo.lati.add(lato);
          const chiave = normaEn(nomeEn(m));
          const def = CAMPO[chiave];
          const altro = lato === 'mio' ? 'avv' : 'mio';
          if (ROMPISCHERMI.has(chiave)) campo.effetti = campo.effetti.filter((e) => !(e.lato === altro && CAMPO[e.chiave]?.argilla));
          if (!def) return;
          const str = normaEn(p.strumento ? N.strumento(p.strumento, 'en') : '');
          const lunga = (def.argilla && str === 'lightclay') || (def.roccia && str === def.roccia);
          aggiungiEffetto({ chiave, id: m, meteo: def.meteo ?? null, lato: def.lato === 'tutti' ? 'tutti' : lato, da: campo.turno, turni: lunga ? 8 : def.turni });
        });
      }
    }
    // finiti: tolti
    campo.effetti = campo.effetti.filter((e) => turniRimasti(e) > 0);
  }
  const turniRimasti = (e) => e.turni - (campo.turno - e.da);
  const effettiDi = (lato) => campo.effetti.filter((e) => e.lato === lato || e.lato === 'tutti');
  const meteoOra = () => campo.effetti.find((e) => e.meteo)?.meteo ?? null;
  const latoDi = (p) => ((oss.avversaria?.membri ?? []).includes(p) ? 'avv' : 'mio');
  /** Gli effetti sul campo di un lato come etichette: «Riflesso · 3 turni». */
  function rigaCampo(lato) {
    if (!oss.inLotta) return '';
    const ef = effettiDi(lato);
    if (!ef.length) return '';
    return `<div class="r-campo" title="${esc(tr('campoAiuto'))}">${ef.map((e) => {
      const nome = e.id ? nomeMossa(e.id) : e.ab != null ? `${tr('meteo')[e.meteo]} (${nomeAbilita(e.ab)})` : tr('meteo')[e.meteo];
      const n = turniRimasti(e);
      return `<span class="campo-ef${e.meteo ? ' meteo meteo-' + e.meteo : ''}">${esc(nome)} <b>${n}</b> ${esc(n === 1 ? tr('turno') : tr('turni'))}</span>`;
    }).join('')}</div>`;
  }

  let ultimaFirma = '';
  let { nomi: N, G } = extra;

  // ---------------------------------------------------------------- dati
  const L = () => lang();
  const nomeSpecie = (i) => N.specie(i, L());
  const nomeMossa = (id) => N.mossa(id, L());
  const nomeAbilita = (id) => N.abilita(id, L());
  const nomeStrumento = (id) => N.strumento(id, L());
  const nomeNatura = (n) => N.natura(n, L());
  const tipiDi = (sp) => dati.specie(sp)?.tipi ?? [];
  /** La voce della tabella dei Pokémon per la forma del Pokémon (forme regionali, Mega...): tipi, statistiche, abilità. */
  const formaDi = (p) => dati.indiceForma?.(p.specie, p.forma ?? 0) ?? p.specie;
  /**
   * La forma vera: quella le cui statistiche (calcolate da base, IV, EV, natura e livello) sono le statistiche del
   * Pokémon. In lotta la Megaevoluzione (e simili) cambia le statistiche anche se il numero di forma salvato resta.
   */
  function formaVera(p) {
    const f0 = p.forma ?? 0;
    if (!dati.indiceForma || p.stat?.length !== 6 || !p.iv || !p.ev || !p.livello) return f0;
    const nat = natura(p.natura);
    const torna = (f) => {
      const s = dati.specie(dati.indiceForma(p.specie, f));
      if (!s) return false;
      return [1, 2, 3, 4, 5].every((i) => {
        let v = Math.floor(((2 * s.stat[i] + p.iv[i] + Math.floor(p.ev[i] / 4)) * p.livello) / 100) + 5;
        if (nat && nat[0] !== nat[1]) { if (nat[0] === i) v = Math.floor(v * 1.1); else if (nat[1] === i) v = Math.floor(v * 0.9); }
        return v === p.stat[i];
      });
    };
    if (torna(f0)) return f0;
    for (let f = 0; f < 32; f++) {
      if (f && dati.indiceForma(p.specie, f) === p.specie) break;     // finite le forme
      if (f !== f0 && torna(f)) return f;
    }
    return f0;
  }
  // l'abilità letta dalla struttura di lotta: affidabile se, per i Pokémon non trasformati, è quella che hanno fuori
  const abLotta = { si: 0, no: 0 };
  const abLottaOk = () => abLotta.si >= 1 && abLotta.si >= abLotta.no * 2;
  function verificaAbilitaLotta(membri) {
    for (const p of membri) {
      if (!p.abilitaLotta || p.forma !== p.formaLetta || p.abVerificata) continue;
      p.abVerificata = true;
      const base = abilitaBase(p);
      if (base == null) continue;
      if (p.abilitaLotta === base || (p.abilitaLotta & 0xff) === (base & 0xff)) abLotta.si++; else abLotta.no++;
    }
  }
  // i tipi letti dalla struttura di lotta: affidabili se, per i Pokémon non trasformati, sono quelli della specie
  const tLotta = { si: 0, no: 0 };
  const tipiLottaOk = () => tLotta.si >= 1 && tLotta.si >= tLotta.no * 2;
  function verificaTipiLotta(membri) {
    for (const p of membri) {
      if (!p.tipiLotta || p.forma !== p.formaLetta || p.tipVerificato) continue;
      p.tipVerificato = true;
      const base = tipiDi(formaDi(p));
      if (!base.length) continue;
      const letti = [...new Set(p.tipiLotta)];
      if (letti.length === new Set(base).size && letti.every((t) => base.includes(t))) tLotta.si++; else tLotta.no++;
    }
  }
  /** I tipi di adesso: in lotta quelli veri del gioco (Mutatipo, Libero, Cambiacolore...), se no quelli della specie. */
  const tipiAttuali = (p) => {
    const base = tipiDi(formaDi(p));
    const t = p?.tipiLotta;
    if (!oss.inLotta || !t || !tipiLottaOk() || t.some((x) => x >= TIPI_EN.length)) return base;
    return [...new Set(t)];
  };
  const tipiCambiati = (p) => {
    const a = tipiAttuali(p), b = tipiDi(formaDi(p));
    return a.length !== b.length || a.some((t, i) => t !== b[i]);
  };
  /** Mutatipo / Libero (in BB2 come in nona generazione: una volta per ingresso in campo): finché non è scattato
   *  la prima mossa d'attacco avrà lo STAB qualunque sia; dopo (tipi in lotta diversi da quelli della specie) il
   *  Pokémon resta del nuovo tipo fino a quando esce, e lo STAB torna quello normale. */
  const haMutatipo = (p) => {
    const ab = p ? abilitaDi(p) : null;
    return ab != null && /^(Protean|Libero)$/i.test(N.abilita(ab, 'en') ?? '');
  };
  const mutatipoPronto = (p) => haMutatipo(p) && !tipiCambiati(p);

  /** Problema di stato in lotta: numero da bw2.js (1 paralisi, 2 sonno, 3 congelamento, 4 scottatura, 5 veleno). */
  function statoDi(p) {
    const v = p?.stato ?? 0;
    return [null, 'par', 'son', 'con', 'bru', 'avv'][v] ?? null;
  }
  const chipStato = (p) => {
    const s = oss.inLotta ? statoDi(p) : null;
    if (!s) return '';
    const aiuto = tr('statiAiuto')[s];
    return ` <span class="stato-ch stato-${s}" title="${esc(tr('statiNomi')[s] + (aiuto ? ': ' + aiuto : ''))}">${tr('statiCorti')[s]}</span>`;
  };
  /** Quello che serve ai modificatori (modificatori.js): nomi inglesi di abilità, strumento e specie, PS, tipi. */
  function perMod(p) {
    const ab = abilitaDi(p);
    const k = chiaveMon(p.specie, p.forma ?? 0);
    return {
      ab: ab != null ? N.abilita(ab, 'en') : '', abId: ab,
      str: p.strumento ? N.strumento(p.strumento, 'en') : '', strId: p.strumento,
      specie: monGuida.get(k)?.n ?? '', stato: p.stato, statoC: oss.inLotta ? statoDi(p) : null, ps: p.ps, psMax: p.psMax, tipi: tipiAttuali(p),
      // Evoluzionite: solo chi si evolve ancora (le Megaevoluzioni e i Gigamax non contano)
      puoEvolvere: (G?.dex?.edges ?? []).some(([a, , come]) => a === k && !/mega|gigantamax|primal/i.test(String(come))),
    };
  }
  /** Nome di chi cambia la mossa o la statistica (abilità o strumento) nella lingua scelta. */
  const nomeMotivo = (q, fonte, id) => (fonte === 'mossa' ? nomeMossa(id) : fonte === 'stato' ? tr('statiNomi')[q.statoC] ?? '' : fonte === 'meteo' ? tr('meteo')[meteoOra()] ?? ''
    : fonte === 'ab' ? (q.abId != null ? nomeAbilita(q.abId) : q.ab) : (q.strId ? nomeStrumento(q.strId) : q.str));
  const fmtX = (x) => fmtMolt(x);
  /** La statistica con modifiche in lotta, abilità e strumento: { v, motivi (testo), x (prodotto) }. */
  function statFinale(p, i, v) {
    const ev = valoreInLotta(p, i, v);
    if (i === 0) return { v: ev, x: 1, motivi: '' };
    const q = perMod(p);
    const c = oss.inLotta ? { effetti: effettiDi(latoDi(p)), meteo: meteoOra() } : null;
    const mods = [...modStatistiche(q)[i], ...(c ? modCampoStat(q, c)[i] : [])];
    const x = mods.reduce((a, m) => a * m.x, 1);
    return { v: x === 1 ? ev : Math.floor(ev * x + 1e-9), x, motivi: mods.map((m) => `${nomeMotivo(q, m.fonte, m.id)} ${fmtX(m.x)}`).join(' · ') };
  }
  const segnoMod = (x) => (x > 1 ? '<sup class="mod su">▲</sup>' : x < 1 ? '<sup class="mod giu">▼</sup>' : '');

  /** Le abilità (prima, seconda, nascosta) della forma: dalla guida (numeri interi, anche oltre 255), se no dalla ROM. */
  const abilitaForma = (p) => {
    const m = monGuida.get(chiaveMon(p.specie, p.forma ?? 0));
    if (m?.a?.length) return [m.a[0], m.a[1] ?? m.a[0], m.h ?? 0];
    return dati.specie(formaDi(p))?.abilita ?? null;
  };
  const abilitaDi = (p) => {
    // in lotta: quella vera del gioco (cambia con la Megaevoluzione, Mimesi...), se il campo è stato verificato
    if (p.abilitaLotta && p.abilitaLotta < 1000 && abLottaOk() && N.abilita(p.abilitaLotta, L())) return p.abilitaLotta;
    // forma cambiata in lotta (Megaevoluzione e simili): l'abilità della nuova forma (ne ha una sola)
    if (p.formaLetta != null && (p.forma ?? 0) !== p.formaLetta) {
      const ab = abilitaForma(p);
      if (ab) return ab[0] || ab[1] || ab[2] || null;
    }
    return abilitaBase(p);
  };
  function abilitaBase(p) {
    const ab = abilitaForma(p);
    if (!ab) return null;
    const [a1, a2, h] = ab;
    if (p.abilitaNascosta && h) return h;
    // il byte dell'abilità salvato nel Pokémon, se corrisponde a una delle sue (la hack ha più di 255 abilità: solo il byte basso)
    const daByte = [a1, a2].find((x) => x && (x & 0xff) === p.abilitaByte);
    if (daByte) return daByte;
    // le specie con una sola abilità hanno la seconda a 0: si usa la prima
    return ((p.pid >>> 16) & 1 ? a2 : a1) || a1 || a2 || null;
  }
  /** Cosa fa l'abilità, in breve (testi della ROM o della guida, nella lingua scelta). */
  const descrAbilita = (id) => {
    const en = G?.dex?.abilities?.[id]?.[1];
    return (en ? N.tr(en, L()) : '') || dati.nomi.descrAbilita?.[id] || '';
  };
  /** Cosa fa lo strumento, in breve (testi della guida, nella lingua scelta). */
  const descrStrumento = (id) => { try { return id ? N.infoStrumento(id, L()).descr || '' : ''; } catch { return ''; } };
  const rigaStrumento = (p) => `<div class="giallo">${p.strumento ? lk('strumento', p.strumento, esc(nomeStrumento(p.strumento))) : `<span class="smorto">${tr('nessuno')}</span>`}</div>
      ${descrStrumento(p.strumento) ? `<div class="ab-descr">${esc(descrStrumento(p.strumento))}</div>` : ''}`;
  const UOVA = /^(uovo|uovo peste|egg|bad egg|œuf|œuf mauvais|ei|schlechtes ei|huevo|huevo malo)$/i;
  const elencoSpecie = (() => {
    const out = [];
    for (let i = 1; i < dati.voci; i++) {
      const n = dati.nomi.specie[i];
      const s = dati.specie(i);
      // le uova (Uovo, Uovo peste) non sono Pokémon
      if (n && s && s.stat.some((x) => x !== 0) && !(s.stat.every((x) => x === 100)) && !UOVA.test(n.trim())) out.push(i);
    }
    return out;
  })();
  // in lotta (lettura per posizioni di Nero 2) il primo della squadra di lotta è quello in campo
  // ---- PS in lotta come nel gioco: il gioco scrive i PS nuovi subito, ma la barra scende dopo la mossa e piano piano.
  // Qui il cambio si mostra subito e scende come nel gioco: 1 PS a fotogramma (60 al secondo), quindi chi ha più PS
  // scende più piano; con meno di 48 PS (i pixel della barra) 1 pixel a fotogramma. Più in fretta se l'emulatore è
  // accelerato (velocita: letta dal gioco, 1 normale).
  const RITARDO_PS = 0, FOTOGRAMMA = 1000 / 60, PIXEL_BARRA = 48;
  let velocita = 1;
  const animPs = new Map();          // pid -> { da, a, inizio, durata }
  const ultimiPs = new Map();        // pid -> { ps, psMax }
  const valorePs = (pid, reale) => {
    const a = animPs.get(String(pid));
    if (!a) return reale;
    const t = performance.now();
    if (t <= a.inizio) return a.da;
    if (t >= a.inizio + a.durata) return a.a;
    return Math.round(a.da + ((a.a - a.da) * (t - a.inizio)) / a.durata);
  };
  /** I PS da mostrare (in lotta, durante la discesa, quelli che si vedono nel gioco). */
  const psDi = (p) => (p ? valorePs(idMon(p), p.ps) : 0);
  function osservaPs(membri) {
    const ora = performance.now();
    for (const p of membri) {
      const k = idMon(p);
      const prima = ultimiPs.get(k);
      ultimiPs.set(k, { ps: p.ps, psMax: p.psMax });
      if (!oss.inLotta || !prima || prima.psMax !== p.psMax || prima.ps === p.ps) continue;
      const vecchia = animPs.get(k);
      const da = valorePs(k, prima.ps);
      const inCorso = vecchia && ora < vecchia.inizio + vecchia.durata;
      const persi = Math.abs(p.ps - da);
      const fotogrammi = p.psMax > PIXEL_BARRA ? persi : Math.ceil((persi * PIXEL_BARRA) / Math.max(1, p.psMax));
      const durata = Math.max(FOTOGRAMMA, fotogrammi * FOTOGRAMMA) / Math.max(1, velocita);
      animPs.set(k, { da, a: p.ps, inizio: inCorso ? Math.max(ora, vecchia.inizio) : ora + RITARDO_PS, durata });
    }
    if (!oss.inLotta) animPs.clear();
    if (animPs.size) avviaAnimazionePs();
  }
  let animaId = 0;
  function avviaAnimazionePs() {
    if (animaId) return;
    const passo = () => {
      const t = performance.now();
      for (const [k, a] of animPs) if (t >= a.inizio + a.durata) animPs.delete(k);
      // aggiorna sul posto numeri e barre (senza ridisegnare tutto)
      for (const el of radice.querySelectorAll('[data-psv]')) {
        const max = +el.dataset.max || 1;
        const v = valorePs(el.dataset.psv, +el.dataset.reale);
        const pct = Math.round((100 * v) / max);
        if (el.dataset.f === 'n') el.textContent = `${v}/${max}`;
        else if (el.dataset.f === 'p') { el.textContent = `${pct}%`; if (el.dataset.colore) el.style.color = coloreps(pct); }
        else if (el.dataset.f === 'b') { el.style.width = `${pct}%`; el.style.background = coloreps(pct); }
      }
      if (animPs.size) animaId = requestAnimationFrame(passo);
      else { animaId = 0; disegna(true); }       // finita: si ridisegna (KO, palline...)
    };
    animaId = requestAnimationFrame(passo);
  }
  /** Numero dei PS che scende con l'animazione: f = 'n' (98/120) o 'p' (78%). */
  const spanPs = (p, f, colore = false) => {
    const v = psDi(p), pct = Math.round((100 * v) / Math.max(1, p.psMax));
    return `<span data-psv="${esc(idMon(p))}" data-reale="${p.ps}" data-max="${p.psMax}" data-f="${f}"${colore ? ` data-colore="1" style="color:${coloreps(pct)}"` : ''}>${f === 'n' ? `${v}/${p.psMax}` : `${pct}%`}</span>`;
  };

  const attivo = (membri) => (modo === 'bw2' && oss.inLotta && oss.ordinata ? membri[0] ?? null : membri.find((p) => p.ps > 0) ?? membri[0] ?? null);
  /** I Pokémon in campo di un lato (in doppio/triplo/rotazione più di uno) e quello scelto da mostrare. */
  const inCampo = (sq) => {
    const membri = sq?.membri ?? [];
    if (modo === 'bw2' && oss.inLotta && oss.ordinata) return membri.slice(0, Math.max(1, sq.inCampo ?? 1));
    const a = attivo(membri);
    return a ? [a] : [];
  };
  /**
   * I Pokémon tra cui scegliere: per te quelli in campo; per l'avversario, in lotta, tutta la sua squadra (in doppio,
   * triplo e rotazione scegli tu quale guardare, anche se il gioco non dice con certezza chi è in campo).
   */
  const sceglibili = (sq, lato) => {
    if (lato === 'avv') return oss.inLotta && (sq?.membri?.length ?? 0) > 1 ? sq.membri : inCampo(sq);
    return [...(sq?.membri ?? []), ...(oss.inLotta ? sq?.alleato ?? [] : [])];
  };
  const scelto = (sq, i, lato = 'mio') => {
    if (i == null) return inCampo(sq)[0] ?? null;
    const c = sceglibili(sq, lato);
    return c[Math.min(i, c.length - 1)] ?? null;
  };
  /** Fila per scegliere quale Pokémon mostrare (solo se ce n'è più di uno); per l'avversario quelli in campo hanno un segno. */
  function filaInCampo(sq, quale, lato) {
    const c = sceglibili(sq, lato);
    // sempre la fila da 6 (selvatici compresi), le caselle senza Pokémon vuote: squadra e avversario restano allineati
    const sei = c.length >= 1 && (lato !== 'avv' || oss.inLotta);
    if (c.length < 2 && !sei) return '';
    const vuoti = sei && !c.some((x) => x.gruppo || x.alleato) ? Math.max(0, 6 - c.length) : 0;
    const campo = new Set(inCampo(sq));
    const sel = scelto(sq, quale, lato);
    let gruppo = null;
    return `<div class="in-campo ${lato === 'avv' ? 'avv' : 'mio'}">${c.map((x, i) => {
      const qui = oss.inLotta && (x.inCampo ?? campo.has(x));
      // separatore tra i Pokémon di allenatori diversi (due avversari, o i tuoi e quelli del compagno)
      const g = x.alleato ? 'alleato' : x.gruppo ?? 1;
      const sep = g !== gruppo && gruppo !== null ? `<span class="ic-sep">${esc(g === 'alleato' ? tr('compagno') : `${tr('allenatore')} ${g}`)}</span>` : '';
      const primo = gruppo === null && x.gruppo ? `<span class="ic-sep">${esc(tr('allenatore'))} 1</span>` : '';
      gruppo = g;
      return `${primo}${sep}<button type="button" class="ic-mon${x === sel ? ' attivo' : ''}${psDi(x) === 0 ? ' ko' : ''}${x.alleato ? ' alleato' : ''}" data-incampo="${lato}:${i}"
        title="${esc(nomeDi(x.specie, x.forma))}${qui ? ' · ' + esc(tr('inCampoT')) : ''}">${qui ? '<i class="ic-campo"></i>' : ''}${sprite(x.specie, 'mini', x.forma)}
        <span class="ic-nome">${esc(nomeDi(x.specie, x.forma))}</span><span class="ic-ps">${spanPs(x, 'p', true)}</span></button>`;
    }).join('')}${'<span class="ic-mon ic-vuoto" aria-hidden="true"></span>'.repeat(vuoti)}</div>`;
  }
  const monGuida = new Map((G?.dex?.mons ?? []).map((m) => [m.k, m]));
  /** La voce della guida per una specie della ROM (con la forma, se la guida la ha). */
  function chiaveMon(i, forma = 0) {
    const k = dati.chiave?.(i, forma);
    if (k && monGuida.has(k)) return k;
    if (!forma && monGuida.has(`${i}-0`)) return `${i}-0`;     // la guida usa il numero interno della ROM
    return `rom:${dati.indiceForma?.(i, forma) ?? i}`;
  }
  /** Nome con la forma (es. Zoroark di Hisui): dalla guida per le forme, dalla ROM per il resto. */
  const nomeDi = (i, forma = 0) => {
    const k = chiaveMon(i, forma);
    const m = monGuida.get(k);
    return m && !k.endsWith('-0') ? N.tr(m.n, L()) : nomeSpecie(i);
  };
  const spriteAlta = (k) => (extra.sprite?.[k] ? SPRITE(extra.sprite[k]) : null);
  const iconaHd = (k) => (extra.sprite?.[k] ? `img/icone/${extra.sprite[k]}.png` : null);
  const spriteGuida = (k) => (monGuida.get(k)?.i ? `${IMG_GUIDA}${monGuida.get(k).i}` : null);

  // ---------------------------------------------------------------- lettura della RAM
  // lettura: prima per le posizioni note di Nero 2 / Bianco 2 (bw2.js); se non tornano, ricerca in tutta la RAM
  const lettore = new LettoreBW2((a, n) => fonte.leggi(a, n), () => fonte.dim(), extra.codice ?? '');
  // dove sei: una zona è valida se la ROM le dà un nome (serve a cercare la posizione viva in memoria)
  if (dati.quanteZone) { lettore.zonaValida = (z) => !!dati.nomeZona(z); lettore.quanteZone = dati.quanteZone; lettore.nomeZona = dati.nomeZona; }
  // i nomi dei luoghi (per riconoscere il cartello che il gioco mostra quando entri in una zona)
  lettore.nomiLuoghi = new Set((dati.nomi?.luoghi ?? []).filter((t) => t && t.length >= 3));
  let modo = null;              // 'bw2' | 'ricerca'
  let ultimaBuona = 0;          // ultima lettura per posizioni andata a buon fine
  async function giro() {
    if (occupato) return;
    occupato = true;
    try {
      const ora = Date.now();
      const r = await lettore.leggiTutto().catch((e) => ({ mia: null, diag: { errore: e.message } }));
      st.diagMemoria = r.diag;
      velocita = r.velocita > 0 ? r.velocita : 1;
      // starter (e stagione) letti dal gioco: la guida li usa come se li avessi scelti tu
      if (r.starter != null && r.starter !== st.starterGioco) { st.starterGioco = r.starter; guida.impostaDalGioco?.({ starter: r.starter }, radice); }
      if (r.stagione != null && r.stagione !== st.stagioneGioco) { st.stagioneGioco = r.stagione; guida.impostaDalGioco?.({ stagione: r.stagione }, radice); }
      if (r.zona) {
        const nome = r.zona.nome ?? dati.nomeZona?.(r.zona.numero) ?? null;
        r.diag.posizione.nome = nome;
        if (nome) st.zona = { ...r.zona, nome };
      }
      const ripiego = r.mia && r.inLotta && r.ordinata === false && oss.inLotta && oss.ordinata && ora - (st.lottaBuona ?? 0) < 5000;
      if (r.mia && r.inLotta && r.ordinata !== false) st.lottaBuona = ora;
      if (ripiego) {
        // si tiene la lettura di prima
      } else if (r.mia) {
        modo = 'bw2';
        ultimaBuona = ora;
        oss.mia = r.mia;
        oss.avversaria = r.avversaria;
        oss.inLotta = r.inLotta;
        oss.ordinata = r.ordinata !== false;      // in lotta: il primo è quello in campo?
      } else if (modo === 'bw2') {
        // non valida (cambio di zona, salvataggio, menu): si tiene quello che c'era
      } else {
        modo = 'ricerca';
        const conosciute = [oss.mia, oss.avversaria].filter(Boolean);
        if (ora - ultimaScansione > 3000 || !conosciute.length) {
          ultimaScansione = ora;
          const squadre = cercaSquadre(await fonte.leggi(RAM, fonte.dim()));
          st.squadre = squadre.length;
          oss.aggiorna(squadre);
        } else {
          const blocchi = await Promise.all(conosciute.map((s) => fonte.leggi(s.indirizzo, 8 + 6 * 0xdc)));
          const squadre = blocchi.flatMap((b, i) => cercaSquadre(b).map((s) => ({ ...s, indirizzo: conosciute[i].indirizzo })));
          if (squadre.length) oss.aggiorna(squadre);
          else ultimaScansione = 0;
        }
        // in lotta o no lo dice il gioco (se l'indirizzo dello stato è affidabile), non le squadre rimaste in memoria
        if (r.statoNoto) oss.inLotta = r.inLotta;
      }
      st.errore = null;
    } catch (e) {
      st.errore = e.message;
    } finally {
      occupato = false;
    }
    // forme che cambiano in lotta (Megaevoluzione): si riconoscono dalle statistiche
    for (const p of [...(oss.mia?.membri ?? []), ...(oss.mia?.alleato ?? []), ...(oss.avversaria?.membri ?? [])]) {
      if (p.formaLetta === undefined) p.formaLetta = p.forma ?? 0;
      p.forma = formaVera({ ...p, forma: p.formaLetta });
    }
    osservaPs([...(oss.mia?.membri ?? []), ...(oss.mia?.alleato ?? []), ...(oss.avversaria?.membri ?? [])]);
    if (oss.inLotta !== st.inLotta) { st.selMio = null; st.selAvv = 0; }
    if (oss.inLotta) {
      verificaAbilitaLotta([...(oss.mia?.membri ?? []), ...(oss.avversaria?.membri ?? [])]);
      verificaTipiLotta([...(oss.mia?.membri ?? []), ...(oss.avversaria?.membri ?? [])]);
    }
    if (oss.inLotta && !st.inLotta) { viste.clear(); azzeraCampo(); }
    if (oss.inLotta) {
      osservaAvversari();
      osservaCampo();
      const primo = oss.avversaria?.membri?.[0]?.pid;
      if (primo !== st.primoAvv) { st.primoAvv = primo; st.selAvv = 0; }
    }
    // si entra/esce dalla lotta: si torna al proprio Pokémon in campo (se non si sta leggendo la guida)
    if (oss.inLotta && !st.inLotta) { st.inLotta = true; if (st.scheda !== 'guida') st.scheda = 'tuo'; }
    if (!oss.inLotta && st.inLotta) { st.inLotta = false; if (st.scheda === 'avv') st.scheda = 'tuo'; }
    disegna();
  }

  // ---------------------------------------------------------------- collegamenti (tutto è cliccabile)
  const lk = (tipo, id, html, cl = '') =>
    `<a class="vl ${cl}" data-v="${esc(tipo)}" data-id="${esc(id)}" href="${esc(`${location.pathname}${location.search}#v=${tipo}:${encodeURIComponent(id)}`)}">${html}</a>`;
  const chipTipo = (t, cliccabile = true) => {
    const et = `<span class="tipo" style="--c:${COLORI[t] ?? '#888'}">${esc(nomeTipo(t, L()))}</span>`;
    return cliccabile ? lk('tipo', t, et, 'vl-tipo') : et;
  };
  const lkMon = (i, html, forma = 0, cl = '') => lk('pokemon', chiaveMon(i, forma), html, cl);
  const lkMossa = (id, html) => lk('mossa', id, html);
  const lkAbilita = (id, html) => lk('abilita', id, html);

  // ---------------------------------------------------------------- pezzi comuni
  const sprite = (specie, cl = '', forma = 0) => {
    // le immagini della guida sono icone piccole (circa 30x22): vanno bene negli elenchi; per lo sprite grande PokeAPI (96x96)
    // (anche per le forme: Mega, Gigamax, regionali... con data/sprite.json, chiave della guida -> id PokeAPI)
    const k = chiaveMon(specie, forma);
    const g = spriteGuida(k);
    const n = dati.nazionale(specie);
    const alta = spriteAlta(k) ?? (n && k.endsWith('-0') ? SPRITE(n) : null);
    const ic = iconaHd(k);
    const src = cl === 'grande' ? alta ?? g : ic ?? g ?? alta ?? (n ? SPRITE(n) : null);
    const riserva = g && src !== g ? ` data-alt="${g}"` : '';
    return src ? `<img class="spr ${cl}${src === ic ? ' hd' : ''}" loading="lazy" alt="" src="${src}"${riserva} onerror="${ERRORE_IMG}">` : `<span class="spr ${cl}"></span>`;
  };

  function gruppiDifesa(tipi) {
    const gruppi = new Map();
    TIPI_EN.forEach((_, t) => {
      const m = efficacia(t, tipi);
      if (m === 1) return;
      if (!gruppi.has(m)) gruppi.set(m, []);
      gruppi.get(m).push(t);
    });
    return [4, 2, 0.5, 0.25, 0].filter((m) => gruppi.has(m))
      .map((m) => `<div class="deb"><b class="${m > 1 ? 'su' : 'giu'}">${multEt(m)}</b><span>${gruppi.get(m).map((t) => chipTipo(t)).join('')}</span></div>`).join('')
      || `<div class="smorto">${tr('debolezze')}</div>`;
  }

  function rigaMossa(id, { contro = null, attaccante = null, pp = null }) {
    const d = dati.mossa(id);
    const cat = d ? d.cat : 0;
    // abilità e strumenti (di chi la usa e di chi la riceve): tipo nuovo (Pelle Gelo...), potenza, immunità
    const qa = attaccante ? perMod(attaccante) : null, qd = contro ? perMod(contro) : null;
    const pe = attaccante ? potenzaEffettiva(id, attaccante, contro) : null;
    const potBase = pe && !pe.fisso && typeof pe.v === 'number' ? pe.v : d?.pot > 1 ? d.pot : 0;
    const mm = d && qa ? modMossa({ nome: nomeEn(id), tipo: d.tipo, cat, pot: potBase, secondario: haSecondario(d) }, qa, qd, efficacia) : null;
    if (mm && oss.inLotta && meteoOra()) {
      const mc = modCampoMossa({ nome: nomeEn(id), tipo: mm.tipo, cat, pot: potBase }, qa, meteoOra());
      if (mc.tipo !== mm.tipo) { mm.tipo = mc.tipo; if (qd) mm.eff = efficacia(mc.tipo, qd.tipi); }
      mm.x *= mc.x;
      mm.motivi.push(...mc.motivi);
    }
    const tipoM = mm ? mm.tipo : d?.tipo;
    const efTesto = etichetteEffetti(id, d);
    const mutatipo = !!(d && d.pot && attaccante && cat !== 0 && mutatipoPronto(attaccante));
    const stab = d && d.pot && attaccante && (mutatipo || tipiAttuali(attaccante).includes(tipoM));
    const titoloStab = stab ? (mm?.adattabilita ? `${tr('stab')} (${nomeAbilita(qa.abId)}: ${tr('stabAdatt')})` : tr('stab'))
      + (mutatipo ? ` (${nomeAbilita(abilitaDi(attaccante))}: ${tr('stabMutatipo')})` : '') : '';
    const eff = d && contro && cat !== 0 ? (mm?.eff ?? efficacia(tipoM, tipiAttuali(contro))) : null;
    const motiviMod = (mm?.motivi ?? []).map((m) => {
      const q = m.lato === 'att' ? qa : qd;
      return `${nomeMotivo(q, m.fonte)}${m.x === 'tipo' ? ` → ${tr('tipoMossa')} ${nomeTipo(tipoM, L())}` : m.x === 0 ? ` (${tr('immune')})` : ' ' + fmtX(m.x)}`;
    }).join(' · ');
    const xMod = mm && potBase && !pe?.fisso ? mm.x : 1;
    const descr = [dati.descrMossa?.(id), effettiHtml(id).replace(/<[^>]+>/g, '')].filter(Boolean).join(' — ');
    return `<div class="mv" title="${esc((tr('categorie')[cat] ?? '') + (descr ? ' — ' + descr : ''))}">
      ${ICONE_CAT[cat] ?? ICONE_CAT[0]}
      <span class="mv-cella${efTesto ? ' con-ef' : ''}">${lkMossa(id, `<span class="mv-nome" style="color:${COLORI[tipoM] ?? '#ddd'}"${tipoM !== d?.tipo ? ` title="${esc(motiviMod)}"` : ''}>${esc(nomeMossa(id))}</span>`)}${efTesto}</span>
      ${iconaEff(eff)}
      <span class="n">${pp ?? d?.pp ?? ''}</span>
      ${(() => {
        const conMod = xMod !== 1 ? Math.max(1, Math.floor(potBase * xMod + 1e-9)) : null;
        const righeMod = motiviMod ? `${potBase} → ${conMod ?? potBase}: ${motiviMod}` : '';
        if (!pe) {
          const t = [titoloStab, righeMod].filter(Boolean).join(' — ');
          return `<span class="n${stab ? ' stab' : ''}${righeMod ? ' calc' : ''}" title="${esc(t)}">${d?.pot > 1 ? conMod ?? d.pot : '—'}${segnoMod(xMod)}</span>`;
        }
        const titolo = [`${pe.fisso ? tr('danniFissi') : tr('potCalcolata')}${pe.nota ? ': ' + pe.nota : ''}`, titoloStab, righeMod].filter(Boolean).join(' — ');
        return `<span class="n calc${stab && !pe.fisso ? ' stab' : ''}" title="${esc(titolo)}">${pe.fisso ? '=' : ''}${conMod ?? pe.v}${segnoMod(xMod)}</span>`;
      })()}
      <span class="n">${d && d.prec && d.prec <= 100 ? d.prec : '—'}</span>
    </div>`;
  }
  /** Gli effetti aggiuntivi della mossa in breve (effettimosse.js), scritti come testo dopo il nome
   *  («Geloraggio: congela 10%, area»): niente se fa solo danno. Il dettaglio resta nel title. */
  function etichetteEffetti(id, d) {
    const ef = d ? effettiMossa(d, nomeEn(id), L() === 'it' ? 0 : 1) : [];
    return ef.length ? `<span class="mv-ef">${ef.map((e) => `<span class="ef ${e.c}" title="${esc(e.d)}">${esc(minuscolaEffetto(e.t))}</span>`).join(', ')}</span>` : '';
  }
  /** Gli effetti si leggono come una frase: «Congela 10%» → «congela 10%»; restano maiuscoli i tipi, le
   *  statistiche abbreviate (Att, Vel, A.Sp…), le sigle (KO, PS) e i nomi propri (Bora, Levitazione). */
  const MAIUSCOLE = new Set([...TIPI_IT, ...TIPI_EN, 'Att', 'Dif', 'Vel', 'Prec', 'Elus', 'Atk', 'Def', 'Spe', 'SpA', 'SpD', 'Acc', 'Eva',
    'Bora', 'Blizzard', 'Levitazione', 'Levitate']);
  const minuscolaEffetto = (t) => {
    const w = t.split(/[ /,(]/)[0];
    return /^\p{Lu}\p{Ll}/u.test(t) && !MAIUSCOLE.has(w) ? t[0].toLowerCase() + t.slice(1) : t;
  };
  const testaMosse = (n) => `<div class="mv mv-testa"><span class="mv-tit">${tr('mosse')} ${n}/4</span><span class="n">PP</span><span class="n">${tr('pot')}</span><span class="n">${tr('prec')}</span></div>`;
  const barraPs = (pct, p = null) => `<div class="hp"><span class="hp-et">${tr('ps')}</span><span class="barre"><i${p ? ` data-psv="${esc(idMon(p))}" data-reale="${p.ps}" data-max="${p.psMax}" data-f="b"` : ''} style="width:${pct}%;background:${coloreps(pct)}"></i></span></div>`;
  const coloreps = (pct) => (pct > 50 ? '#3fb862' : pct > 20 ? '#f2c94c' : '#e04848');

  /** Il riquadro di sinistra: sprite con i tipi sotto, e le righe di testo. */
  function riquadroId(p, righe) {
    const tipi = tipiAttuali(p);
    const cambiati = tipiCambiati(p);
    const n = dati.nazionale(p.specie);
    return `<div class="r-id">
      <div class="r-spr${oss.inLotta ? ' cliccabile' : ''}" ${oss.inLotta ? `data-scambia title="${esc(tr('scambia'))}"` : ''}>${sprite(p.specie, 'grande', p.forma)}</div>
      <div class="r-tipi${cambiati ? ' cambiati' : ''}" data-tipi title="${esc(cambiati ? `${tr('tipiCambiati')} (${tipiDi(formaDi(p)).map((t) => nomeTipo(t, L())).join('/')} →) — ${tr('tipiAiuto')}` : tr('tipiAiuto'))}">${tipi.map((t) => chipTipo(t, false)).join('')}</div>
      <div class="r-testo">
        <div class="r-nome">${lkMon(p.specie, esc(nomeDi(p.specie, p.forma)), p.forma)} ${lkMon(p.specie, `<span class="num">${n ? num3(n) : '#' + p.specie}</span>`, p.forma)}</div>
        ${righe}
      </div>
    </div>${st.tipiAperti ? `<div class="r-deb">${gruppiDifesa(tipi)}</div>` : ''}`;
  }

  /** Modifica in lotta di una statistica (i = indice in [PS, Att, Dif, AttSp, DifSp, Vel]): ▲2, ▼1... */
  function stadio(p, i) {
    const v = i > 0 ? p.stadi?.[i - 1] : 0;
    return v ? ` <small class="stadio ${v > 0 ? 'su' : 'giu'}">${v > 0 ? '+' : '−'}${Math.abs(v)} ${fmtMolt(molt(v))}</small>` : '';
  }
  // moltiplicatore delle modifiche in lotta: statistiche (2+n)/2 o 2/(2+n), precisione ed elusione (3+n)/3 o 3/(3+n)
  const molt = (n) => (n >= 0 ? (2 + n) / 2 : 2 / (2 - n));
  const moltPE = (n) => (n >= 0 ? (3 + n) / 3 : 3 / (3 - n));
  const fmtMolt = (x) => '×' + String(Math.round(x * 100) / 100).replace('.', L() === 'it' ? ',' : '.');
  /** Valore della statistica con la modifica in lotta (quello che usa il gioco). */
  const valoreInLotta = (p, i, v) => { const n = i > 0 ? p.stadi?.[i - 1] : 0; return n ? Math.floor(v * molt(n)) : v; };
  /** Precisione ed elusione modificate in lotta. */
  function precElus(p) {
    const [pr, el] = [p.stadi?.[5] ?? 0, p.stadi?.[6] ?? 0];
    const f = (et, v) => (v ? `<span class="${v > 0 ? 'su' : 'giu'}">${et} ${v > 0 ? '+' : '−'}${Math.abs(v)} (${fmtMolt(moltPE(v))})</span>` : '');
    return [f(tr('precisione'), pr), f(tr('elusione'), el)].filter(Boolean).join(' · ');
  }
  // ---- lettere degli IV come nel riassunto di BB2: S 31, A 24-30, B 16-23, C 8-15, D 0-7 (stima: il gioco non le
  // documenta; tornano con 31 = S, 26 = A, 4 e 2 = D)
  const gradoIv = (v) => (v >= 31 ? 'S' : v >= 24 ? 'A' : v >= 16 ? 'B' : v >= 8 ? 'C' : 'D');
  const letteraIv = (p, i) => {
    const v = p.iv?.length === 6 ? p.iv[i] : null;
    if (v == null) return '';
    const g = gradoIv(v);
    return `<i class="iv iv-${g}" title="IV ${v}">${g}</i>`;
  };
  const colonnaStat = (righe, tot) => `<div class="r-stat${righe.includes('class="iv ') ? ' con-iv' : ''}">${righe}<div class="st bst"><span>${tr('bst')}</span><b>${tot}</b></div></div>`;

  // ---------------------------------------------------------------- vista: il tuo Pokémon
  function vistaTuo() {
    const mia = oss.mia?.membri ?? [];
    if (!mia.length) return `<div class="vuoto">${esc(st.errore ?? tr('attesa'))}</div>`;
    const p = scelto(oss.mia, st.selMio, 'mio') ?? attivo(mia);
    const avv = oss.inLotta ? scelto(oss.avversaria, st.selAvv, 'avv') : null;
    const s = dati.specie(formaDi(p));
    const nat = natura(p.natura);
    const nomiStat = tr('stat');
    const stat = (p.stat ?? []).map((v, i) => {
      const piu = nat && nat[0] !== nat[1] && nat[0] === i, meno = nat && nat[0] !== nat[1] && nat[1] === i;
      const f = statFinale(p, i, v), ev = f.v;
      const titolo = (piu ? '+10% (natura)' : meno ? '−10% (natura)' : '') + (ev !== v ? ` ${v} → ${ev}` : '') + (f.motivi ? ` (${f.motivi})` : '');
      return `<div class="st${piu ? ' piu' : meno ? ' meno' : ''}" title="${esc(titolo.trim())}"><span>${nomiStat[i]}<sup>${piu ? '+' : meno ? '−' : ''}</sup>${stadio(p, i)}</span><b>${ev}${segnoMod(f.x)}${letteraIv(p, i)}</b></div>`;
    }).join('');
    const tot = s ? s.stat.reduce((a, b) => a + b, 0) : '?';
    const ab = abilitaDi(p);
    const esp = barraEsp(p, s?.crescita);
    const pctPs = p.psMax ? Math.round((100 * psDi(p)) / p.psMax) : 0;
    const righe = `
      <div>${tr('ps')}: ${spanPs(p, 'n')}${chipStato(p)}</div>
      <div>Lv.${p.livello}</div>
      ${barraPs(pctPs, p)}
      ${esp ? `<div class="hp esp" title="${esc(tr('esp'))}: −${esp.mancano}"><span class="hp-et">EXP</span><span class="barre"><i style="width:${esp.pct}%"></i></span></div>` : ''}
      ${ab != null ? `<div class="giallo">${lkAbilita(ab, esc(nomeAbilita(ab)))}${p.abilitaNascosta ? ` <small class="tag">${tr('nascosta')}</small>` : ''}</div>
        ${descrAbilita(ab) ? `<div class="ab-descr">${esc(descrAbilita(ab))}</div>` : ''}` : ''}
      ${rigaStrumento(p)}`;
    const mosse = p.mosse.map((id, i) => [id, p.pp[i]]).filter(([id]) => id);
    return `${filaInCampo(oss.mia, st.selMio, 'mio')}<div class="r">
      <div class="r-alto">
        <div class="r-sx">
          ${riquadroId(p, righe)}
          <div class="r-mezzo">
            <div>${tr('natura')}: ${lk('natura', p.natura, esc(nomeNatura(p.natura)))}${nat && nat[0] !== nat[1]
              ? ` <span class="su nat-eff">▲ ${tr('stat')[nat[0]]} +10%</span> <span class="giu nat-eff">▼ ${tr('stat')[nat[1]]} −10%</span>` : ''}</div>
            ${precElus(p) ? `<div>${precElus(p)}</div>` : ''}
            <div class="smorto">${tr('amicizia')} ${p.amicizia}</div>
          </div>
        </div>
        ${colonnaStat(stat, tot)}
      </div>
      ${rigaCampo('mio')}
      ${testaMosse(mosse.length)}
      <div class="r-mosse">${mosse.map(([id, pp]) => rigaMossa(id, { contro: avv, attaccante: p, pp })).join('')}</div>
      ${copertura(p)}
      ${piedeDifesa(tipiAttuali(p))}
    </div>`;
  }

  /** Copertura delle mosse d'attacco: quanti Pokémon colpisci x0 ... x4 (la migliore mossa per ognuno); clic su un
   *  gruppo per vedere i Pokémon. */
  function copertura(p, mosse = p.mosse, lato = 'mio') {
    const chiave = lato === 'avv' ? 'copApertaAvv' : 'copAperta';
    const q = perMod(p);
    const tipi = [...new Set(mosse.map((id) => [id, dati.mossa(id)]).filter(([, d]) => d && d.cat !== 0 && d.pot)
      .map(([id, d]) => modMossa({ nome: nomeEn(id), tipo: d.tipo, cat: d.cat, pot: d.pot }, q, null, efficacia).tipo))];
    if (!tipi.length) return '';
    const secchi = new Map([[0, []], [0.25, []], [0.5, []], [1, []], [2, []], [4, []]]);
    for (const i of elencoSpecie) {
      const migliore = Math.max(...tipi.map((t) => efficacia(t, tipiDi(i))));
      secchi.get(migliore)?.push(i);
    }
    const aperta = st[chiave] != null && secchi.has(+st[chiave]) ? +st[chiave] : null;
    const mons = aperta != null ? secchi.get(aperta) : [];
    return `<div class="r-piede"><span>${tr('copertura')}</span>
      ${[...secchi].map(([m, l]) => `<button type="button" data-cov="${m}" data-cov-lato="${lato}" class="cov${m >= 2 ? ' su' : m < 1 ? ' giu' : ''}${aperta === m ? ' aperta' : ''}" title="${esc(tr('vediPokemon'))}">${multEt(m)} <b>${l.length}</b></button>`).join('')}</div>
      ${aperta != null ? `<div class="cov-mons">${mons.length ? mons.map((i) => lkMon(i, `<span title="${esc(nomeSpecie(i))}">${sprite(i, 'mini')}</span>`, 0, 'cov-mon')).join('') : `<span class="smorto">—</span>`}</div>` : ''}`;
  }

  /** In fondo alla scheda dell'avversario (come la copertura per il tuo): le sue debolezze, poi resistenze e immunità. */
  function piedeDifesa(tipi) {
    const gruppi = [4, 2, 0.5, 0.25, 0].map((m) => [m, TIPI_EN.map((_, t) => t).filter((t) => efficacia(t, tipi) === m)]).filter(([, l]) => l.length);
    if (!gruppi.length) return '';
    return `<div class="r-piede deb-piede"><span>${tr('debolezzeT')}</span>
      ${gruppi.map(([m, l]) => `<span class="deb-gruppo"><b class="${m > 1 ? 'su' : 'giu'}">${multEt(m)}</b>${l.map((t) => chipTipo(t)).join('')}</span>`).join('')}</div>`;
  }

  /** Effetti di una mossa come frase colorata (da mettere nella descrizione): «+1 Attacco e +1 Precisione (a chi la usa)». */
  function effettiHtml(id) {
    const d = dati.mossa(+id);
    if (!d) return '';
    const parti = [];
    const mod = d.modifiche ?? [];
    for (const chi of [true, false]) {
      const gruppo = mod.filter((m) => m.aChiLaUsa === chi);
      if (!gruppo.length) continue;
      const voci = gruppo.map((m) => `<span class="${m.livelli > 0 ? 'su' : 'giu'}">${m.livelli > 0 ? '+' : '−'}${Math.abs(m.livelli)} ${esc(tr('statEff')[m.stat])}</span>`);
      const prob = gruppo.find((m) => m.prob && m.prob < 100)?.prob;
      parti.push(`${voci.join(` ${tr('e')} `)} <span class="smorto">(${chi ? tr('aChiLaUsa') : tr('alBersaglio')}${prob ? `, ${prob}% ${tr('probabilita')}` : ''})</span>`);
    }
    if (d.priorita) parti.push(`<span class="${d.priorita > 0 ? 'su' : 'giu'}">${tr('priorita')} ${d.priorita > 0 ? '+' : '−'}${Math.abs(d.priorita)}</span>`);
    if (d.assorbe > 0) parti.push(`<span class="su">${esc(tr('assorbe').replace('{n}', d.assorbe))}</span>`);
    if (d.assorbe < 0) parti.push(`<span class="giu">${esc(tr('contraccolpo').replace('{n}', -d.assorbe))}</span>`);
    if (d.tentennamento) parti.push(esc(tr('tentenna').replace('{n}', d.tentennamento)));
    return parti.join(' · ');
  }

  // ---- potenza effettiva delle mosse a potenza variabile (si riconoscono dal nome inglese della guida)
  const nomeEn = (id) => G?.dex?.moves?.[id]?.[0] ?? '';
  const pesoDi = (p) => (dati.pesiOk ? dati.specie(formaDi(p))?.peso ?? 0 : 0);
  const velDi = (p) => statFinale(p, 5, p.stat?.[5] ?? 0).v;
  const positivi = (p) => (p?.stadi ?? []).slice(0, 7).reduce((a, x) => a + Math.max(0, x), 0);
  const CASUALI = new Set(['Magnitude', 'Present', 'Psywave', 'Natural Gift', 'Fling', 'Beat Up', 'Trump Card', 'Spit Up']);
  /**
   * @returns {{v: number|string, fisso?: boolean, nota: string}|null} null se la mossa ha potenza fissa
   */
  function potenzaEffettiva(id, att, dif) {
    const n = nomeEn(id);
    const base = dati.mossa(id)?.pot ?? 0;
    const serveAvv = null;     // dipende dall'avversario: fuori lotta resta «—»
    const pct = (p) => (p && p.psMax ? p.ps / p.psMax : 0);
    switch (n) {
      case 'Heavy Slam': case 'Heat Crash': {
        if (!dif || !pesoDi(att) || !pesoDi(dif)) return serveAvv;
        const r = pesoDi(att) / pesoDi(dif);
        return { v: r >= 5 ? 120 : r >= 4 ? 100 : r >= 3 ? 80 : r >= 2 ? 60 : 40, nota: `${pesoDi(att) / 10} kg / ${pesoDi(dif) / 10} kg` };
      }
      case 'Low Kick': case 'Grass Knot': {
        if (!dif || !pesoDi(dif)) return serveAvv;
        const kg = pesoDi(dif) / 10;
        return { v: kg < 10 ? 20 : kg < 25 ? 40 : kg < 50 ? 60 : kg < 100 ? 80 : kg < 200 ? 100 : 120, nota: `${kg} kg` };
      }
      case 'Gyro Ball':
        if (!dif || !velDi(att)) return serveAvv;
        return { v: Math.min(150, Math.floor((25 * velDi(dif)) / velDi(att)) + 1), nota: `${tr('stat')[5]} ${velDi(att)} / ${velDi(dif)}` };
      case 'Electro Ball': {
        if (!dif || !velDi(dif)) return serveAvv;
        const r = velDi(att) / velDi(dif);
        return { v: r >= 4 ? 150 : r >= 3 ? 120 : r >= 2 ? 80 : r >= 1 ? 60 : 40, nota: `${tr('stat')[5]} ${velDi(att)} / ${velDi(dif)}` };
      }
      case 'Eruption': case 'Water Spout': case 'Dragon Energy':
        return { v: Math.max(1, Math.floor(150 * pct(att))), nota: `${tr('ps')} ${att.ps}/${att.psMax}` };
      case 'Reversal': case 'Flail': {
        const x = Math.floor((48 * att.ps) / Math.max(1, att.psMax));
        return { v: x <= 1 ? 200 : x <= 4 ? 150 : x <= 9 ? 100 : x <= 16 ? 80 : x <= 32 ? 40 : 20, nota: `${tr('ps')} ${att.ps}/${att.psMax}` };
      }
      case 'Crush Grip': case 'Wring Out':
        if (!dif) return serveAvv;
        return { v: Math.max(1, Math.floor(120 * pct(dif))), nota: `${tr('ps')} ${Math.round(100 * pct(dif))}%` };
      case 'Hard Press':
        if (!dif) return serveAvv;
        return { v: Math.max(1, Math.floor(100 * pct(dif))), nota: `${tr('ps')} ${Math.round(100 * pct(dif))}%` };
      case 'Return': return { v: Math.max(1, Math.floor((att.amicizia * 10) / 25)), nota: `${tr('amicizia')} ${att.amicizia}` };
      case 'Frustration': return { v: Math.max(1, Math.floor(((255 - att.amicizia) * 10) / 25)), nota: `${tr('amicizia')} ${att.amicizia}` };
      case 'Stored Power': case 'Power Trip': return { v: 20 + 20 * positivi(att), nota: `+${positivi(att)}` };
      case 'Punishment': return dif ? { v: Math.min(200, 60 + 20 * positivi(dif)), nota: `+${positivi(dif)}` } : serveAvv;
      case 'Acrobatics': return { v: att.strumento ? base : base * 2, nota: att.strumento ? tr('strumento') : tr('nessuno') };
      case 'Facade': return { v: att.stato ? base * 2 : base, nota: '' };
      case 'Hex': return dif ? { v: dif.stato ? base * 2 : base, nota: '' } : serveAvv;
      case 'Brine': return dif ? { v: pct(dif) <= 0.5 ? base * 2 : base, nota: `${tr('ps')} ${Math.round(100 * pct(dif))}%` } : serveAvv;
      // danni fissi (in PS)
      case 'Seismic Toss': case 'Night Shade': return { v: att.livello, fisso: true, nota: tr('danniFissi') };
      case 'Dragon Rage': return { v: 40, fisso: true, nota: tr('danniFissi') };
      case 'Sonic Boom': return { v: 20, fisso: true, nota: tr('danniFissi') };
      case 'Super Fang': case 'Ruination': case "Nature's Madness":
        return dif ? { v: Math.max(1, Math.floor(dif.ps / 2)), fisso: true, nota: tr('danniFissi') } : serveAvv;
      case 'Endeavor': return dif ? { v: Math.max(0, dif.ps - att.ps), fisso: true, nota: tr('danniFissi') } : serveAvv;
      default:
        return CASUALI.has(n) ? { v: '~', nota: tr('variabile') } : null;
    }
  }

  // ---------------------------------------------------------------- vista: l'avversario
  // ---- dove sei: nome del luogo (ROM, nella sua lingua) -> luogo della mappa (nomi inglesi della guida)
  let indiceMappa = null, indiceDi = null;
  function luogoSullaMappa(nome, numero) {
    if (!G || !nome) return null;
    if (indiceDi !== G || !indiceMappa) {
      indiceDi = G;
      indiceMappa = new Map();
      for (const [k, reg] of guida.luoghiSulleMappe()) {
        const senza = k.replace(/\s*\(.*\)$/, '');
        for (const x of new Set([k, senza, N.tr(k, 'it'), N.tr(k, 'en'), N.tr(senza, 'it')])) {
          const n = normaLuogo(x);
          if (!indiceMappa.has(n)) indiceMappa.set(n, []);
          indiceMappa.get(n).push([k, reg]);
        }
      }
    }
    const c = indiceMappa.get(normaLuogo(nome)) ?? [];
    // stesso nome in Unima e a Johto (Via Vittoria): le zone aggiunte dalla hack (numeri alti) sono di Johto
    return (numero > 615 ? c.find(([, r]) => r === 'johto') : c.find(([, r]) => r === 'unima')) ?? c[0] ?? null;
  }
  /** Fuori lotta, al posto dell'avversario: la mappa (Unima o Johto) con i luoghi cliccabili. */
  function vistaPosizione() {
    if (!G) return `<div class="vuoto">${tr(modo !== 'bw2' ? 'nessunaLotta' : 'guidaAssente')}</div>`;
    const reg = st.regioneMappa === 'johto' ? 'johto' : 'unima';
    const bottone = (r, et) => `<button type="button" class="g-chip${reg === r ? ' g-on' : ''}" data-regione="${r}" aria-pressed="${reg === r}">${et}</button>`;
    return `<div class="dove-sei">
      <div class="mappa-regioni">${bottone('unima', L() === 'it' ? 'Unima' : 'Unova')}${bottone('johto', 'Johto')}</div>
      ${guida.mappaQui(ctx, null, reg)}
    </div>`;
  }

  function vistaAvv() {
    const membri = oss.inLotta ? oss.avversaria?.membri ?? [] : [];
    const p = oss.inLotta ? scelto(oss.avversaria, st.selAvv, 'avv') : null;
    if (!p) return vistaPosizione();
    const mio = scelto(oss.mia, st.selMio);
    const s = dati.specie(formaDi(p));
    const a = appunti[p.specie] ?? {};
    const segni = a.segni ?? {};
    // statistiche vere (dalla lotta) o, se nascoste, le caselle +/− per le tue ipotesi; le modifiche si vedono sempre
    const vedi = !nascondiMosse && p.stat?.length === 6;
    const natS = natura(p.natura);
    const stat = tr('stat').map((n, i) => {
      if (vedi) {
        const v = p.stat[i], f = statFinale(p, i, v), ev = f.v;
        const piu = natS && natS[0] !== natS[1] && natS[0] === i, meno = natS && natS[0] !== natS[1] && natS[1] === i;
        const titolo = (piu ? '+10% (natura)' : meno ? '−10% (natura)' : '') + (ev !== v ? ` ${v} → ${ev}` : '') + (f.motivi ? ` (${f.motivi})` : '');
        return `<div class="st${piu ? ' piu' : meno ? ' meno' : ''}"${titolo ? ` title="${esc(titolo.trim())}"` : ''}><span>${n}<sup>${piu ? '+' : meno ? '−' : ''}</sup>${stadio(p, i)}</span><b>${ev}${segnoMod(f.x)}${letteraIv(p, i)}</b></div>`;
      }
      const m = segni[i] ?? '';
      return `<div class="st"><span>${n}${stadio(p, i)}</span><button type="button" class="casella${m === '+' ? ' piu' : m === '-' ? ' meno' : ''}" data-segno="${p.specie}:${i}" title="${esc(tr('segni'))}">${m === '-' ? '−' : m}</button></div>`;
    }).join('');
    const tot = s ? s.stat.reduce((x, y) => x + y, 0) : '?';
    const ab = abilitaDi(p);
    const pctPs = Math.round((100 * psDi(p)) / Math.max(1, p.psMax));
    const righe = `
      <div>Lv.${p.livello}</div>
      <div>${tr('ps')}: ${vedi ? `${spanPs(p, 'n')} · ` : ''}${spanPs(p, 'p')}${chipStato(p)}</div>
      ${barraPs(pctPs, p)}
      ${ab != null ? `<div class="giallo">${lkAbilita(ab, esc(nomeAbilita(ab)))}</div>${descrAbilita(ab) ? `<div class="ab-descr">${esc(descrAbilita(ab))}</div>` : ''}` : ''}
      ${nascondiMosse ? `<div class="smorto">${tr('strumentoNascosto')}</div>`
        : rigaStrumento(p)}`;
    // natura (nascosta con l'occhio, come strumento e mosse: nel gioco non si vede)
    const natA = natura(p.natura);
    const natAvv = p.natura == null || p.natura < 0 || p.natura > 24 ? ''
      : nascondiMosse ? `<div class="smorto">${tr('natura')}: ???</div>`
        : `<div>${tr('natura')}: ${lk('natura', p.natura, esc(nomeNatura(p.natura)))}${natA && natA[0] !== natA[1]
          ? ` <span class="su nat-eff">▲ ${tr('stat')[natA[0]]} +10%</span> <span class="giu nat-eff">▼ ${tr('stat')[natA[1]]} −10%</span>` : ''}</div>`;
    const tutte = p.mosse.filter(Boolean);
    const usate = viste.get(idMon(p))?.usate ?? new Set();
    const mosse = nascondiMosse ? tutte.filter((m) => usate.has(m)) : tutte;
    const coperte = tutte.length - mosse.length;
    const rigaCoperta = `<div class="mv mv-coperta" title="${esc(tr('mossaNascosta'))}"><span class="cat"></span><span class="mv-nome">???</span><span class="eff"></span><span class="n">—</span><span class="n">—</span><span class="n">—</span></div>`;
    return `${filaInCampo(oss.avversaria, st.selAvv, 'avv')}<div class="r avv">
      <div class="r-alto">
        <div class="r-sx">
          ${riquadroId(p, righe)}
          <div class="r-mezzo">
            ${natAvv}
            ${precElus(p) ? `<div>${precElus(p)}</div>` : ''}
            <div class="palle">${membri.map((x) => lkMon(x.specie, `<span class="ball${psDi(x) === 0 ? ' ko' : ''}${x === p ? ' qui' : ''}" title="${esc(nomeDi(x.specie, x.forma))}"></span>`, x.forma)).join('')}</div>
          </div>
        </div>
        ${colonnaStat(stat, tot)}
      </div>
      ${rigaCampo('avv')}
      <div class="mv mv-testa"><span class="mv-tit">${tr('mosse')} ${mosse.length}/${tutte.length}
        <button type="button" class="nascondi${nascondiMosse ? ' attivo' : ''}" data-nascondi title="${esc(nascondiMosse ? tr('mostraTutte') : tr('nascondi'))}" aria-pressed="${nascondiMosse}">${occhio(!nascondiMosse)}</button></span>
        <span class="n">PP</span><span class="n">${tr('pot')}</span><span class="n">${tr('prec')}</span></div>
      <div class="r-mosse">${mosse.map((id) => rigaMossa(id, { contro: mio, attaccante: p })).join('')}${rigaCoperta.repeat(coperte)}</div>
      ${copertura(p, mosse, 'avv')}
      ${piedeDifesa(tipiAttuali(p))}
    </div>`;
  }

  // ---------------------------------------------------------------- GUIDA: le pagine tipo wiki
  const ctx = {
    get G() { return G; },
    lang: L,
    t: (it, en) => (L() === 'it' ? it : en),
    tr: (en) => N.tr(en, L()),
    esc,
    link: (tipo, id, html) => lk(tipo, id, html),
    img: (file) => `${IMG_GUIDA}${file}`,
    chipTipo: (t) => chipTipo(t),
    /** icona nitida di un Pokémon della guida (null se non c'è: si usa quella della guida) */
    icona: (k, cls = 'g-ic') => {
      const a = iconaHd(k);
      if (!a) return null;
      const g = spriteGuida(k);
      return `<img class="g-spr ${cls} g-hd-ic" loading="lazy" alt="" src="${a}"${g ? ` data-alt="${g}"` : ''} onerror="${ERRORE_IMG}">`;
    },
    /** sprite grande (96x96) di un Pokémon della guida, anche delle forme, con l'icona come riserva */
    spriteGrande: (k) => {
      const a = spriteAlta(k);
      if (!a) return null;
      const g = spriteGuida(k);
      return `<img class="g-spr g-hd" loading="lazy" alt="" src="${a}"${g ? ` data-alt="${g}"` : ''} onerror="${ERRORE_IMG}">`;
    },
    /** descrizione della mossa dai testi della ROM (nella lingua della ROM) */
    descrMossa: (id) => dati.descrMossa?.(+id) ?? '',
    /** effetti della mossa come frase colorata (dai dati della ROM) */
    effettiHtml: (id) => effettiHtml(id),
    /** debolezze e resistenze di una combinazione di tipi (righe ×4, ×2, ×½, ×¼, ×0) */
    difesa: (tipi) => gruppiDifesa(tipi),
    /** dove si trovano le MT nel gioco originale (data/mt.json) */
    mtOriginali: extra.mt ?? {},
  };

  const testaPagina = (titolo) => `<div class="w-barra"><button type="button" data-indietro>${tr('indietro')}</button><span class="w-titolo">${esc(titolo)}</span>
    <button type="button" data-casa title="${esc(tr('guida'))}">⌂</button></div>`;

  function pagina(tipo, id) {
    if (tipo === 'strumento') return paginaStrumento(id);
    if (tipo === 'sez' && id === 'tipi') return paginaTabellaTipi();
    if (tipo === 'sez' && id === 'nature') return paginaTabellaNature();
    if (tipo === 'natura') return paginaNatura(id);
    if (tipo === 'tipo') return paginaTipo(+id);
    if (tipo === 'pokemon' && String(id).startsWith('rom:')) return paginaMonRom(+String(id).slice(4));
    if (G) { const p = guida.pagina(tipo, id, ctx); if (p) return p; }
    // senza guida: le pagine che si possono fare con i soli dati della ROM
    if (tipo === 'pokemon') { const i = parseInt(id, 10); return dati.specie(i) ? paginaMonRom(i) : null; }
    if (tipo === 'mossa') return paginaMossaRom(+id);
    if (tipo === 'abilita') return { titolo: nomeAbilita(+id), html: `<div class="r w-pad"><div class="giallo">${esc(nomeAbilita(+id))}</div><p class="smorto">${tr('guidaAssente')}</p></div>` };
    if (tipo === 'sez' && id === 'pokedex') return paginaDexRom();
    return null;
  }

  // indice per la ricerca, nella lingua scelta
  let indice = null, indiceLingua = null;
  function costruisciIndice() {
    if (indice && indiceLingua === L()) return indice;
    const v = [];
    if (G) {
      for (const m of G.dex.mons) v.push({ t: N.tr(m.n, L()), tipo: 'pokemon', id: m.k, et: tr('pokemon'), img: m.i ? `${IMG_GUIDA}${m.i}` : null });
      for (const id of Object.keys(G.dex.moves)) v.push({ t: nomeMossa(+id), tipo: 'mossa', id, et: tr('mossaT') });
      for (const id of Object.keys(G.dex.abilities)) v.push({ t: nomeAbilita(+id), tipo: 'abilita', id, et: tr('abilitaS') });
      for (const l of G.selvatici ?? []) v.push({ t: N.tr(l.n, L()), tipo: 'luogo', id: slug(l.n), et: tr('luogo') });
    } else {
      for (const i of elencoSpecie) v.push({ t: nomeSpecie(i), tipo: 'pokemon', id: chiaveMon(i), et: tr('pokemon') });
      for (let id = 1; id < dati.nomi.mosse.length; id++) if (dati.nomi.mosse[id]) v.push({ t: nomeMossa(id), tipo: 'mossa', id, et: tr('mossaT') });
    }
    for (let id = 1; id < 640; id++) { const n = nomeStrumento(id); if (n && !n.startsWith('#') && n !== '???') v.push({ t: n, tipo: 'strumento', id, et: tr('strumento') }); }
    for (let n = 0; n < 25; n++) v.push({ t: nomeNatura(n), tipo: 'natura', id: n, et: tr('natura') });
    TIPI_EN.forEach((_, t) => v.push({ t: nomeTipo(t, L()), tipo: 'tipo', id: t, et: tr('tipo') }));
    for (const x of v) x.q = norma(x.t);
    indice = v; indiceLingua = L();
    return v;
  }
  const slug = (s) => String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  function risultati() {
    const q = norma(st.cerca.trim());
    if (!q) return '';
    const v = costruisciIndice().filter((x) => x.q.includes(q))
      .sort((a, b) => (a.q.startsWith(q) ? 0 : 1) - (b.q.startsWith(q) ? 0 : 1) || a.t.length - b.t.length).slice(0, 60);
    return v.length ? v.map((x) => lk(x.tipo, x.id, `${x.img ? `<img class="spr mini" loading="lazy" alt="" src="${x.img}">` : '<span class="spr mini"></span>'}<span class="w-ris-nome">${esc(x.t)}</span><span class="smorto">${esc(x.et)}</span>`, 'w-ris')).join('')
      : `<div class="smorto w-pad">${tr('nessunRisultato')}</div>`;
  }

  function paginaCasa() {
    const sezioni = [...(G ? guida.SEZIONI : [{ id: 'pokedex', it: 'Pokédex', en: 'Pokédex' }]), { id: 'tipi', it: 'Tabella dei tipi', en: 'Type chart' }, { id: 'nature', it: 'Nature', en: 'Natures' }]
      .map((s) => lk('sez', s.id, esc(L() === 'it' ? s.it : s.en), 'w-sez')).join('');
    return `<div class="r">
      <div class="mv mv-testa"><span class="mv-tit">${tr('sezioni')}</span></div>
      <div class="w-sezioni">${sezioni}</div>
      ${G ? '' : `<div class="smorto w-pad">${tr('guidaAssente')}</div>`}
    </div>`;
  }

  function paginaStrumento(chiave) {
    const s = N.infoStrumento(chiave, L());
    const miei = (oss.mia?.membri ?? []).filter((p) => s.id != null && p.strumento === s.id);
    // dove compare nella guida: strumenti chiave e MT, e chi lo tiene tra gli allenatori
    const dove = [];
    for (const sez of [...(G?.varie?.strumenti ?? []), ...(G?.varie?.mt ?? [])]) {
      for (const g of sez.g ?? []) for (const r of g.r ?? []) if (r.n && norma(r.n) === norma(s.nomeEn)) dove.push(`${esc(N.tr(sez.h, L()))}: ${esc(r.w ?? '')}`);
    }
    return {
      titolo: s.nome,
      html: `<div class="r"><div class="w-testa">${s.icona ? `<img class="spr w-icona" alt="" src="${s.icona}" onerror="this.style.visibility='hidden'">` : ''}
        <div><div class="r-nome giallo">${esc(s.nome)}</div>${s.altroNome && s.altroNome !== s.nome ? `<div class="smorto">${esc(s.altroNome)}</div>` : ''}</div></div>
        ${s.descr ? `<div class="w-pad">${esc(s.descr)}</div>` : ''}
        ${miei.length ? `<div class="mv mv-testa"><span class="mv-tit">${tr('tieni')}</span></div><div class="w-pad">${miei.map((p) => lkMon(p.specie, esc(nomeDi(p.specie, p.forma)), p.forma)).join(', ')}</div>` : ''}
        ${dove.length ? `<div class="mv mv-testa"><span class="mv-tit">${tr('nellaGuida')}</span></div><div class="w-pad">${dove.map((d) => `<div>${d}</div>`).join('')}</div>` : ''}
      </div>`,
    };
  }

  /** Tabella dei tipi: righe = tipo della mossa, colonne = tipo del Pokémon (stessa disposizione della tabella classica). */
  function paginaTabellaTipi() {
    // ordine classico: Normale, Fuoco, Acqua, Elettro, Erba, Ghiaccio, Lotta, Veleno, Terra, Volante, Psico, Coleottero,
    // Roccia, Spettro, Drago, Buio, Acciaio, Folletto (gli indici sono quelli dei giochi)
    const ORD = [0, 9, 10, 12, 11, 14, 1, 3, 4, 2, 13, 6, 5, 7, 15, 16, 8, 17];
    const SIGLE = {
      it: ['NORM', 'LOTTA', 'VOLAN', 'VELENO', 'TERRA', 'ROCCIA', 'COLEOT', 'SP.TRO', 'ACC.IO', 'FUOCO', 'ACQUA', 'ERBA', 'ELETTR', 'PSICO', 'GHIACC', 'DRAGO', 'BUIO', 'FOLLET'],
      en: ['NOR', 'FIG', 'FLY', 'POI', 'GRO', 'ROC', 'BUG', 'GHO', 'STE', 'FIR', 'WAT', 'GRA', 'ELE', 'PSY', 'ICE', 'DRA', 'DAR', 'FAI'],
    };
    const sigla = (t) => SIGLE[L() === 'it' ? 'it' : 'en'][t];
    const testa = (t, cl) => lk('tipo', t, `<span class="tt-tipo ${cl}" style="--c:${COLORI[t]}" title="${esc(nomeTipo(t, L()))}">${esc(sigla(t))}</span>`, 'tt-link');
    const cella = (m) => (m === 2 ? '<span class="tt-v tt-2">×2</span>' : m === 0.5 ? '<span class="tt-v tt-h">½</span>' : m === 0 ? '<span class="tt-v tt-0">×0</span>' : '');
    const righe = ORD.map((a) => `<tr><th class="tt-riga">${testa(a, 'tt-r')}</th>${ORD.map((d) => `<td>${cella(efficacia(a, [d]))}</td>`).join('')}</tr>`).join('');
    const leg = (cl, v, it, en) => `<div class="tt-leg"><span class="tt-v ${cl}">${v}</span><span>${esc(L() === 'it' ? it : en)}</span></div>`;
    return {
      titolo: L() === 'it' ? 'Tabella dei tipi' : 'Type chart',
      html: `<div class="r tt-pagina">
        <div class="tt-legenda">
          ${leg('tt-2', '×2', 'Mossa superefficace (Pokémon debole a quel tipo)', 'Super effective (the Pokémon is weak to it)')}
          ${leg('tt-h', '½', 'Mossa non molto efficace (Pokémon resistente)', 'Not very effective (the Pokémon resists it)')}
          ${leg('tt-0', '×0', 'Mossa inefficace (Pokémon immune)', 'No effect (the Pokémon is immune)')}
        </div>
        <div class="tt-scorri"><table class="tt">
          <thead>
            <tr><th class="tt-angolo" rowspan="2">${esc(L() === 'it' ? 'Mossa ↓ · Pokémon →' : 'Move ↓ · Pokémon →')}</th>
              <th class="tt-asse" colspan="${ORD.length}">${esc(L() === 'it' ? 'Tipo del Pokémon' : 'Pokémon type')}</th></tr>
            <tr>${ORD.map((d) => `<th class="tt-col">${testa(d, 'tt-c')}</th>`).join('')}</tr>
          </thead>
          <tbody>${righe}</tbody>
        </table></div>
        <p class="smorto tt-nota">${esc(L() === 'it' ? 'Righe: tipo della mossa. Colonne: tipo del Pokémon che la riceve. Clic su un tipo per la sua pagina.' : 'Rows: move type. Columns: type of the Pokémon hit. Click a type for its page.')}</p>
      </div>`,
    };
  }

  /** Tutte le nature: cosa aumentano (×1,1) e cosa diminuiscono (×0,9), le neutre in fondo. */
  function paginaTabellaNature() {
    const lunghe = tr('statLunghe');
    const ordine = [...Array(25).keys()].sort((a, b) => {
      const [sa, ga] = natura(a), [sb, gb] = natura(b);
      return (sa === ga) - (sb === gb) || sa - sb || ga - gb;
    });
    const righe = ordine.map((n) => {
      const [su, giu] = natura(n);
      const neutra = su === giu;
      return `<tr><td>${lk('natura', n, esc(nomeNatura(n)))}</td>
        <td class="su">${neutra ? '' : `▲ ${esc(lunghe[su])}`}</td><td class="giu">${neutra ? `<span class="smorto">${tr('neutraCorta')}</span>` : `▼ ${esc(lunghe[giu])}`}</td></tr>`;
    }).join('');
    return {
      titolo: tr('nature'),
      html: `<div class="r"><div class="mv mv-testa"><span class="mv-tit">${tr('nature')}</span></div>
        <div class="w-pad"><table class="tab-nature"><tr><th>${tr('natura')}</th><th>${tr('aumenta')} ×1,1</th><th>${tr('diminuisce')} ×0,9</th></tr>${righe}</table></div></div>`,
    };
  }

  function paginaNatura(chiave) {
    const n = N.indiceNatura(chiave);
    if (n < 0 || n > 24) return null;
    const [su, giu] = natura(n);
    const lunghe = tr('statLunghe');
    const griglia = [0, 1, 2, 3, 4].map((r) => `<div class="w-nat-riga">${[0, 1, 2, 3, 4].map((c) => {
      const k = r * 5 + c;
      return lk('natura', k, esc(nomeNatura(k)), k === n ? 'w-nat attiva' : 'w-nat');
    }).join('')}</div>`).join('');
    return {
      titolo: nomeNatura(n),
      html: `<div class="r"><div class="w-pad"><div class="r-nome giallo">${esc(nomeNatura(n))}</div>
        ${su === giu ? `<div class="smorto">${tr('neutra')}</div>` : `<div class="su">▲ ${tr('aumenta')}: ${lunghe[su]} ×1,1</div><div class="giu">▼ ${tr('diminuisce')}: ${lunghe[giu]} ×0,9</div>`}</div>
        <div class="mv mv-testa"><span class="mv-tit">${tr('tutteNature')}</span></div>
        <div class="w-pad w-nature"><div class="smorto w-nat-nota">↓ ${tr('aumenta')} · → ${tr('diminuisce')}: ${[1, 2, 5, 3, 4].map((i) => tr('stat')[i]).join(' / ')}</div>${griglia}</div></div>`,
    };
  }

  function paginaTipo(t) {
    if (!(t >= 0 && t < TIPI_EN.length)) return null;
    const gruppo = (f) => TIPI_EN.map((_, d) => d).filter(f);
    const riga = (et, lista, cl) => (lista.length ? `<div class="deb"><b class="${cl}">${et}</b><span>${lista.map((x) => chipTipo(x)).join('')}</span></div>` : '');
    const att = riga('×2', gruppo((d) => efficacia(t, [d]) === 2), 'su') + riga('×½', gruppo((d) => efficacia(t, [d]) === 0.5), 'giu') + riga('×0', gruppo((d) => efficacia(t, [d]) === 0), 'giu');
    const dif = riga('×2', gruppo((a) => efficacia(a, [t]) === 2), 'giu') + riga('×½', gruppo((a) => efficacia(a, [t]) === 0.5), 'su') + riga('×0', gruppo((a) => efficacia(a, [t]) === 0), 'su');
    const mons = G
      ? G.dex.mons.filter((m) => m.t.includes(t)).map((m) => lk('pokemon', m.k, `${m.i ? `<img class="spr mini" loading="lazy" alt="" src="${IMG_GUIDA}${m.i}">` : ''}${esc(N.tr(m.n, L()))}`, 'w-mon'))
      : elencoSpecie.filter((i) => tipiDi(i).includes(t)).map((i) => lkMon(i, `${sprite(i, 'mini')}${esc(nomeSpecie(i))}`, 0, 'w-mon'));
    // tutte le mosse del tipo (dati della ROM), divise per categoria: fisiche e speciali dalla più forte, poi quelle di stato
    const mosse = [];
    for (let id = 1; id < dati.nomi.mosse.length; id++) {
      const n = dati.nomi.mosse[id];
      const dm = n && !/^-+$/.test(n.trim()) ? dati.mossa(id) : null;
      if (dm && dm.tipo === t) mosse.push({ id, dm, n });
    }
    const perCat = [1, 2, 0].map((c) => {
      const l = mosse.filter((x) => x.dm.cat === c).sort((a, b) => (b.dm.pot > 1 ? b.dm.pot : 0) - (a.dm.pot > 1 ? a.dm.pot : 0) || a.n.localeCompare(b.n));
      return l.length ? `<div class="mv mv-testa"><span class="mv-tit">${tr('mosse')} · ${tr('categorie')[c]} (${l.length})</span><span class="n">PP</span><span class="n">${tr('pot')}</span><span class="n">${tr('prec')}</span></div>
        <div class="r-mosse">${l.map((x) => rigaMossa(x.id, {})).join('')}</div>` : '';
    }).join('');
    return {
      titolo: nomeTipo(t, L()),
      html: `<div class="r"><div class="w-pad">${chipTipo(t, false)}</div>
        <div class="mv mv-testa"><span class="mv-tit">${tr('attacco')}</span></div><div class="r-deb">${att}</div>
        <div class="mv mv-testa"><span class="mv-tit">${tr('difesa')}</span></div><div class="r-deb">${dif}</div>
        ${perCat}
        <div class="mv mv-testa"><span class="mv-tit">${tr('pokemonTipo')} (${mons.length})</span></div><div class="w-mons">${mons.join('')}</div></div>`,
    };
  }

  function paginaMonRom(i) {
    const s = dati.specie(i);
    if (!s) return null;
    const n = dati.nazionale(i);
    const nomiStat = tr('stat');
    const tot = s.stat.reduce((a, b) => a + b, 0);
    const abil = [...new Set(s.abilita.filter(Boolean))].map((a) => `<div class="giallo">${lkAbilita(a, esc(nomeAbilita(a)))}${a === s.abilita[2] && a !== s.abilita[0] && a !== s.abilita[1] ? ` <small class="tag">${tr('nascosta')}</small>` : ''}</div>`).join('');
    return {
      titolo: nomeSpecie(i),
      html: `<div class="r"><div class="r-alto">
        <div class="r-sx"><div class="r-id">
          <div class="r-spr">${sprite(i, 'grande')}</div>
          <div class="r-tipi">${s.tipi.map((t) => chipTipo(t)).join('')}</div>
          <div class="r-testo"><div class="r-nome">${esc(nomeSpecie(i))} <span class="smorto">${n ? num3(n) : ''}</span></div>${abil}</div>
        </div></div>
        ${colonnaStat(s.stat.map((v, k) => `<div class="st"><span>${nomiStat[k]}</span><b>${v}</b></div>`).join(''), tot)}
      </div>
      <div class="mv mv-testa"><span class="mv-tit">${tr('debRes')}</span></div>
      <div class="r-deb">${gruppiDifesa(s.tipi)}</div></div>`,
    };
  }

  function paginaMossaRom(id) {
    const d = dati.mossa(id);
    if (!d) return null;
    return {
      titolo: nomeMossa(id),
      html: `<div class="r w-pad"><div class="r-nome" style="color:${COLORI[d.tipo]}">${esc(nomeMossa(id))}</div>
        <div>${tr('tipo')}: ${chipTipo(d.tipo)}</div><div>${tr('categoria')}: ${tr('categorie')[d.cat] ?? '?'}</div>
        <div>${tr('potenza')}: ${d.pot > 1 ? d.pot : '—'} · ${tr('precisione')}: ${d.prec && d.prec <= 100 ? d.prec : '—'} · PP ${d.pp}</div>
        ${dati.descrMossa?.(id) ? `<p>${esc(dati.descrMossa(id))}</p>` : ''}
        <p class="smorto">${tr('guidaAssente')}</p></div>`,
    };
  }

  function paginaDexRom() {
    return {
      titolo: 'Pokédex',
      html: `<div class="r w-mons">${elencoSpecie.map((i) => { const n = dati.nazionale(i); return lkMon(i, `<span class="smorto">${n ? num3(n) : '—'}</span>${sprite(i, 'mini')}${esc(nomeSpecie(i))}`, 0, 'w-mon'); }).join('')}</div>`,
    };
  }

  // ---------------------------------------------------------------- disegno ed eventi
  // Schermi larghi: in alto ricerca e sezioni della guida, sotto il tuo Pokémon a sinistra e l'avversario a destra,
  // e sotto ancora (a tutta larghezza) la pagina della guida aperta. Stretti: la guida è una scheda come le altre.
  // Le pagine della guida restano in memoria mentre navighi: tornando indietro si ritrova la pagina com'era.
  el.innerHTML = `<div class="trk">
    <div class="trk-sezioni"></div>
    <div class="trk-sx">
      <nav class="trk-schede">
        <button type="button" data-scheda="tuo"></button>
        <button type="button" data-scheda="avv" class="solo-lotta"></button>
        <button type="button" data-scheda="guida"></button>
      </nav>
      <div class="trk-corpo"></div>
    </div>
    <div class="trk-dx"></div>
    <div class="trk-avv"><div class="trk-schede"><button type="button" class="attiva" data-avv-testa></button></div><div class="trk-avv-corpo"></div></div>
  </div>`;
  const corpo = el.querySelector('.trk-corpo');
  const pannello = el.querySelector('.trk-dx');
  const radice = el.querySelector('.trk');
  const corpoAvv = el.querySelector('.trk-avv-corpo');
  const sezioni = el.querySelector('.trk-sezioni');
  const LARGO_AFFIANCATA = 1100;   // da qui in su: sezioni in alto, tuo Pokémon e avversario affiancati
  const LARGO_DIVISO = 700;        // da qui in su (larghezza della guida) il Pokédex ha l'elenco di lato
  let affiancata = false;
  let tre = false;
  let ultimaFirmaAvv = '';
  let casa = null;                 // la pagina iniziale della guida (in memoria come le altre)

  function misura() {
    const a = el.clientWidth >= LARGO_AFFIANCATA;
    if (a === affiancata) return;
    affiancata = a;
    tre = a;                         // l'avversario ha la sua colonna
    radice.classList.toggle('affiancata', a);
    if (a && st.scheda === 'guida') st.scheda = st.da ?? 'tuo';
    svuotaGuida();
    disegna(true);
  }

  const schedaTracker = () => {
    const s = st.scheda === 'guida' ? st.da ?? 'tuo' : st.scheda;
    return tre && s === 'avv' ? 'tuo' : s;      // con tre colonne l'avversario ha la sua
  };
  const guidaVisibile = () => affiancata || st.scheda === 'guida';
  const posizione = () => window.scrollY;
  const vai = (y, morbido = false) => window.scrollTo({ top: y, behavior: morbido ? 'smooth' : 'auto' });
  const inizioGuida = () => Math.max(0, (affiancata ? pannello : radice).getBoundingClientRect().top + window.scrollY - 8);

  function firmaTracker() {
    const m = oss.mia?.membri ?? [];
    const a = oss.inLotta ? oss.avversaria?.membri ?? [] : [];
    const r = (x) => [idMon(x), x.specie, x.forma, x.livello, x.ps, x.psMax, x.stato, x.strumento, x.mosse, x.pp, x.esperienza, x.amicizia, x.stadi, x.stat, x.tipiLotta, x.abilitaLotta];
    const usate = [...viste].map(([pid, v]) => [pid, [...v.usate]]);
    const inCampo = [oss.mia?.inCampo, oss.avversaria?.inCampo, st.selMio, st.selAvv, (oss.mia?.alleato ?? []).map(r)];
    const ef = campo.effetti.map((e) => [e.chiave, e.lato, turniRimasti(e)]);
    return JSON.stringify([nascondiMosse, usate, inCampo, ef, schedaTracker(), st.tipiAperti, st.noteAperte, st.copAperta, st.copApertaAvv, lang(), m.map(r), a.map(r), st.errore, oss.inLotta, oss.inLotta ? null : [st.regioneMappa, !!G]]);
  }

  /** Le parti della guida dentro il tracker (la mappa di dove sei): pulsante dei nomi, passaggi del mouse. */
  function collegaGuida(n) {
    if (G && n.querySelector('.g-pag')) { try { guida.dopoDisegno?.(n, ctx); } catch { /* niente */ } }
  }

  /** Disegna il tracker (solo se è cambiato qualcosa) e, se va mostrata, la pagina della guida in cima alla pila. */
  function disegna(forza = false) {
    radice.classList.toggle('in-lotta', oss.inLotta);
    radice.classList.toggle('in-guida', !affiancata && st.scheda === 'guida');
    const etichette = { tuo: tr('tuo'), avv: tr(oss.inLotta ? 'avversario' : 'doveSei'), squadra: tr('squadra'), guida: tr('guida') };
    for (const b of radice.querySelectorAll('.trk-schede button[data-scheda]')) {
      b.textContent = etichette[b.dataset.scheda];
      b.classList.toggle('attiva', b.dataset.scheda === st.scheda);
    }
    if (guidaVisibile()) mostraGuida();
    const fuoco = document.activeElement;
    if (!forza && fuoco && (corpo.contains(fuoco) || corpoAvv.contains(fuoco)) && /^(TEXTAREA|INPUT)$/.test(fuoco.tagName)) return;
    if (tre) {
      const fa = firmaTracker() + '|avv';
      if (forza || fa !== ultimaFirmaAvv) {
        ultimaFirmaAvv = fa;
        el.querySelector('[data-avv-testa]').textContent = tr(oss.inLotta ? 'avversario' : 'doveSei');
        corpoAvv.innerHTML = vistaAvv();
        collegaGuida(corpoAvv);
      }
    }
    const f = firmaTracker();
    if (!forza && f === ultimaFirma) return;
    ultimaFirma = f;
    const scorri = corpo.scrollTop;
    corpo.innerHTML = { tuo: vistaTuo, avv: vistaAvv }[schedaTracker()]?.() ?? vistaTuo();
    collegaGuida(corpo);
    corpo.scrollTop = scorri;
  }

  // ---- la guida: una pagina (nodo) per voce della pila, tenuta in memoria
  function calcola(voce) {
    let p = null;
    try { p = pagina(voce.tipo, voce.id); } catch (e) { p = { titolo: '!', html: `<div class="vuoto">${esc(e.message)}</div>` }; }
    return p ?? { titolo: '?', html: `<div class="vuoto">${tr('nessunRisultato')}</div>` };
  }
  /** Pokédex con l'elenco di lato: per le pagine dei Pokémon e per il Pokédex, se la guida è larga abbastanza. */
  const divisibile = (voce) => !!G && pannello.clientWidth >= LARGO_DIVISO && (voce.tipo === 'pokemon' || (voce.tipo === 'sez' && voce.id === 'pokedex'));
  const destraDivisa = (voce) => (voce.tipo === 'pokemon' ? calcola(voce).html : `<div class="vuoto">${tr('scegliPokemon')}</div>`);

  function creaNodo(voce) {
    const n = document.createElement('div');
    n.className = 'w-vista';
    if (!voce) n.innerHTML = paginaCasa();
    else if (divisibile(voce)) {
      n.dataset.diviso = '';
      n.innerHTML = testaPagina('') + `<div class="w-split"><div class="w-split-lista w-pagina">${calcola({ tipo: 'sez', id: 'pokedex' }).html}</div>
        <div class="w-split-voce w-pagina">${destraDivisa(voce)}</div></div>`;
    } else {
      const p = calcola(voce);
      // le pagine della guida hanno già il loro titolo (con il nome originale e le forme): nella barra non si ripete
      n.innerHTML = testaPagina(p.html.includes('g-h1') ? '' : p.titolo) + `<div class="w-pagina">${p.html}</div>`;
    }
    return n;
  }
  const collega = (n) => { if (G) { try { guida.dopoDisegno?.(n, ctx); } catch { /* niente */ } } };

  function mostraGuida() {
    // la pagina iniziale (ricerca e sezioni): sugli schermi larghi sta sempre in alto
    const dove = affiancata ? sezioni : pannello;
    if (!casa || casa.parentNode !== dove) {
      casa?.remove();
      casa = creaNodo(null);
      dove.appendChild(casa);
    }
    const voce = st.pila[st.pila.length - 1];
    let n = voce ? voce.nodo : affiancata ? null : casa;
    if (voce && (!n || !n.isConnected)) {
      n = creaNodo(voce);
      pannello.appendChild(n);
      collega(n);
      voce.nodo = n;
    }
    for (const c of pannello.children) c.hidden = c !== n;
    if (affiancata) casa.hidden = false;
    radice.classList.toggle('con-pagina', !!voce);
    // in memoria al massimo le ultime 12 pagine
    st.pila.slice(0, -12).forEach((v) => { v.nodo?.remove(); v.nodo = null; });
  }
  /** Lingua cambiata, guida arrivata, finestra ridimensionata: le pagine si rifanno. */
  function svuotaGuida() {
    pannello.innerHTML = '';
    casa?.remove();
    casa = null;
    for (const v of st.pila) v.nodo = null;
  }
  function segnaIndirizzo() {
    const v = st.pila[st.pila.length - 1];
    try { history.replaceState(history.state, '', location.pathname + location.search + (v ? `#v=${v.tipo}:${encodeURIComponent(v.id)}` : '')); } catch { /* niente */ }
  }

  /** Apre una pagina della guida. Nel Pokédex diviso i Pokémon cambiano la parte a destra e l'elenco resta dov'era. */
  function apri(tipo, id) {
    const cima = st.pila[st.pila.length - 1];
    if (guidaVisibile() && cima?.nodo?.isConnected && cima.nodo.hasAttribute('data-diviso') && tipo === 'pokemon') {
      cima.tipo = tipo; cima.id = id;
      const destra = cima.nodo.querySelector('.w-split-voce');
      destra.innerHTML = destraDivisa(cima);
      collega(destra);
      destra.scrollIntoView({ block: 'nearest' });
      segnaIndirizzo();
      return;
    }
    if (cima) cima.scorri = posizione();
    if (!affiancata && st.scheda !== 'guida') { st.da = st.scheda; st.pila.forEach((v) => v.nodo?.remove()); st.pila = []; }
    st.pila.push({ tipo, id: String(id) });
    if (!affiancata) st.scheda = 'guida';
    segnaIndirizzo();
    disegna(true);
    vai(inizioGuida(), true);       // scorrimento morbido fino alla pagina aperta
  }
  function indietro() {
    const v = st.pila.pop();
    v?.nodo?.remove();
    if (!st.pila.length && !affiancata && st.da) { st.scheda = st.da; st.da = null; }
    segnaIndirizzo();
    disegna(true);
    const cima = st.pila[st.pila.length - 1];
    if (guidaVisibile()) vai(cima?.scorri ?? inizioGuida());
  }

  radice.addEventListener('click', (e) => {
    const v = e.target.closest('a.vl');
    if (v) {
      // clic normale: si apre qui; con la rotellina o Ctrl/Maiusc il browser apre il collegamento in un'altra scheda
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      apri(v.dataset.v, v.dataset.id);
      return;
    }
    const t = e.target.closest('[data-scheda],[data-tipi],[data-segno],[data-scambia],[data-note],[data-indietro],[data-casa],[data-cov],[data-nascondi],[data-incampo],[data-regione]');
    if (!t) return;
    if (t.dataset.indietro !== undefined) { indietro(); return; }
    if (t.dataset.casa !== undefined) {
      st.pila.forEach((x) => x.nodo?.remove());
      st.pila = [];
      segnaIndirizzo();
      disegna(true);
      vai(inizioGuida());
      return;
    }
    if (t.dataset.scheda === 'guida' && affiancata) return;   // la guida è già lì accanto
    if (t.dataset.scheda) {
      // GUIDA mentre sei già nella guida: torna alla pagina iniziale (dalle altre schede riprende dove eri)
      if (t.dataset.scheda === 'guida' && st.scheda === 'guida') { st.pila.forEach((x) => x.nodo?.remove()); st.pila = []; segnaIndirizzo(); }
      if (t.dataset.scheda === 'guida' && st.scheda !== 'guida') st.da = st.scheda;
      st.scheda = t.dataset.scheda;
    }
    else if (t.dataset.tipi !== undefined) st.tipiAperti = !st.tipiAperti;
    else if (t.dataset.scambia !== undefined) { if (!tre) st.scheda = st.scheda === 'avv' ? 'tuo' : 'avv'; }
    else if (t.dataset.note !== undefined) st.noteAperte = !st.noteAperte;
    else if (t.dataset.regione) st.regioneMappa = t.dataset.regione;
    else if (t.dataset.cov !== undefined) {
      const k = t.dataset.covLato === 'avv' ? 'copApertaAvv' : 'copAperta';
      st[k] = st[k] === t.dataset.cov ? null : t.dataset.cov;
    }
    else if (t.dataset.incampo) {
      const [lato, i] = t.dataset.incampo.split(':');
      if (lato === 'mio') st.selMio = +i; else st.selAvv = +i;
    } else if (t.dataset.nascondi !== undefined) {
      nascondiMosse = !nascondiMosse;
      try { localStorage.setItem('bb2t:nascondiMosse', nascondiMosse ? '1' : '0'); } catch { /* niente */ }
    }
    else if (t.dataset.segno) {
      const [sp, i] = t.dataset.segno.split(':');
      const s = ((appunti[sp] ??= {}).segni ??= {});
      s[i] = { '': '+', '+': '-', '-': '' }[s[i] ?? ''];
      salvaAppunti();
    }
    disegna(true);
    if (st.noteAperte) radice.querySelector('textarea[data-appunti]')?.focus();
  });
  radice.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'trk-cerca') { st.cerca = t.value; const r = pannello.querySelector('.w-vista:not([hidden]) .w-risultati'); if (r) r.innerHTML = risultati(); return; }
    if (t.dataset.appunti) { (appunti[t.dataset.appunti] ??= {}).testo = t.value; salvaAppunti(); }
  });
  function salvaAppunti() {
    try { localStorage.setItem(APPUNTI, JSON.stringify(appunti)); } catch { /* niente */ }
  }

  new ResizeObserver(misura).observe(el);
  misura();
  disegna(true);
  // indirizzo con una pagina (#v=tipo:id): aperto con la rotellina o ricaricato
  const daIndirizzo = () => {
    const m = /^#v=([a-z]+):(.+)$/.exec(location.hash);
    if (m) apri(m[1], decodeURIComponent(m[2]));
  };
  daIndirizzo();
  window.addEventListener('hashchange', daIndirizzo);
  giro();
  const timer = setInterval(giro, 250);      // ogni quarto di secondo: i PS cambiano subito come nel gioco

  const riassunto = (p) => ({
    specie: p.specie, forma: p.forma, voce: formaDi(p), chiave: chiaveMon(p.specie, p.forma), nome: nomeDi(p.specie, p.forma), naz: dati.nazionale(p.specie), lv: p.livello, ps: `${p.ps}/${p.psMax}`,
    abilitaByte: p.abilitaByte, abilita: abilitaDi(p), abilitaLotta: p.abilitaLotta, abLotta, nascosta: p.abilitaNascosta, natura: p.natura, forma: p.forma,
    strumento: p.strumento, nomeStrumento: p.strumento ? nomeStrumento(p.strumento) : null, mosse: p.mosse, tipi: tipiDi(formaDi(p)),
    formaLetta: p.formaLetta, campiLotta: p.campiLotta, stadi: p.stadi, esp: p.esperienza, crescita: dati.specie(formaDi(p))?.crescita, barraEsp: barraEsp(p, dati.specie(formaDi(p))?.crescita),
  });
  return {
    ferma: () => clearInterval(timer),
    ridisegna: () => { indice = null; svuotaGuida(); disegna(true); },
    /** arrivano dopo (nomi, guida): si ridisegna */
    aggiorna: (nuovi) => {
      if (nuovi.nomi) N = nuovi.nomi;
      if (nuovi.G !== undefined) { G = nuovi.G; monGuida.clear(); for (const m of G?.dex?.mons ?? []) monGuida.set(m.k, m); }
      indice = null;
      svuotaGuida();
      disegna(true);
    },
    resoconto: () => ({
      modo, memoria: st.diagMemoria, zona: st.zona, zoneRom: dati.diag?.zone, squadreInRam: st.squadre, inLotta: oss.inLotta, guida: !!G,
      mia: oss.mia && { indirizzo: '0x' + oss.mia.indirizzo.toString(16), membri: oss.mia.membri.map(riassunto) },
      avversaria: oss.avversaria && { indirizzo: '0x' + oss.avversaria.indirizzo.toString(16), membri: oss.avversaria.membri.map(riassunto) },
      dati: dati.diag,
    }),
  };
}
