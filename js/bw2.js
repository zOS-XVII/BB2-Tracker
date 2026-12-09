// Dove Nero 2 / Bianco 2 (e le hack come Boundless Black 2) tengono squadra e lotta in memoria.
// Punto di partenza: le posizioni del tracker IronMON per DS (github.com/Brian0255/NDS-Ironmon-Tracker,
// MemoryAddresses.lua e BattleHandlerGen5.lua):
//
//  - in 0x02000024 c'è un puntatore a una grande struttura di gioco ("base");
//  - base + 0x19720: la tua squadra { u32, u32 quanti, 6 Pokémon da 220 byte } (fuori lotta è quella vera);
//  - base + 0x53608: in lotta, copia della tua squadra (stessa forma) e, 0x560 byte dopo, quella avversaria;
//  - base + 0x526A8: in lotta, una tabella per lato (tu a +0, l'avversario a +0x1C) con 6 puntatori ai Pokémon
//    "da lotta"; il primo è quello in campo (nelle lotte in doppio i primi due);
//  - ogni Pokémon da lotta: +0 puntatore ai 220 byte del Pokémon, +4 puntatore dell'Illusione (Zoroark),
//    +0x0E PS massimi, +0x10 PS attuali, +0x18 livello, +0x20 stato, +0xEE statistiche (Att, Dif, AttSp, DifSp, Vel),
//    +0xFC modifiche (Att, Dif, AttSp, DifSp, Vel, Precisione, Elusione; 6 = nessuna), +0x104 mosse (4 x 14 byte:
//    mossa u16, PP u8);
//  - 0x021B5138 (Nero 2) / 0x021B5178 (Bianco 2): u16 che vale 0x2100 o 0x2101 durante la lotta (0x2800 fuori).
//
// Le hack possono ingrandire i dati di gioco e spostare tutto (Boundless Black 2: +0x5EDC). Per questo le posizioni
// si "calibrano": la copia di lotta si riconosce perché la squadra avversaria è 0x560 byte dopo; da lì si ricava lo
// spostamento, la tua squadra vera e, in lotta, la tabella (seguendo i puntatori che portano ai tuoi Pokémon).
// Le posizioni trovate si ricordano per quella ROM.
import { DIM_PKM, decifra, leggiPkm } from './pkm.js';
import { cercaSquadre } from './squadra.js';

const RAM = 0x02000000;
const PUNTATORE = 0x02000024;
const PREDEFINITE = { squadra: 0x19720, copia: 0x53608, tabella: 0x526a8 };
// Dove sei. Nel salvataggio (blocco "Trainer Position", 0x700 byte dopo la squadra) c'è la zona (s32 a +0x80): i numeri
// sono quelli delle zone del gioco (107 = Ponentopoli, come per IronMON), ma quella copia cambia solo quando salvi.
// La zona "viva" il gioco la tiene altrove (IronMON: base + 0x41B44 in Nero 2; nella hack è spostata), e in più posti
// (giocatore, intestazione della mappa, personaggi della mappa): quando entri in un'altra zona cambiano tutti insieme,
// allo stesso numero, e poi restano fermi. Si guardano tutti gli indirizzi con un numero di zona valido (una fotografia
// della memoria ogni 2 s): restano quelli che cambiano così; via i contatori (+1 alla volta), quelli che cambiano di
// continuo, quelli che diventano numeri non validi e quelli "in ritardo" (la zona di prima). Se salvi, devono valere
// come la copia. Si sceglie il più recente tra quelli con almeno due cambi buoni; si ricorda e si ricontrolla sempre.
// Il cartello: quando entri in una zona il gioco scrive in memoria il nome del luogo (testo a 16 bit che finisce con
// 0xFFFF) per mostrarlo in alto. Un nome di luogo (dalla ROM) che compare nuovo in memoria è il luogo dove sei: si
// mostra subito e si scartano gli indirizzi la cui zona ha un altro nome.
const ZONA_SALVATA = 0x700 + 0x80;
// La stagione (0 primavera ... 3 inverno): nel salvataggio è nello stesso blocco della zona (+0x73); quella viva è in
// GameData (puntatore + 0x36834 nel gioco originale, i codici Action Replay delle stagioni; in BB2 forse spostata di
// +0xD0 come la squadra). Si usa quella viva che all'inizio vale come quella salvata; se no quella salvata.
const STAGIONE_SALVATA = 0x700 + 0x73;
const STAGIONE_VIVA = [0x36834 + 0xd0, 0x36834];
// Lo starter: nella copia del salvataggio i box del PC sono a 0x400 (24 box da 0x1000: 30 Pokémon da 136 byte), la
// squadra a 0x18E00. Lo starter è della famiglia di Snivy, Tepig o Oshawott, con il tuo ID, incontrato al livello 5 e
// non da un uovo.
const BOX = 0x400 - 0x18e00, QUANTI_BOX = 24, DIM_BOX = 0x1000, DIM_PKM_BOX = 0x88;
const FAMIGLIE_STARTER = [[495, 496, 497], [498, 499, 500], [501, 502, 503]];
const MORTO = 0xffffffff;
const DIST_AVV = 0x560;
// spostamenti della squadra già visti: 0 (Nero 2 / Bianco 2), 0xD0 (Boundless Black 2 v1.0.4), 0x5EDC: si provano prima di calibrare
const SPOSTAMENTI_NOTI = [0, 0xd0, 0x5edc];
const LATO = 0x1c;
const STATO_LOTTA = [0x021b5138, 0x021b5178];
const IN_LOTTA = new Set([0x2100, 0x2101]);
const DIM_LOTTA = 0x104 + 4 * 14;
const DIM_SQUADRA = 8 + 6 * DIM_PKM;

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const hex = (n) => (n < 0 ? '-0x' + (-n).toString(16) : '0x' + n.toString(16));

/** Un Pokémon valido letto da un blocco di 220 byte, o null. */
function pokemon(b) {
  const c = decifra(b);
  if (!c) return null;
  const p = leggiPkm(c);
  if (!p.specie || p.specie > 4000 || !p.livello || p.livello > 100 || !p.psMax || p.ps > p.psMax) return null;
  return p;
}
/** Una squadra { u32, u32 quanti, 6 Pokémon } letta da un blocco, o null. */
function squadra(b, indirizzo) {
  const quanti = u32(b, 4);
  if (quanti < 1 || quanti > 6) return null;
  const membri = [];
  for (let i = 0; i < quanti; i++) {
    const p = pokemon(b.subarray(8 + i * DIM_PKM, 8 + (i + 1) * DIM_PKM));
    if (!p) return null;
    membri.push(p);
  }
  return { indirizzo, membri };
}

/** Una squadra valida vicino a `centro` (prima le posizioni più vicine), con almeno un Pokémon di `pid` se dato. */
function squadraVicino(ram, centro, raggio, pid = null) {
  for (let d = 0; d <= raggio; d += 4) {
    for (const a of d ? [centro + d, centro - d] : [centro]) {
      const o = a - RAM;
      if (o < 0 || o + DIM_SQUADRA > ram.length) continue;
      const q = ram[o + 4] | (ram[o + 5] << 8) | (ram[o + 6] << 16) | (ram[o + 7] << 24);
      if (q < 1 || q > 6) continue;
      const s = squadra(ram.subarray(o, o + DIM_SQUADRA), a);
      if (s && (!pid || s.membri.some((m) => pid.has(m.pid)))) return s;
    }
  }
  return null;
}

export class LettoreBW2 {
  /**
   * @param {(a: number, n: number) => Promise<Uint8Array>} leggi
   * @param {() => number} dim
   * @param {string} chiave per ricordare le posizioni di questa ROM (es. il codice del gioco)
   */
  constructor(leggi, dim, chiave = '') {
    this.leggi = leggi;
    this.dim = dim;
    this.chiave = 'bb2t:posizioni:' + chiave;
    this.off = { ...PREDEFINITE };
    try { Object.assign(this.off, JSON.parse(localStorage.getItem(this.chiave) ?? '{}')); } catch { /* niente */ }
    delete this.off.posizione;
    this.statoValido = null;
    this.visti = new Map();
    this.ultimaCalibrazione = 0;
    this.calibrazione = null;
    this.diag = {};
    // ultimo Pokémon letto bene per indirizzo: mentre il gioco riscrive un Pokémon (mossa imparata, livello, passi...)
    // per un attimo i suoi dati non tornano; si tiene quello di prima invece di perdere il Pokémon o la squadra
    this.cache = new Map();
    this.malDa = 0;
  }

  recente(a) {
    const c = this.cache.get(a);
    return c && Date.now() - c.t < 5000 ? c.p : null;
  }

  dentro(a, n = 1) {
    return a >= RAM && a + n <= RAM + this.dim();
  }
  /** Puntatore a 24 bit come lo usa il gioco: si tiene la parte bassa e si aggiunge l'inizio della RAM. */
  punta(v) {
    if (!v) return 0;
    const a = RAM + (v & 0xffffff);
    return this.dentro(a) ? a : 0;
  }
  ricorda() {
    try { localStorage.setItem(this.chiave, JSON.stringify(this.off)); } catch { /* niente */ }
  }

  async squadraA(a) {
    if (!this.dentro(a, DIM_SQUADRA)) return null;
    const b = await this.leggi(a, DIM_SQUADRA);
    const s = squadra(b, a);
    const t = Date.now();
    if (s) { s.membri.forEach((p, i) => this.cache.set(a + 8 + i * DIM_PKM, { p, t })); return s; }
    // un Pokémon a metà: si usa l'ultimo letto bene a quell'indirizzo (solo se recente)
    const quanti = u32(b, 4);
    if (quanti < 1 || quanti > 6) return null;
    const membri = [];
    for (let i = 0; i < quanti; i++) {
      const p = pokemon(b.subarray(8 + i * DIM_PKM, 8 + (i + 1) * DIM_PKM)) ?? this.recente(a + 8 + i * DIM_PKM);
      if (!p) return null;
      membri.push(p);
    }
    return { indirizzo: a, membri, ripresa: true };
  }

  /** Un Pokémon da lotta: i 220 byte (per specie, natura, abilità...) più i valori vivi della lotta. */
  async pokemonLotta(ind, avversario) {
    if (!this.dentro(ind, DIM_LOTTA)) return null;
    const b = await this.leggi(ind, DIM_LOTTA);
    // mentre il gioco riscrive il Pokémon (impara una mossa, sale di livello) si tiene l'ultima lettura buona
    const prima = this.recente(ind);
    const pkm = (avversario && this.punta(u32(b, 4))) || this.punta(u32(b, 0));   // l'avversario come lo vedi tu (Illusione)
    if (!pkm) return prima;
    const p = pokemon(await this.leggi(pkm, DIM_PKM)) ?? (prima && { ...prima });
    if (!p) return null;
    const psMax = u16(b, 0x0e), ps = u16(b, 0x10);
    if (!psMax || ps > psMax) return prima;
    p.ps = ps;
    p.psMax = psMax;
    // due Pokémon uguali dello stesso allenatore (stessa specie e livello) hanno lo stesso PID: in lotta ognuno si
    // distingue dall'indirizzo della sua struttura di lotta
    p.slotLotta = ind;
    p.livello = u16(b, 0x18) & 0xff || p.livello;
    // problemi di stato: una condizione da 4 byte per stato (0 = assente) a 0x20 paralisi, 0x24 sonno, 0x28 congelamento,
    // 0x2C scottatura, 0x30 veleno (verificato in emulatore su BB2); Tossina ha un valore diverso da 1 al posto del veleno
    p.stato = 0;
    for (let s = 1; s <= 5; s++) if (u32(b, 0x1c + s * 4)) { p.stato = s; break; }
    p.tossico = p.stato === 5 && u32(b, 0x30) > 1;
    p.stat = [psMax, u16(b, 0xee), u16(b, 0xf0), u16(b, 0xf2), u16(b, 0xf4), u16(b, 0xf6)];
    const stadi = [...b.subarray(0xfc, 0xfc + 7)].map((x) => x - 6);
    p.stadi = stadi.every((x) => x >= -6 && x <= 6) ? stadi : null;
    p.mosse = [0, 1, 2, 3].map((i) => u16(b, 0x104 + i * 14));
    p.pp = [0, 1, 2, 3].map((i) => b[0x104 + i * 14 + 2]);
    // campi da verificare sul gioco vero (resoconto): esperienza, specie, tipi in lotta
    // abilità e strumento in lotta (u16 a 0x16 e 0x12 come nella struttura di lotta di quinta generazione): l'abilità
    // cambia con la Megaevoluzione; si usa solo se torna con quella dei Pokémon non trasformati (tracker.js)
    p.abilitaLotta = u16(b, 0x16);
    // tipi in lotta (cambiano con Mutatipo/Libero, Cambiacolore, Megaevoluzione...): si usano se tornano (tracker.js)
    p.tipiLotta = [b[0xf8], b[0xf9]];
    p.campiLotta = { e08: u32(b, 0x08), s0c: u16(b, 0x0c), sEC: u16(b, 0xec), tF8: [b[0xf8], b[0xf9]], a16: u16(b, 0x16), i12: u16(b, 0x12) };
    this.cache.set(ind, { p, t: Date.now() });
    return p;
  }

  /** La squadra di un lato in lotta, nell'ordine della lotta (il primo è in campo). */
  async latoLotta(tabella, avversario) {
    const membri = [];
    // byte 0x19: quanti sono in campo (1 singola, 2 doppia, 3 tripla e a rotazione); i primi dell'elenco
    const inCampo = tabella.length > 0x19 && tabella[0x19] >= 1 && tabella[0x19] <= 3 ? tabella[0x19] : 1;
    membri.inCampo = inCampo;
    for (let i = 0; i < 6; i++) {
      const a = this.punta(u32(tabella, i * 4));
      if (!a) break;
      const p = await this.pokemonLotta(a, avversario);
      if (!p) break;
      p.inCampo = i < inCampo;
      membri.push(p);
    }
    return membri;
  }

  /**
   * Calibrazione: da una copia di tutta la RAM trova le posizioni (relative a base) di squadra, copia di lotta e,
   * se si è in lotta, della tabella dei Pokémon da lotta.
   */
  async calibra(base, inLotta) {
    this.ultimaCalibrazione = Date.now();
    const ram = await this.leggi(RAM, this.dim());
    const c = { quando: new Date().toISOString().slice(11, 19) };
    const squadre = cercaSquadre(ram);
    c.squadre = squadre.map((s) => `${hex(s.indirizzo - base)}:${s.membri.length}:${s.membri[0].specie}`);
    const pid = (s) => new Set(s.membri.map((m) => m.pid));
    // la copia di lotta: la squadra avversaria è DIST_AVV byte dopo e non ha nessun tuo Pokémon
    const copia = squadre.find((s) => {
      const e = squadre.find((x) => x.indirizzo === s.indirizzo + DIST_AVV);
      const miei = pid(s);
      return e && !e.membri.some((m) => miei.has(m.pid));
    });
    if (copia) {
      const delta = copia.indirizzo - (base + PREDEFINITE.copia);
      c.spostamento = hex(delta);
      this.off.copia = copia.indirizzo - base;
      // la squadra vera: con gli stessi Pokémon, la più vicina a dove dovrebbe essere (posizione + spostamento)
      const miei = pid(copia);
      const attesa = base + PREDEFINITE.squadra + delta;
      // vicino a dove dovrebbe essere (senza pretendere l'intestazione), altrimenti tra le squadre trovate
      const vera = squadraVicino(ram, attesa, 0x4000, miei) ?? squadre
        .filter((s) => s !== copia && s.indirizzo !== copia.indirizzo + DIST_AVV && s.membri.some((m) => miei.has(m.pid)))
        .sort((a, b) => Math.abs(a.indirizzo - attesa) - Math.abs(b.indirizzo - attesa))[0];
      if (vera) { this.off.squadra = vera.indirizzo - base; c.squadra = hex(this.off.squadra); }
      this.ricorda();
    } else {
      c.copia = 'non trovata (serve una lotta)';
      // prima della prima lotta: se vicino a base c'è una sola squadra, è la tua
      const noti = this.pidMiei?.size ? this.pidMiei : null;
      const vicine = squadre.filter((s) => s.indirizzo > base && s.indirizzo < base + 0x40000 && (!noti || s.membri.some((m) => noti.has(m.pid))));
      const vicina = vicine.length === 1 ? vicine[0] : squadraVicino(ram, base + PREDEFINITE.squadra, 0x8000, noti);
      if (vicina) { this.off.squadra = vicina.indirizzo - base; c.squadra = hex(this.off.squadra) + ' (vicina)'; this.ricorda(); }
    }
    if (inLotta) {
      // in lotta le strutture non stanno sempre nello stesso punto: si cercano ogni volta
      const pidMiei = this.pidMiei?.size ? this.pidMiei : copia ? pid(copia) : new Set();
      const l = this.trovaLotta(ram, squadre, pidMiei);
      c.lotta = { mieiDaLotta: l.bMiei.size, avversariDaLotta: l.bLoro.size, tabelle: l.tabelle, tabella: l.tabella ? hex(l.tabella - base) : 'non trovata', foto: !!this.fotoFuori };
      if (l.tabella) { this.off.tabella = l.tabella - base; this.tabellaOk = true; this.ricorda(); }
      this.lotta = l;
    }
    this.calibrazione = c;
  }

  /**
   * I Pokémon da lotta e la loro tabella, cercati in tutta la RAM: un Pokémon da lotta comincia con un puntatore a uno
   * dei Pokémon delle squadre trovate (tuoi o avversari) e ha PS massimi o livello uguali; la tabella ha 6 puntatori ai
   * tuoi Pokémon da lotta e, LATO byte dopo, a quelli avversari.
   */
  trovaLotta(ram, squadre, pidMiei) {
    // quello che era già in memoria prima della lotta (identico alla fotografia fatta fuori lotta) è di una lotta vecchia
    const foto = this.fotoFuori;
    const nuovo = (a, n) => {
      if (!foto) return true;
      const o = a - RAM;
      for (let i = 0; i < n; i++) if (foto[o + i] !== ram[o + i]) return true;
      return false;
    };
    const pkm = new Map();
    for (const s of squadre) {
      s.membri.forEach((m, i) => pkm.set((s.indirizzo + 8 + i * DIM_PKM) & 0xffffff, { pid: m.pid, psMax: m.psMax, lv: m.livello, mio: pidMiei.has(m.pid) }));
    }
    const bMiei = new Map(), bLoro = new Map();      // indirizzo del Pokémon da lotta -> pid
    for (let o = 0; o + DIM_LOTTA <= ram.length; o += 4) {
      const v = u32(ram, o);
      if (v >>> 24 !== 2) continue;
      const k = pkm.get(v & 0xffffff);
      if (!k) continue;
      const max = u16(ram, o + 0x0e), cur = u16(ram, o + 0x10), lv = ram[o + 0x18];
      if (!max || cur > max || (max !== k.psMax && lv !== k.lv)) continue;
      (k.mio ? bMiei : bLoro).set(RAM + o, k.pid);
    }
    const tabelle = new Set();
    for (let o = 0; o + 4 <= ram.length; o += 4) {
      if (!bMiei.has(u32(ram, o))) continue;
      for (let j = 0; j < 6; j++) {
        const t = o - 4 * j;
        if (t >= 0 && t + LATO + 4 <= ram.length && bMiei.has(u32(ram, t)) && bLoro.has(u32(ram, t + LATO))) tabelle.add(RAM + t);
      }
    }
    // più tabelle valide: si preferisce una scritta in questa lotta
    const elenco = [...tabelle];
    const tabella = elenco.find((t) => nuovo(t, 2 * LATO)) ?? elenco[0] ?? 0;
    // lo stesso per i Pokémon da lotta (servono se la tabella non c'è)
    const soloNuovi = (m) => {
      const n = new Map([...m].filter(([a]) => nuovo(a, 0x20)));
      return n.size ? n : m;
    };
    return { tabella, tabelle: elenco.length, bMiei: soloNuovi(bMiei), bLoro: soloNuovi(bLoro) };
  }

  /** Legge tutto e, fuori lotta, dove sei. */
  async leggiTutto() {
    const r = await this.leggiSquadre();
    try {
      const v = await this.leggiVelocita();
      if (v) { r.velocita = v; r.diag.velocita = { x: v, contatori: this.vel.indirizzi.map(hex) }; }
    } catch { /* niente */ }
    const base = this.punta(u32(await this.leggi(PUNTATORE, 4), 0));
    if (!base || r.inLotta || !r.mia) return r;
    const d = {};
    if (this.seguiPosizione && this.quanteZone && this.zonaValida) await this.leggiPosizione(base, r, d);
    // lo starter (ogni 30 secondi: squadra e box del PC)
    if (Date.now() - (this.ultimoStarter ?? 0) > 30000) {
      this.ultimoStarter = Date.now();
      try { this.starter = await this.cercaStarter(base, r.mia); } catch { /* niente */ }
    }
    if (this.starter) { r.starter = this.starter.indice; d.starter = this.starter; }
    try { await this.leggiStagione(base, r, d); } catch { /* niente */ }
    r.diag.posizione = d;
    return r;
  }

  /** Dove sei (zona viva, cartello del luogo, salvataggio): spenta, il tracker mostra solo la mappa. */
  async leggiPosizione(base, r, d) {
    const valida = (z) => z > 0 && z < this.quanteZone;
    const a = base + this.off.squadra + ZONA_SALVATA;
    if (!this.dentro(a, 0x10)) return;
    const b = await this.leggi(a, 0x10);
    const salvata = u32(b, 0);
    d.salvata = salvata;
    // hai salvato: la zona viva ora vale come la copia
    const firma = [...b].join(',');
    if (this.firmaSalvata != null && firma !== this.firmaSalvata && valida(salvata) && this.zc) {
      try { this.filtraZone(await this.leggi(RAM, this.dim()), salvata); } catch { /* niente */ }
    }
    this.firmaSalvata = firma;
    if (this.fotoFuori && this.fotoFuori !== this.fotoVista) {
      this.fotoVista = this.fotoFuori;
      this.seguiZone(this.fotoFuori, valida, a);
      this.guardaCartello(this.fotoFuori);
    }
    const viva = this.off.zonaViva;
    if (viva != null && this.dentro(viva, 2)) {
      const z = u16(await this.leggi(viva, 2), 0);
      if (valida(z)) { r.zona = { numero: z, fonte: 'viva' }; this.zonaMala = 0; }
      else if ((this.zonaMala = (this.zonaMala ?? 0) + 1) > 20) { delete this.off.zonaViva; this.ricorda(); }
      d.viva = { indirizzo: hex(viva), numero: z };
    }
    if (!r.zona && this.cartello) r.zona = { nome: this.cartello.nome, fonte: 'cartello' };
    if (!r.zona && valida(salvata)) r.zona = { numero: salvata, fonte: 'salvataggio' };
    if (this.cartello) d.cartello = { ...this.cartello, eventi: this.cartelli ?? 0, inMemoria: this.nomiPrima?.size ?? 0 };
    if (this.zc) d.ricerca = this.zcDiag();
  }

  /**
   * La velocità dell'emulatore (1 normale, 2 doppia...). Il gioco ha contatori che crescono di 1 a ogni fotogramma (60
   * al secondo a velocità normale): fuori lotta, tra fotografie della memoria, si cercano i valori a 32 bit che crescono
   * di 50-70 al secondo per tre fotografie di fila. Poi si leggono quelli: quanto crescono al secondo / 60 = velocità.
   * (Se acceleri mentre li cerca, non se ne trovano finché non torni alla velocità normale.)
   */
  calibraVelocita(ram, t) {
    const v = (this.vel ??= { indirizzi: [], storia: [] });
    if (v.indirizzi.length) return;
    const u = ram.byteOffset % 4 ? new Uint32Array(ram.slice().buffer, 0, ram.length >> 2) : new Uint32Array(ram.buffer, ram.byteOffset, ram.length >> 2);
    const dt = v.prima ? (t - v.tPrima) / 1000 : 0;
    if (dt > 0.5 && dt < 12) {
      const lo = 50 * dt, hi = 70 * dt;
      const ok = (i) => { const d = (u[i] - v.prima[i]) >>> 0; return d >= lo && d <= hi; };
      if (!v.cand) {
        v.cand = [];
        for (let i = 0; i < u.length; i++) if (ok(i)) v.cand.push(i);
        v.conferme = 0;
      } else {
        v.cand = v.cand.filter(ok);
        v.conferme++;
      }
      if (!v.cand.length) v.cand = null;
      else if (v.conferme >= 2) {
        v.indirizzi = v.cand.slice(0, 3).map((i) => RAM + i * 4);
        v.cand = null; v.storia = []; v.ferma = 0;
      }
    } else v.cand = null;
    v.prima = u; v.tPrima = t;
  }

  /** La velocità attuale dai contatori trovati (media dell'ultimo secondo e mezzo), o null. */
  async leggiVelocita() {
    const v = this.vel;
    if (!v?.indirizzi.length) return null;
    const t = performance.now();
    const valori = [];
    for (const a of v.indirizzi) valori.push(u32(await this.leggi(a, 4), 0));
    v.storia.push({ t, valori });
    while (v.storia.length > 2 && t - v.storia[1].t > 1500) v.storia.shift();
    const a0 = v.storia[0];
    const dt = (t - a0.t) / 1000;
    if (dt < 0.4) return v.ultima ?? null;
    const x = valori.map((n, k) => ((n - a0.valori[k]) >>> 0) / dt / 60).filter((r) => r > 0.2 && r < 40).sort((p, q) => p - q);
    if (!x.length) {
      // fermi da un po' (gioco in pausa, o non erano contatori): si ricercano
      if (++v.ferma > 40) { v.indirizzi = []; v.prima = null; v.ultima = null; }
      return v.ultima ?? null;
    }
    v.ferma = 0;
    v.ultima = Math.round(x[x.length >> 1] * 10) / 10;
    return v.ultima;
  }

  /** La stagione: quella viva (indirizzo trovato confrontandola con quella salvata) o quella salvata. */
  async leggiStagione(base, r, d) {
    const sa = base + this.off.squadra + STAGIONE_SALVATA;
    const salvata = this.dentro(sa, 1) ? (await this.leggi(sa, 1))[0] : 0xff;
    const s = { salvata };
    if (this.off.stagioneViva == null && salvata <= 3) {
      this.stagioneConta ??= new Map();
      for (const o of STAGIONE_VIVA) {
        const a = base + o;
        if (!this.dentro(a, 1)) continue;
        const v = (await this.leggi(a, 1))[0];
        if (v === salvata) {
          // tre letture giuste di fila prima di fidarsi
          const n = (this.stagioneConta.get(o) ?? 0) + 1;
          this.stagioneConta.set(o, n);
          if (n >= 3) { this.off.stagioneViva = o; this.ricorda(); break; }
        } else this.stagioneConta.set(o, 0);
      }
    }
    const o = this.off.stagioneViva;
    if (o != null && this.dentro(base + o, 1)) {
      const v = (await this.leggi(base + o, 1))[0];
      s.viva = { indirizzo: '+' + o.toString(16), valore: v };
      if (v <= 3) { r.stagione = v; this.stagioneMala = 0; }
      else if ((this.stagioneMala = (this.stagioneMala ?? 0) + 1) > 20) { delete this.off.stagioneViva; this.ricorda(); }
    }
    if (r.stagione == null && salvata <= 3) r.stagione = salvata;
    d.stagione = s;
  }

  /** Lo starter scelto (0 Snivy, 1 Tepig, 2 Oshawott) da squadra e box, o null. */
  async cercaStarter(base, mia) {
    const membri = mia?.membri ?? [];
    // il tuo ID: quello della maggior parte della squadra
    const conta = new Map();
    for (const m of membri) conta.set(m.idAllenatore, (conta.get(m.idAllenatore) ?? 0) + 1);
    const tuo = [...conta].sort((x, y) => y[1] - x[1])[0]?.[0];
    if (tuo == null) return null;
    const famiglia = (sp) => FAMIGLIE_STARTER.findIndex((f) => f.includes(sp));
    const buono = (m) => m && famiglia(m.specie) >= 0 && m.idAllenatore === tuo && m.livelloIncontro === 5 && !m.luogoUovo;
    let trovato = membri.find(buono);
    let dove = 'squadra';
    const a = base + this.off.squadra + BOX;
    if (!trovato && this.dentro(a, QUANTI_BOX * DIM_BOX)) {
      const box = await this.leggi(a, QUANTI_BOX * DIM_BOX);
      for (let i = 0; i < QUANTI_BOX && !trovato; i++) {
        for (let j = 0; j < 30 && !trovato; j++) {
          const o = i * DIM_BOX + j * DIM_PKM_BOX;
          const c = decifra(box.subarray(o, o + DIM_PKM_BOX));
          const m = c && leggiPkm(c);
          if (buono(m)) { trovato = m; dove = `box ${i + 1}`; }
        }
      }
    }
    return trovato ? { indice: famiglia(trovato.specie), specie: trovato.specie, dove } : null;
  }

  /** Una fotografia della memoria: si aggiornano gli indirizzi che potrebbero essere la zona dove sei. */
  seguiZone(ram, valida, copia) {
    if (!this.zc) {
      const ind = [];
      for (let o = 0; o + 2 <= ram.length; o += 2) {
        const k = RAM + o;
        if (k >= copia - 0x80 && k < copia + 0x80) continue;       // la copia del salvataggio e i suoi dintorni
        const v = ram[o] | (ram[o + 1] << 8);
        if (valida(v) && this.zonaValida(v)) ind.push(o);
      }
      const N = ind.length;
      this.zc = {
        o: Uint32Array.from(ind), v: new Uint16Array(N), prima: new Uint16Array(N), buoni: new Uint8Array(N), quando: new Uint32Array(N),
        male: new Uint8Array(N), veloci: new Uint8Array(N), piu1: new Uint8Array(N), lag: new Uint8Array(N), vivi: N, foto: 0, storia: new Map(),
        si: new Uint8Array(N), no: new Uint8Array(N), salvo: new Uint8Array(N),
      };
      for (let i = 0; i < N; i++) this.zc.v[i] = u16(ram, ind[i]);
      return;
    }
    const z = this.zc;
    z.foto++;
    const cambi = [];
    for (let i = 0; i < z.o.length; i++) {
      const o = z.o[i];
      if (o === MORTO) continue;
      const v = ram[o] | (ram[o + 1] << 8);
      if (!valida(v)) { if (++z.male[i] >= 3) this.zcVia(i); continue; }
      z.male[i] = 0;
      if (v === z.v[i]) continue;
      // cambia di nuovo subito dopo: non è una zona (o è un passaggio veloce: lo si perdona una volta)
      if (z.quando[i] && z.foto - z.quando[i] <= 1 && ++z.veloci[i] >= 2) { this.zcVia(i); continue; }
      // +1 alla volta: un contatore
      if (v === z.v[i] + 1) { if (++z.piu1[i] >= 2) { this.zcVia(i); continue; } } else z.piu1[i] = 0;
      z.prima[i] = z.v[i];
      z.v[i] = v;
      z.quando[i] = z.foto;
      cambi.push(i);
    }
    if (cambi.length > 20000) return;      // la memoria è stata riscritta (cambio di schermata): si aspetta
    const perNuovo = new Map(), perVecchio = new Map();
    for (const i of cambi) {
      perNuovo.set(z.v[i], (perNuovo.get(z.v[i]) ?? 0) + 1);
      if (!perVecchio.has(z.prima[i])) perVecchio.set(z.prima[i], new Set());
      perVecchio.get(z.prima[i]).add(z.v[i]);
    }
    for (const i of cambi) {
      // in ritardo: prende il numero che un altro ha appena lasciato (la zona di prima)
      const dopo = perVecchio.get(z.v[i]);
      if (dopo && [...dopo].some((n) => n !== z.prima[i])) { z.lag[i] = Math.min(255, z.lag[i] + 1); continue; }
      // un cambio vero: lo stesso numero nuovo in più indirizzi nello stesso momento
      if ((perNuovo.get(z.v[i]) ?? 0) >= 2) {
        z.buoni[i] = Math.min(255, z.buoni[i] + 1);
        const st = z.storia.get(i) ?? [z.prima[i]];
        st.push(z.v[i]);
        z.storia.set(i, st.slice(-6));
      }
    }
    this.scegliZona();
  }

  /** I nomi dei luoghi scritti in memoria (testo a 16 bit che finisce con 0xFFFF): indirizzo -> nome. */
  nomiInMemoria(ram) {
    const trovati = new Map();
    const nomi = this.nomiLuoghi;
    if (!nomi?.size) return trovati;
    const lettera = (c) => c >= 0x20 && c < 0x250 && !(c >= 0x7f && c < 0xa0);
    for (let o = 2; o + 2 <= ram.length; o += 2) {
      if (ram[o] !== 0xff || ram[o + 1] !== 0xff) continue;
      let i = o - 2, n = 0;
      while (i >= 0 && n < 30 && lettera(ram[i] | (ram[i + 1] << 8))) { i -= 2; n++; }
      if (n < 3 || n >= 30) continue;
      let t = '';
      for (let k = i + 2; k < o; k += 2) t += String.fromCharCode(ram[k] | (ram[k + 1] << 8));
      if (nomi.has(t)) trovati.set(RAM + i + 2, t);
    }
    return trovati;
  }

  /** Un nome di luogo nuovo in memoria (il cartello quando entri in una zona): è dove sei. */
  guardaCartello(ram) {
    const nomi = this.nomiInMemoria(ram);
    const prima = this.nomiPrima;
    this.nomiPrima = nomi;
    if (!prima) {
      // all'inizio: se in memoria c'è un nome solo, è l'ultimo cartello mostrato
      const unici = new Set(nomi.values());
      if (unici.size === 1) this.cartello = { nome: [...unici][0], t: Date.now(), primo: true };
      return;
    }
    const nuovi = new Set();
    for (const [k, t] of nomi) if (prima.get(k) !== t) nuovi.add(t);
    if (nuovi.size !== 1) return;       // niente di nuovo, o tanti nomi insieme (mappa della regione, menu del Volo)
    const nome = [...nuovi][0];
    this.cartello = { nome, t: Date.now() };
    this.cartelli = (this.cartelli ?? 0) + 1;
    this.confrontaCartello(nome);
  }

  /** Il cartello dice `nome`: gli indirizzi la cui zona ha un altro nome perdono, quelli col nome giusto vincono. */
  confrontaCartello(nome) {
    const z = this.zc;
    if (!z || !this.nomeZona) return;
    for (let i = 0; i < z.o.length; i++) {
      if (z.o[i] === MORTO) continue;
      if (this.nomeZona(z.v[i]) === nome) z.si[i] = Math.min(255, z.si[i] + 1);
      else if (++z.no[i] >= 2) this.zcVia(i);
    }
    const viva = this.off.zonaViva;
    if (viva != null) {
      const j = z.o.indexOf(viva - RAM);
      if (j < 0 || z.o[j] === MORTO || z.no[j]) { delete this.off.zonaViva; this.ricorda(); }
    }
    this.scegliZona();
  }

  zcVia(i) {
    this.zc.o[i] = MORTO;
    this.zc.vivi--;
    this.zc.storia.delete(i);
  }

  /** Hai salvato: restano solo gli indirizzi che valgono come la copia del salvataggio. */
  filtraZone(ram, salvata) {
    const z = this.zc;
    for (let i = 0; i < z.o.length; i++) {
      if (z.o[i] === MORTO) continue;
      if (u16(ram, z.o[i]) !== salvata) this.zcVia(i);
      else z.salvo[i] = Math.min(255, z.salvo[i] + 1);
    }
    if (this.off.zonaViva != null && u16(ram, this.off.zonaViva - RAM) !== salvata) { delete this.off.zonaViva; this.ricorda(); }
    this.scegliZona();
  }

  /** Tra gli indirizzi con almeno due cambi buoni (e mai in ritardo): quello cambiato più di recente. */
  scegliZona() {
    const z = this.zc;
    let migliore = -1;
    for (const i of z.storia.keys()) {
      if (z.o[i] === MORTO || z.lag[i] || z.no[i]) continue;
      // due cambi buoni, o uno solo ma con il nome del cartello
      // (o uno solo ma con il nome del cartello, o uno solo e giusto a un salvataggio)
      if (z.buoni[i] < 2 && !(z.buoni[i] >= 1 && (z.si[i] >= 1 || z.salvo[i] >= 1))) continue;
      const m = migliore;
      if (m < 0 || z.si[i] > z.si[m] || (z.si[i] === z.si[m] && (z.quando[i] > z.quando[m] || (z.quando[i] === z.quando[m] && z.buoni[i] > z.buoni[m])))) migliore = i;
    }
    if (migliore < 0) return;
    const a = RAM + z.o[migliore];
    if (this.off.zonaViva !== a) { this.off.zonaViva = a; this.zonaMala = 0; this.ricorda(); }
  }

  /** Per il resoconto: quanti indirizzi restano e i migliori con i numeri che hanno avuto. */
  zcDiag() {
    const z = this.zc;
    const migliori = [...z.storia.keys()].filter((i) => z.o[i] !== MORTO)
      .sort((p, q) => z.buoni[q] - z.buoni[p] || z.quando[q] - z.quando[p]).slice(0, 8)
      .map((i) => `${hex(RAM + z.o[i])} ${z.storia.get(i).join('>')} buoni ${z.buoni[i]}${z.si[i] ? ' cartello ' + z.si[i] : ''}${z.no[i] ? ' NO ' + z.no[i] : ''}${z.lag[i] ? ' ritardo ' + z.lag[i] : ''} (foto ${z.quando[i]})`);
    return { foto: z.foto, rimasti: z.vivi, migliori };
  }

  /** @returns {Promise<{mia, avversaria, inLotta: boolean, statoNoto: boolean, diag: object}>} */
  async leggiSquadre() {
    const d = { modo: 'bw2' };
    const base = this.punta(u32(await this.leggi(PUNTATORE, 4), 0));
    d.base = base ? hex(base) : null;
    if (!base) return { mia: null, avversaria: null, inLotta: false, statoNoto: false, diag: d };

    // stato della lotta
    const valori = [];
    for (const a of STATO_LOTTA) {
      const v = u16(await this.leggi(a, 2), 0);
      valori.push(v);
      if (!this.visti.has(a)) this.visti.set(a, new Set());
      const s = this.visti.get(a);
      if (s.size < 12) s.add(v);
      if (IN_LOTTA.has(v)) this.statoValido ??= a;
    }
    d.statoLotta = valori.map(hex);
    d.statoVisti = Object.fromEntries([...this.visti].map(([a, s]) => [hex(a), [...s].map(hex)]));
    const statoNoto = !!this.statoValido;
    const lottaDaStato = statoNoto && IN_LOTTA.has(valori[STATO_LOTTA.indexOf(this.statoValido)]);
    // a ogni nuova lotta le strutture si ritrovano da capo: quelle di prima possono sembrare valide ma sono vecchie
    if (lottaDaStato && !this.eraInLotta) {
      this.tabellaOk = false; this.lotta = null; this.ultimaCalibrazione = 0;
      for (const [a, c] of this.cache) if (!this.dentro(a) || c.p.campiLotta) this.cache.delete(a);
    }
    this.eraInLotta = lottaDaStato;
    // fuori lotta, ogni 5 secondi, una fotografia della memoria: in lotta serve a riconoscere le strutture vecchie
    // (ogni 2 secondi se si cerca la zona dove sei: serve a vedere quali indirizzi cambiano quando cambi zona)
    const ogni = this.seguiPosizione && this.zonaValida ? 2000 : 5000;
    if (!lottaDaStato && Date.now() - (this.ultimaFoto ?? 0) > ogni) {
      this.ultimaFoto = Date.now();
      try {
        this.fotoFuori = await this.leggi(RAM, this.dim());
        this.calibraVelocita(this.fotoFuori, performance.now());
      } catch { /* niente */ }
    }

    // squadra e lotta alle posizioni note; se non tornano si ricalibra (al più ogni 3 secondi)
    const leggiPosizioni = async () => {
      const mia = await this.squadraA(base + this.off.squadra);
      let miei = [], loro = [], alleato = [], loro2 = [];
      if ((lottaDaStato && this.tabellaOk) || !statoNoto) {
        const t = base + this.off.tabella;
        if (this.dentro(t, 4 * LATO)) {
          const tab = await this.leggi(t, 4 * LATO);
          const lato = (k) => tab.subarray(k * LATO, (k + 1) * LATO);
          miei = await this.latoLotta(lato(0), false);
          loro = await this.latoLotta(lato(1), true);
          // lati 2 e 3 solo se usati (byte 0x18 = quanti Pokémon ha quel lato)
          if (lato(2)[0x18] >= 1 && lato(2)[0x18] <= 6) alleato = await this.latoLotta(lato(2), false);
          if (lato(3)[0x18] >= 1 && lato(3)[0x18] <= 6) loro2 = await this.latoLotta(lato(3), true);
          this.byteLati = [0, 1, 2, 3].map((k) => [...lato(k).subarray(0x18, 0x1c)].map((x) => x.toString(16)).join(' ')).join(' | ');
        }
      }
      // il secondo avversario va con il primo (gruppo 2); il compagno a parte
      if (loro2.length) { loro.forEach((p) => { p.gruppo = 1; }); loro2.forEach((p) => { p.gruppo = 2; }); loro = Object.assign([...loro, ...loro2], { inCampo: loro.inCampo }); }
      alleato.forEach((p) => { p.alleato = true; });
      return { mia, miei, loro, alleato };
    };
    let { mia, miei, loro, alleato } = await leggiPosizioni();
    const tua = (s) => !this.pidMiei?.size || s.membri.some((p) => this.pidMiei.has(p.pid));
    let manca = !mia || (lottaDaStato && (!miei.length || !loro.length));
    if (manca) {
      // le posizioni già viste in altri giochi / versioni, prima di calibrare
      for (const sp of SPOSTAMENTI_NOTI) {
        const prova = { squadra: PREDEFINITE.squadra + sp, copia: PREDEFINITE.copia + sp, tabella: PREDEFINITE.tabella + sp };
        const vecchie = { ...this.off };
        if (mia) break;
        this.off.squadra = prova.squadra;
        const r = await leggiPosizioni();
        if (r.mia && tua(r.mia)) { mia = r.mia; this.ricorda(); break; }
        this.off.squadra = vecchie.squadra;
      }
      manca = !mia || (lottaDaStato && (!miei.length || !loro.length));
    }
    if (!manca) this.malDa = 0;
    else if (!this.malDa) this.malDa = Date.now();
    if (manca && Date.now() - this.malDa > 2000 && Date.now() - this.ultimaCalibrazione > 3000) {
      await this.calibra(base, lottaDaStato);
      ({ mia, miei, loro, alleato } = await leggiPosizioni());
    }
    if (mia) this.pidMiei = new Set(mia.membri.map((p) => p.pid));
    let ordinata = true;
    if (!lottaDaStato) this.lotta = null;
    else if ((!miei.length || !loro.length) && this.lotta?.bMiei.size && this.lotta.bLoro.size) {
      // tabella non trovata: i Pokémon da lotta trovati, uno per uno (PS, PP, livello... vivi; chi è in campo non si sa)
      const unoPerPid = (m) => { const r = new Map(); for (const [a, p] of m) if (!r.has(p)) r.set(p, a); return r; };
      const pm = unoPerPid(this.lotta.bMiei), pl = unoPerPid(this.lotta.bLoro);
      const ordine = mia ? mia.membri.map((p) => p.pid).filter((p) => pm.has(p)) : [...pm.keys()];
      miei = (await Promise.all(ordine.map((p) => this.pokemonLotta(pm.get(p), false)))).filter(Boolean);
      loro = (await Promise.all([...pl.values()].map((a) => this.pokemonLotta(a, true)))).filter(Boolean);
      ordinata = false;
      d.ripiego = 'Pokémon da lotta senza tabella';
    }
    d.posizioni = Object.fromEntries(Object.entries(this.off).map(([k, v]) => [k, hex(v)]));
    d.squadra = mia ? `${mia.membri.length} Pokémon${mia.ripresa ? ' (uno ripreso dalla lettura prima)' : ''}` : 'non valida';
    d.lotta = { miei: miei.length, avversari: loro.length };
    d.calibrazione = this.calibrazione;

    // in lotta: lo dice lo stato; se l'indirizzo dello stato non ha mai dato valori di lotta (hack che l'ha spostato)
    // decidono le strutture della lotta
    let inLotta = lottaDaStato;
    if (!statoNoto) {
      const pidMiei = new Set((mia?.membri ?? []).map((p) => p.pid));
      inLotta = miei.length > 0 && loro.length > 0 && miei.some((p) => pidMiei.has(p.pid)) && !loro.some((p) => pidMiei.has(p.pid));
    }
    d.inLotta = inLotta;
    d.decisoDa = statoNoto ? hex(this.statoValido) : 'strutture';
    this.diag = d;

    if (inLotta && miei.length && loro.length) {
      d.inCampo = { miei: miei.inCampo ?? 1, avversari: loro.inCampo ?? 1, compagno: alleato?.length ?? 0, secondoAvversario: loro.filter((p) => p.gruppo === 2).length, byte: this.byteLati };
      return {
        mia: { indirizzo: base + this.off.tabella, membri: miei, lotta: true, inCampo: miei.inCampo ?? 1, alleato: alleato ?? [] },
        avversaria: { indirizzo: base + this.off.tabella + LATO, membri: loro, inCampo: loro.inCampo ?? 1 },
        inLotta, statoNoto, ordinata, diag: d,
      };
    }
    if (inLotta) {
      // tabella non trovata: si mostrano le copie di lotta (PS fermi a inizio lotta, ma squadre giuste)
      const copia = await this.squadraA(base + this.off.copia);
      const avv = await this.squadraA(base + this.off.copia + DIST_AVV);
      d.ripiego = 'copie di lotta';
      if (copia && avv) return { mia: copia, avversaria: avv, inLotta, statoNoto, ordinata: false, diag: d };
    }
    return { mia, avversaria: null, inLotta: false, statoNoto, diag: d };
  }
}
