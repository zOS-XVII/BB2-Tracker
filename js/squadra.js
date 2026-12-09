// Squadre nella RAM del DS: struttura { u32 massimo (6), u32 quanti (1-6), 6 Pokémon da 220 byte }.
// Si cercano in tutta la RAM e si riconoscono perché i Pokémon, decifrati, hanno il checksum giusto.
// La tua squadra è quella che c'è anche fuori dalla lotta; in lotta compaiono quelle degli avversari
// (e copie della tua, che si riconoscono dai PID uguali).
import { DIM_PKM, decifra, leggiPkm } from './pkm.js';

const DIM_SQUADRA = 8 + 6 * DIM_PKM;
const RAM = 0x02000000;

/** Cerca tutte le squadre valide in una copia della RAM. */
export function cercaSquadre(ram) {
  const dv = new DataView(ram.buffer, ram.byteOffset, ram.byteLength);
  const out = [];
  for (let o = 0; o + DIM_SQUADRA <= ram.length; o += 4) {
    if (dv.getUint32(o, true) !== 6) continue;
    const n = dv.getUint32(o + 4, true);
    if (n < 1 || n > 6) continue;
    const membri = [];
    for (let i = 0; i < n; i++) {
      const c = decifra(ram.subarray(o + 8 + i * DIM_PKM, o + 8 + (i + 1) * DIM_PKM));
      if (!c) break;
      const p = leggiPkm(c);
      if (!p.specie || p.specie > 4000 || !p.livello || p.livello > 100 || p.psMax === 0 || p.ps > p.psMax) break;
      membri.push(p);
    }
    if (membri.length === n) out.push({ indirizzo: RAM + o, membri });
  }
  return out;
}

/** Tiene traccia della tua squadra e di quella avversaria tra una lettura e l'altra. */
export class Osservatore {
  constructor() {
    this.mia = null;          // { indirizzo, membri }
    this.avversaria = null;   // { indirizzo, membri, quando }
    this.pidMiei = new Set();
    this.inLotta = false;
  }

  /** Aggiorna con le squadre trovate ora. */
  aggiorna(squadre) {
    if (!squadre.length) { this.inLotta = false; return; }
    // la mia: quella già nota (stesso indirizzo), altrimenti quella con più Pokémon tra quelle "mie"
    const nota = this.mia && squadre.find((s) => s.indirizzo === this.mia.indirizzo);
    if (nota) this.mia = nota;
    else if (!this.mia || !squadre.some((s) => s.membri.some((m) => this.pidMiei.has(m.pid)))) {
      // primo avvio (o nuova partita): la squadra che compare più volte è la mia (salvataggio + copie)
      const conta = new Map();
      for (const s of squadre) {
        const firma = s.membri.map((m) => m.pid).join(',');
        conta.set(firma, (conta.get(firma) ?? 0) + 1);
      }
      this.mia = [...squadre].sort((a, b) => (conta.get(b.membri.map((m) => m.pid).join(',')) - conta.get(a.membri.map((m) => m.pid).join(','))) || (b.membri.length - a.membri.length))[0];
    } else {
      this.mia = squadre.find((s) => s.membri.some((m) => this.pidMiei.has(m.pid))) ?? this.mia;
    }
    this.pidMiei = new Set(this.mia.membri.map((m) => m.pid));
    // avversari: squadre senza nessun mio Pokémon
    const altre = squadre.filter((s) => !s.membri.some((m) => this.pidMiei.has(m.pid)));
    this.inLotta = altre.length > 0;
    if (altre.length) {
      // se c'è ancora quella di prima la tengo (aggiornata), altrimenti la più nuova
      const stessa = this.avversaria && altre.find((s) => s.indirizzo === this.avversaria.indirizzo);
      this.avversaria = { ...(stessa ?? altre[altre.length - 1]), quando: Date.now() };
    }
  }
}
