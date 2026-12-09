// Dati di gioco letti dalla ROM: Pokémon (statistiche, tipi, abilità), mosse, nomi nella lingua della ROM.
// Dove la hack può aver cambiato il formato, si provano le possibilità e si tiene quella che coincide con la guida.
import { leggiTesti } from './testo.js';

const PERSONAL = 'a/0/1/6';
const MOSSE_NOTE = 'a/0/2/1';
const TESTI = 'a/0/0/2';

// prime voci dei file di testo, nelle lingue dei giochi, per riconoscere i file e la lingua
const BOTTA = { Pound: 'en', Botta: 'it', "Écras'Face": 'fr', Klaps: 'de', Destructor: 'es' };
const TANFO = new Set(['Stench', 'Tanfo', 'Puanteur', 'Duftnote', 'Hedor']);
const ARDITA = new Set(['Hardy', 'Ardita', 'Hardi', 'Robust', 'Fuerte']);
// nomi dei luoghi: il file con tante righe "Percorso N" (in ogni lingua). Zone di Nero 2 / Bianco 2 con il numero del
// percorso (dal tracker IronMON per DS): servono a trovare nelle intestazioni delle zone il campo con il nome
const PERCORSO = /^(?:route|percorso|ruta|path)\s*(\d+)$/i;
const ZONE = 'a/0/1/2';
const DIMENSIONI_ZONA = [48, 52, 56, 44, 40, 60, 64, 36, 32];
const ZONE_PERCORSI = { 368: 12, 370: 13, 374: 14, 378: 15, 383: 16, 423: 17, 387: 18, 437: 19, 446: 20, 463: 21, 474: 22, 475: 23 };
const pulisci = (x) => String(x ?? '').replace(/[\u0000-\u001f\uf000-\uffff]/g, ' ').replace(/\s+/g, ' ').trim();

/** Le statistiche base di una voce della ROM, nell'ordine PS, Att, Dif, AttSp, DifSp, Vel. */
function stat(v) {
  return [v[0], v[1], v[2], v[4], v[5], v[3]];
}

/**
 * @param {import('./rom.js').Rom} rom
 * @param {{D: object}|null} guida i dati della guida (per scegliere i formati e verificarli), facoltativa
 */
// dati di una mossa (36 byte, verificati sulla ROM di Boundless Black 2 1.0.9): 0 tipo, 1 "qualità" (che genere di
// effetto: 0 solo danno, 1 stato, 2 statistiche, 3 cura, 4 danno + stato, 5 stato + statistiche al bersaglio,
// 6 danno + statistiche al bersaglio, 7 danno + statistiche a chi la usa, 8 assorbe, 9 KO in un colpo, 10 campo,
// 11 lato, 12 fa cambiare, 13 unica), 2 categoria, 3 potenza, 4 precisione, 5 PP, 6 priorità, 7 colpi (min | max << 4),
// 8 u16 problema di stato (1 par, 2 sonno, 3 gelo, 4 scottatura, 5 veleno, 6 confusione, 7 infatuazione, 8 trappola...,
// 0xFFFF speciale), 0x0A probabilità dell'effetto, 0x0B-0x0D durata (0x0C = 15: iperveleno), 0x0E brutto colpo,
// 0x0F probabilità di tentennamento, 0x10 u16 sequenza (lo script dell'effetto), 0x12 assorbe (+) / contraccolpo (−) in %,
// 0x13 cura in % (231 = −25: Scontro), 0x14 bersaglio (0 uno, 4 tutti i vicini, 5 avversari vicini, 7 sé, 8 tutti,
// 10 campo, 11 lato avversario, 12 proprio lato...), 0x15-0x17 statistiche modificate (1 Att, 2 Dif, 3 AttSp, 4 DifSp,
// 5 Vel, 6 Precisione, 7 Elusione, 8 tutte), 0x18-0x1A di quanti livelli, 0x1B-0x1D con che probabilità, 0x20 u32 flag.
const s8 = (x) => (x << 24) >> 24;
export function datiMossa(v) {
  const d = { tipo: v[0], cat: v[2], pot: v[3], prec: v[4], pp: v[5] };
  if (v.length >= 0x24) {
    d.qualita = v[1];
    d.priorita = s8(v[6]);
    d.colpi = v[7] ? [v[7] & 15, v[7] >> 4] : null;
    if (d.colpi && (d.colpi[0] < 1 || d.colpi[1] < d.colpi[0])) d.colpi = null;
    d.stato = v[8] | (v[9] << 8);
    d.probEffetto = v[0x0a];
    d.statoTurni = v[0x0c];
    d.brutto = v[0x0e];
    d.tentennamento = v[0x0f];
    d.sequenza = v[0x10] | (v[0x11] << 8);
    d.assorbe = s8(v[0x12]);
    d.cura = s8(v[0x13]);
    d.bersaglio = v[0x14];
    d.flag = (v[0x20] | (v[0x21] << 8) | (v[0x22] << 16) | (v[0x23] << 24)) >>> 0;
    d.modifiche = [0, 1, 2]
      .map((k) => ({ stat: v[0x15 + k], livelli: s8(v[0x18 + k]), prob: v[0x1b + k] }))
      .filter((m) => m.stat >= 1 && m.stat <= 8 && m.livelli && Math.abs(m.livelli) <= 6);
    // a chi: qualità 7 = danno + modifica a chi la usa, 6 e 5 = al bersaglio; mosse di stato: a chi la usa se il
    // bersaglio è sé stesso (0x14 = 7) o il proprio lato, altrimenti al bersaglio
    for (const m of d.modifiche) m.aChiLaUsa = d.qualita === 7 || (d.qualita !== 6 && d.qualita !== 5 && (d.bersaglio === 7 || d.bersaglio === 12 || d.bersaglio === 1));
  }
  return d;
}

export async function caricaDati(rom, guida = null) {
  const diag = {};

  // ---------------------------------------------------------------- Pokémon
  const personal = await rom.narc(PERSONAL);
  if (!personal) throw new Error('tabella dei Pokémon non trovata nella ROM');
  // abilità: un byte ciascuna (giochi originali) o due byte (la hack ne ha più di 255)?
  const formati = {
    u8: (v) => [v[0x18], v[0x19], v[0x1a]],
    u16: (v) => [v[0x18] | (v[0x19] << 8), v[0x1a] | (v[0x1b] << 8), v[0x1c] | (v[0x1d] << 8)],
  };
  let formatoAbilita = 'u8';
  if (guida) {
    const punti = {};
    for (const [nome, f] of Object.entries(formati)) {
      let ok = 0;
      for (let d = 1; d <= 649; d++) {
        const m = guida.mon.get(d);
        if (!m) continue;
        const [a1, a2, h] = f(personal.voce(d));
        const attese = [m.a[0], m.a[1] ?? m.a[0], m.h ?? 0];
        if (a1 === attese[0] && a2 === attese[1] && (h === attese[2] || (!m.h && h === a1))) ok++;
      }
      punti[nome] = ok;
    }
    formatoAbilita = punti.u16 > punti.u8 ? 'u16' : 'u8';
    diag.abilita = { ...punti, scelto: formatoAbilita };
  }
  const specie = (i) => {
    if (i <= 0 || i >= personal.numero) return null;
    const v = personal.voce(i);
    const [a1, a2, h] = formati[formatoAbilita](v);
    // peso in ettogrammi a 0x26 (Bulbasaur 69 = 6,9 kg): serve a Pesobomba, Colpo Basso...
    return { stat: stat(v), tipi: v[6] === v[7] ? [v[6]] : [v[6], v[7]], abilita: [a1, a2, h], crescita: v[0x15], peso: v[0x26] | (v[0x27] << 8) };
  };

  // ---------------------------------------------------------------- mosse
  // la tabella delle mosse: quella dei giochi originali o, se la hack l'ha spostata, quella che coincide con la guida
  let mosse = await rom.narc(MOSSE_NOTE);
  const puntiMosse = (narc) => {
    if (!guida || !narc || narc.numero < 500) return 0;
    let ok = 0;
    for (const [id, m] of Object.entries(guida.D.moves)) {
      if (+id >= narc.numero) continue;
      const v = narc.voce(+id);
      if (v.length < 6) continue;
      const x = datiMossa(v);
      if (x.tipo === m[1] && x.cat === m[2] && x.pot === m[3] && x.pp === m[5]) ok++;
    }
    return ok;
  };
  if (guida) {
    diag.mosse = { [MOSSE_NOTE]: puntiMosse(mosse), totaleGuida: Object.keys(guida.D.moves).length };
    if (diag.mosse[MOSSE_NOTE] < diag.mosse.totaleGuida * 0.8) {
      for (const [p, [a, b]] of rom.file) {
        if (p === MOSSE_NOTE || b - a < 15_000 || b - a > 200_000) continue;
        const n = await rom.narc(p);
        const pt = puntiMosse(n);
        if (pt > diag.mosse[MOSSE_NOTE]) { mosse = n; diag.mosse.altra = { percorso: p, punti: pt }; break; }
      }
    }
  }
  const mossa = (id) => (mosse && id > 0 && id < mosse.numero && mosse.voce(id).length >= 6 ? datiMossa(mosse.voce(id)) : null);

  // ---------------------------------------------------------------- nomi (nella lingua della ROM)
  const nomi = { specie: [], mosse: [], abilita: [], strumenti: [], nature: [], luoghi: [] };
  let lingua = 'en';
  const testi = await rom.narc(TESTI);
  const lunghi = [];          // i file con tante righe (per cercare poi le descrizioni di mosse e abilità)
  let fileMosse = -1, fileAbilita = -1;
  if (testi) {
    for (let i = 0; i < testi.numero; i++) {
      const r = leggiTesti(testi.voce(i));
      if (!r || r.length < 2) continue;
      if (r.length >= 150) lunghi.push({ i, r });
      if (r.length >= 40) {
        const percorsi = r.reduce((n, x) => n + (PERCORSO.test(pulisci(x)) ? 1 : 0), 0);
        if (percorsi >= 10 && percorsi > (nomi.luoghiPercorsi ?? 0)) { nomi.luoghi = r.map(pulisci); nomi.luoghiPercorsi = percorsi; nomi.luoghiFile = i; }
      }
      if (!nomi.abilita.length && r.length >= 160 && TANFO.has(r[1])) fileAbilita = i;
      if (!nomi.mosse.length && r.length >= 500 && BOTTA[r[1]]) fileMosse = i;
      if (!nomi.specie.length && r.length >= 650 && r[25] === 'Pikachu' && r[1]?.length > 3) nomi.specie = r;
      else if (!nomi.mosse.length && r.length >= 500 && BOTTA[r[1]]) { nomi.mosse = r; lingua = BOTTA[r[1]]; }
      else if (!nomi.abilita.length && r.length >= 160 && TANFO.has(r[1])) nomi.abilita = r;
      else if (!nomi.strumenti.length && r.length >= 600 && r[1] === 'Master Ball') nomi.strumenti = r;
      else if (!nomi.nature.length && r.length === 25 && ARDITA.has(r[0])) nomi.nature = r;
    }
  }
  // descrizioni delle mosse: un file con (quasi) lo stesso numero di righe dei nomi, fatto di frasi, vicino a quello dei nomi
  const mediaLunghezza = (r) => { const c = r.slice(1, 120).filter(Boolean); return c.length ? c.reduce((a, x) => a + x.length, 0) / c.length : 0; };
  const cercaDescrizioni = (fileNomi, quante) => lunghi
    .filter(({ i, r }) => i !== fileNomi && Math.abs(r.length - quante) <= 10 && mediaLunghezza(r) > 25)
    .sort((a, b) => Math.abs(a.i - fileNomi) - Math.abs(b.i - fileNomi))[0];
  const descr = cercaDescrizioni(fileMosse, nomi.mosse.length);
  // descrizioni delle abilità: come per le mosse, vicino al file dei nomi delle abilità
  const descrAb = nomi.abilita.length ? cercaDescrizioni(fileAbilita, nomi.abilita.length) : null;
  nomi.descrAbilita = descrAb ? descrAb.r.map((x) => x.replace(/\s*\n\s*/g, ' ').trim()) : [];
  nomi.descrMosse = descr ? descr.r.map((x) => x.replace(/\s*\n\s*/g, ' ').trim()) : [];
  diag.testi = Object.fromEntries(Object.entries(nomi).map(([k, v]) => [k, v.length]));
  if (descr) diag.descrizioniMosse = { file: descr.i, nomi: fileMosse, esempio: nomi.descrMosse[1] };
  if (descrAb) diag.descrizioniAbilita = { file: descrAb.i, nomi: fileAbilita, esempio: nomi.descrAbilita[1] };
  // per verificare la lettura degli effetti: Danzaspada (Att +2 a sé), Ruggito (Att −1), Bullo, Zuffa, Nitrocarica
  diag.effettiMosse = Object.fromEntries([14, 45, 207, 370, 488].map((id) => [id, mossa(id) && { q: mossa(id).qualita, m: mossa(id).modifiche, p: mossa(id).priorita }]));
  diag.lingua = lingua;
  diag.esempi = { specie: [1, 25, 809, 1000].map((i) => nomi.specie[i] ?? null), mosse: [1, 33, 85].map((i) => nomi.mosse[i] ?? null) };

  // ---------------------------------------------------------------- zone: numero della zona -> nome del luogo
  // Le intestazioni delle zone dicono quale riga dei nomi dei luoghi usare. Dimensione e campo si cercano: sono quelli
  // che per le zone dei percorsi 12-23 danno proprio "Percorso 12"... "Percorso 23".
  let nomeZona = () => null;
  let quanteZone = 0;
  const zd = nomi.luoghi.length ? await rom.narc(ZONE) : null;
  const numeroPercorso = (riga) => +(PERCORSO.exec(nomi.luoghi[riga] ?? '')?.[1] ?? -1);
  if (zd) {
    let migliore = null;
    const voci = zd.numero === 1 ? [zd.voce(0)] : [...Array(zd.numero).keys()].map((i) => zd.voce(i));
    for (const dim of DIMENSIONI_ZONA) {
      let tutte;
      if (voci.length === 1) tutte = voci[0];
      else if (voci.every((v) => v.length === dim)) { tutte = new Uint8Array(voci.length * dim); voci.forEach((v, i) => tutte.set(v, i * dim)); }
      else continue;
      const quante = Math.floor(tutte.length / dim);
      if (quante <= 475) continue;
      for (const due of [true, false]) {
        for (let o = 0; o < dim - (due ? 1 : 0); o++) {
          const v = (z) => (due ? tutte[z * dim + o] | (tutte[z * dim + o + 1] << 8) : tutte[z * dim + o]);
          let punti = 0;
          for (const [z, n] of Object.entries(ZONE_PERCORSI)) if (numeroPercorso(v(+z)) === n) punti++;
          if (punti >= 8 && (!migliore || punti > migliore.punti)) migliore = { punti, dim, o, due, v, quante };
        }
      }
    }
    diag.zone = { file: ZONE, voci: zd.numero, dimFile: voci[0]?.length, nomiLuoghi: nomi.luoghi.length, fileNomi: nomi.luoghiFile,
      esempi: nomi.luoghi.slice(1, 6), campo: migliore ? `${migliore.dim} byte, 0x${migliore.o.toString(16)} ${migliore.due ? 'u16' : 'u8'} (${migliore.punti}/12)` : 'non trovato' };
    if (migliore) {
      quanteZone = migliore.quante;
      nomeZona = (z) => (z > 0 && z < migliore.quante ? nomi.luoghi[migliore.v(z)] || null : null);
    }
  } else diag.zone = { nomiLuoghi: nomi.luoghi.length, fileNomi: nomi.luoghiFile, file: nomi.luoghi.length ? 'non trovato' : '-' };

  // ---------------------------------------------------------------- numero di Pokédex di ogni posizione della tabella
  // (per gli sprite): fino al #649 coincide; per i Pokémon aggiunti dalla hack si riconoscono confrontando
  // statistiche e tipi con la guida
  const nazionale = new Map();
  for (let i = 1; i <= Math.min(649, personal.numero - 1); i++) nazionale.set(i, i);
  if (guida) {
    const perFirma = new Map();
    for (let i = 650; i < personal.numero; i++) {
      const s = specie(i);
      const firma = s.stat.join(',') + '|' + s.tipi.join(',');
      if (!perFirma.has(firma)) perFirma.set(firma, i);
    }
    for (const [d, m] of guida.mon) {
      if (d <= 649) continue;
      const i = perFirma.get(m.s.join(',') + '|' + m.t.join(','));
      if (i != null && !nazionale.has(i)) nazionale.set(i, d);
    }
    diag.nazionali = nazionale.size;
  }

  // ---------------------------------------------------------------- forme (regionali, Mega...)
  // Ogni voce dice dove iniziano le voci delle sue forme (u16 a 0x1C) e quante sono (0x20): la forma f > 0 della specie
  // i è la voce inizio + f - 1. La voce della guida si riconosce confrontando statistiche e tipi.
  const indiceForma = (i, f = 0) => {
    if (!f || i <= 0 || i >= personal.numero) return i;
    const v = personal.voce(i);
    const inizio = v[0x1c] | (v[0x1d] << 8), quante = v[0x20];
    return inizio && f < quante && inizio + f - 1 < personal.numero ? inizio + f - 1 : i;
  };
  const firma = (st, tp) => st.join(',') + '|' + tp.join(',');
  // la guida numera i Pokémon col numero interno della ROM ("numero-forma", es. Mudsdale "754-0" anche se è il #750)
  const guidaPerIndice = new Map();
  for (const m of guida?.D?.mons ?? []) {
    const i = parseInt(m.k, 10);
    if (!guidaPerIndice.has(i)) guidaPerIndice.set(i, []);
    guidaPerIndice.get(i).push(m);
  }
  /** La voce della guida (chiave "numero-forma") per la specie i nella forma f, o null. */
  const chiave = (i, f = 0) => {
    const lista = guidaPerIndice.get(i) ?? [];
    if (f) {
      const idx = indiceForma(i, f);
      const sp = idx !== i && specie(idx);
      // più voci con le stesse statistiche e tipi (Gigamax, Pikachu con il cappello...): prima quella con lo stesso numero
      const cand = sp ? lista.filter((x) => firma(x.s, x.t) === firma(sp.stat, sp.tipi)) : [];
      const m = cand.find((x) => x.k === `${i}-${f}`) ?? cand.find((x) => !x.k.endsWith('-0')) ?? cand[0];
      if (m) return m.k;
      if (lista.some((x) => x.k === `${i}-${f}`)) return `${i}-${f}`;
    }
    return lista.some((x) => x.k === `${i}-0`) ? `${i}-0` : null;
  };

  // pesi: si usano solo se tornano per due Pokémon noti (Bulbasaur 6,9 kg, Snorlax 460 kg)
  const pesiOk = specie(1)?.peso === 69 && specie(143)?.peso === 4600;
  diag.pesi = { bulbasaur: specie(1)?.peso, snorlax: specie(143)?.peso, ok: pesiOk };

  return {
    lingua, nomi, specie, mossa, diag, voci: personal.numero, indiceForma, chiave, pesiOk, nomeZona, quanteZone,
    descrMossa: (id) => nomi.descrMosse[id] || '',
    nazionale: (i) => nazionale.get(i) ?? null,
  };
}
