// Nomi di Pokémon, mosse, abilità, strumenti e nature nella lingua scelta nella pagina.
// Nella lingua della ROM si usano i testi della ROM (sempre giusti, anche per ciò che la hack aggiunge);
// nell'altra lingua: guida (nomi inglesi per numero) + dizionario inglese -> italiano della wiki, e la tabella
// degli strumenti di quinta generazione (data/strumenti.json), controllata contro i nomi della ROM.

export const NATURE = {
  en: ['Hardy', 'Lonely', 'Brave', 'Adamant', 'Naughty', 'Bold', 'Docile', 'Relaxed', 'Impish', 'Lax', 'Timid', 'Hasty', 'Serious',
    'Jolly', 'Naive', 'Modest', 'Mild', 'Quiet', 'Bashful', 'Rash', 'Calm', 'Gentle', 'Sassy', 'Careful', 'Quirky'],
  it: ['Ardita', 'Schiva', 'Audace', 'Decisa', 'Birbona', 'Sicura', 'Docile', 'Placida', 'Scaltra', 'Fiacca', 'Timida', 'Lesta', 'Seria',
    'Allegra', 'Ingenua', 'Modesta', 'Mite', 'Quieta', 'Ritrosa', 'Ardente', 'Calma', 'Gentile', 'Vivace', 'Cauta', 'Furba'],
};

const norma = (s) => String(s ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Sprite grandi: chiave della guida -> id PokeAPI (data/sprite.json). */
export async function caricaSprite(base = 'data/') {
  try { return await (await fetch(base + 'sprite.json')).json(); } catch { return null; }
}

/** Dove si trovano le MT/MN in Nero 2 / Bianco 2 (data/mt.json, da PokémonDB). */
export async function caricaMt(base = 'data/') {
  try { return (await (await fetch(base + 'mt.json')).json()).voci; } catch { return null; }
}

export async function caricaStrumenti(base = 'data/') {
  try { return (await (await fetch(base + 'strumenti.json')).json()).voci; } catch { return null; }
}

/**
 * @param {object} dati dati della ROM (datirom.js): nomi, lingua, nazionale
 * @param {object|null} G la guida (dex, it, ...) o null
 * @param {object|null} strumenti tabella id -> [en, it, identificatore, descrEN, descrIT]
 */
export function creaNomi(dati, G, strumenti) {
  const romLingua = dati.lingua === 'it' ? 'it' : 'en';
  const it = G?.it ?? {};
  const daIt = new Map(Object.entries(it).map(([en, i]) => [norma(i), en]));
  // la guida numera i Pokémon col numero interno della ROM: "754-0" è la voce 754 della ROM (Mudsdale, #750)
  const monPerIndice = new Map();
  for (const m of G?.dex?.mons ?? []) if (m.k.endsWith('-0')) monPerIndice.set(parseInt(m.k, 10), m);
  const strPerNome = new Map();
  for (const [id, v] of Object.entries(strumenti ?? {})) { strPerNome.set(norma(v[0]), +id); strPerNome.set(norma(v[1]), +id); }

  const inLingua = (en, lingua) => (lingua === 'it' ? it[en] ?? en : en);
  // testi inglesi della guida -> numero, per prendere il testo della ROM (tradotto anche dove il dizionario non arriva)
  const daGuida = (lista, campo) => new Map(Object.entries(lista ?? {}).map(([id, v]) => [v[campo], +id]));
  const mossePerNome = daGuida(G?.dex?.moves, 0);
  const abilitaPerNome = daGuida(G?.dex?.abilities, 0);
  const abilitaPerDescr = daGuida(G?.dex?.abilities, 1);
  /** Testo inglese della guida -> testo della ROM nella sua lingua (mosse, abilità e loro descrizioni, strumenti). */
  function dallaRom(en) {
    let id = mossePerNome.get(en);
    if (id != null && dati.nomi.mosse[id]) return dati.nomi.mosse[id];
    id = abilitaPerNome.get(en);
    if (id != null && dati.nomi.abilita[id]) return dati.nomi.abilita[id];
    id = abilitaPerDescr.get(en);
    if (id != null && dati.nomi.descrAbilita?.[id]) return dati.nomi.descrAbilita[id];
    id = strPerNome.get(norma(en));
    if (id != null && dati.nomi.strumenti[id]) return dati.nomi.strumenti[id];
    return null;
  }

  /** Lo strumento id è quello della tabella? (la hack potrebbe aver cambiato cosa c'è a quel numero) */
  function strumentoTabella(id) {
    const v = strumenti?.[id];
    if (!v) return null;
    const rom = dati.nomi.strumenti[id];
    if (rom && norma(rom) !== norma(v[romLingua === 'it' ? 1 : 0])) return null;
    return v;
  }

  return {
    romLingua,
    specie(i, lingua) {
      const rom = dati.nomi.specie[i];
      if (lingua === romLingua && rom) return rom;
      const m = monPerIndice.get(i);
      return m ? inLingua(m.n, lingua) : rom || `#${i}`;
    },
    mossa(id, lingua) {
      const rom = dati.nomi.mosse[id];
      if (lingua === romLingua && rom) return rom;
      const g = G?.dex?.moves?.[id];
      return g ? inLingua(g[0], lingua) : rom || `#${id}`;
    },
    abilita(id, lingua) {
      const rom = dati.nomi.abilita[id];
      if (lingua === romLingua && rom) return rom;
      const g = G?.dex?.abilities?.[id];
      return g ? inLingua(g[0], lingua) : rom || `#${id}`;
    },
    strumento(id, lingua) {
      const rom = dati.nomi.strumenti[id];
      if (lingua === romLingua && rom) return rom;
      const v = strumentoTabella(id);
      if (v) return v[lingua === 'it' ? 1 : 0];
      if (rom && lingua === 'en') return daIt.get(norma(rom)) ?? rom;
      if (rom && lingua === 'it') return it[rom] ?? rom;
      return rom || `#${id}`;
    },
    /** Informazioni su uno strumento per la sua pagina: id ROM o nome inglese. */
    infoStrumento(chiave, lingua) {
      let id = /^\d+$/.test(String(chiave)) ? +chiave : strPerNome.get(norma(chiave)) ?? null;
      const v = id != null ? (dati.nomi.strumenti[id] ? strumentoTabella(id) : strumenti?.[id]) : null;
      const nomeEn = v?.[0] ?? (id != null ? this.strumento(id, 'en') : String(chiave));
      return {
        id, nomeEn,
        nome: id != null ? this.strumento(id, lingua) : inLingua(String(chiave), lingua),
        altroNome: id != null ? this.strumento(id, lingua === 'it' ? 'en' : 'it') : null,
        descr: v ? v[lingua === 'it' ? 4 : 3] : '',
        icona: v ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${v[2]}.png` : null,
      };
    },
    natura(n, lingua) {
      return NATURE[lingua === 'it' ? 'it' : 'en'][n] ?? dati.nomi.nature[n] ?? '?';
    },
    /** Numero di natura da numero o nome inglese/italiano. */
    indiceNatura(chiave) {
      if (/^\d+$/.test(String(chiave))) return +chiave;
      const k = norma(chiave);
      const i = NATURE.en.findIndex((x) => norma(x) === k);
      return i >= 0 ? i : NATURE.it.findIndex((x) => norma(x) === k);
    },
    /** Nome inglese della guida -> lingua scelta. */
    tr: (en, lingua) => (lingua === romLingua ? dallaRom(en) : null) ?? inLingua(en, lingua),
  };
}
