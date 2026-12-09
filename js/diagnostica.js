// Controllo "ROM contro guida": i dati letti dalla ROM coincidono con la guida ufficiale di Boundless Black 2?
// La guida (https://magickappy.github.io/boundless-black-2/docs/) si scarica al momento dal sito dell'autore e
// si usa solo per il confronto: non viene copiata in questo progetto.

const GUIDA = 'https://magickappy.github.io/boundless-black-2/docs/';
const PERCORSO_NOTO = 'a/0/1/6';   // statistiche base in Nero 2 / Bianco 2 originali

/** Pokémon della guida: numero di Pokédex -> { nome, stat [PS, Att, Dif, AttSp, DifSp, Vel], tipi } */
export async function datiGuida() {
  const html = await (await fetch(GUIDA, { cache: 'no-cache' })).text();
  const i = html.indexOf('id="dexdata"');
  if (i < 0) throw new Error('dexdata non trovato nella guida');
  const a = html.indexOf('>', i) + 1;
  const D = JSON.parse(html.slice(a, html.indexOf('</script>', a)));
  const per = new Map();
  const mon = new Map();
  for (const m of D.mons) {
    if (m.k.endsWith('-0') && !per.has(m.d)) { per.set(m.d, { nome: m.n, stat: m.s, tipi: m.t }); mon.set(m.d, m); }
  }
  return { per, tipi: D.types, D, mon };
}

/** Le 6 statistiche di una voce della ROM, nell'ordine della guida (la ROM ha la Velocità al 4° posto). */
function statDaRom(v) {
  return [v[0], v[1], v[2], v[4], v[5], v[3]];
}

function punteggio(narc, guida, quanti) {
  let ok = 0;
  for (let d = 1; d <= quanti && d < narc.numero; d++) {
    const g = guida.per.get(d);
    const v = narc.voce(d);
    if (g && v.length >= 8 && statDaRom(v).every((x, j) => x === g.stat[j])) ok++;
  }
  return ok;
}

/**
 * I Pokémon che non coincidono al loro numero: li cerco in tutta la tabella (la hack può averli messi
 * dopo le forme alternative). Prima per statistiche + tipi, poi solo per statistiche.
 */
function cercaSpostati(narc, guida) {
  const perFirma = new Map();
  const perStat = new Map();
  for (let i = 0; i < narc.numero; i++) {
    const v = narc.voce(i);
    if (v.length < 8) continue;
    const s = statDaRom(v).join(',');
    const f = s + '|' + v[6] + ',' + v[7];
    (perFirma.get(f) ?? perFirma.set(f, []).get(f)).push(i);
    (perStat.get(s) ?? perStat.set(s, []).get(s)).push(i);
  }
  let cercati = 0, trovati = 0, soloStat = 0;
  const scarti = new Map();
  const mappa = new Map();   // numero di Pokédex -> posizione nella tabella della ROM
  const esempi = [];
  const mancanti = [];
  for (const [d, g] of guida.per) {
    const v = d < narc.numero ? narc.voce(d) : null;
    if (v && statDaRom(v).every((x, j) => x === g.stat[j])) continue;
    cercati++;
    const s = g.stat.join(',');
    const t2 = g.tipi[1] ?? g.tipi[0];
    let indici = perFirma.get(s + '|' + g.tipi[0] + ',' + t2);
    if (indici) trovati++;
    else if ((indici = perStat.get(s))) soloStat++;
    if (indici) {
      mappa.set(d, indici[0]);
      const scarto = indici[0] - d;
      scarti.set(scarto, (scarti.get(scarto) ?? 0) + 1);
      if (esempi.length < 12) esempi.push({ d, nome: g.nome, indici: indici.slice(0, 4) });
    } else if (mancanti.length < 12) {
      mancanti.push({ d, nome: g.nome });
    }
  }
  const scartiComuni = [...scarti].sort((a, b) => b[1] - a[1]).slice(0, 5);
  return { cercati, trovati, soloStat, scartiComuni, esempi, mancanti, mappa };
}

/** Cerca nella ROM la tabella delle statistiche base e la confronta con la guida. */
export async function confronta(rom, guida, avanzamento = () => {}) {
  // 1. il percorso dei giochi originali; 2. altrimenti tutti i NARC di dimensione plausibile
  const candidati = [PERCORSO_NOTO, ...[...rom.file.entries()]
    .filter(([p, [a, b]]) => p !== PERCORSO_NOTO && b - a > 40_000 && b - a < 4_000_000)
    .map(([p]) => p)];
  let migliore = null;
  for (let i = 0; i < candidati.length; i++) {
    avanzamento(i, candidati.length);
    const narc = await rom.narc(candidati[i]);
    if (!narc || narc.numero < 650) continue;
    const dim = narc.voce(1).length;
    if (dim < 0x20 || dim > 0x200) continue;
    const p = punteggio(narc, guida, 100);
    if (!migliore || p > migliore.p) migliore = { percorso: candidati[i], narc, p, dim };
    if (p >= 95) break;
  }
  if (!migliore || migliore.p === 0) return { trovato: false, provati: candidati.length };

  const { narc } = migliore;
  let stat = 0, tipi = 0, totale = 0;
  const diversi = [];
  for (const [d, g] of guida.per) {
    if (d >= narc.numero) continue;
    totale++;
    const v = narc.voce(d);
    const s = statDaRom(v);
    const okStat = s.every((x, j) => x === g.stat[j]);
    const tRom = v[6] === v[7] ? [v[6]] : [v[6], v[7]];
    const okTipi = tRom.length === g.tipi.length && tRom.every((x, j) => x === g.tipi[j]);
    if (okStat) stat++;
    if (okTipi) tipi++;
    if ((!okStat || !okTipi) && diversi.length < 12) {
      diversi.push({ d, nome: g.nome, rom: s, guida: g.stat, tipiRom: tRom.map((x) => guida.tipi[x] ?? x), tipiGuida: g.tipi.map((x) => guida.tipi[x]) });
    }
  }
  // conteggio finale: ogni Pokémon alla sua posizione vera (il suo numero, o quella scelta dalla hack)
  const spostati = cercaSpostati(narc, guida);
  let statTot = 0, tipiTot = 0;
  const tipiDiversi = [];
  for (const [d, g] of guida.per) {
    const proprio = d < narc.numero && statDaRom(narc.voce(d)).every((x, j) => x === g.stat[j]);
    const i = proprio ? d : spostati.mappa.get(d);
    if (i == null) continue;
    statTot++;
    const v = narc.voce(i);
    const tRom = v[6] === v[7] ? [v[6]] : [v[6], v[7]];
    if (tRom.length === g.tipi.length && tRom.every((x, j) => x === g.tipi[j])) tipiTot++;
    else if (tipiDiversi.length < 12) tipiDiversi.push({ d, nome: g.nome, tipiRom: tRom.map((x) => guida.tipi[x] ?? x), tipiGuida: g.tipi.map((x) => guida.tipi[x]) });
  }
  delete spostati.mappa;
  return {
    trovato: true, percorso: migliore.percorso, voci: narc.numero, dimVoce: migliore.dim,
    totale, stat, tipi, diversi, specieGuida: guida.per.size,
    statTot, tipiTot, tipiDiversi, spostati,
  };
}
