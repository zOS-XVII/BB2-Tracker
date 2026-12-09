// BB2 Tracker: scelta della ROM, avvio di melonDS, menu stile melonDS, RAM del DS e controllo ROM contro guida.
import { elencoRom, idRom, prendiRom, rimuoviRom, salvaRom } from './archivio.js';
import { avviaComandi } from './comandi.js';
import { confronta, datiGuida } from './diagnostica.js';
import { avvia } from './emulatore.js';
import { impostaLingua, lang, t } from './lingua.js';
import { trovaRam } from './memoria.js';
import { montaOsd } from './osd.js';
import { RamRemota, statoPonte } from './ponte.js';
import { caricaDati } from './datirom.js';
import { avviaTracker } from './tracker.js';
import { BASE_GUIDA, PONTE_EXE } from './percorsi.js';
import { caricaMt, caricaSprite, caricaStrumenti, creaNomi } from './nomi.js';
import { Rom, giocoRiconosciuto } from './rom.js';
import { DATA, VERSIONE } from './versione.js';

// il programma BB2 Ponte: accanto alla pagina su zOS, dalle Release di GitHub altrove (percorsi.js)
document.querySelectorAll('a[href="ponte/BB2-Ponte.exe"]').forEach((a) => { a.href = PONTE_EXE; });

const $ = (s) => document.querySelector(s);
const stato = { rom: null, ram: null, resoconto: {}, comandi: null };

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
}
function mb(n) {
  return (n / 1048576).toFixed(1) + ' MB';
}

// ------------------------------------------------------------------ testi

function traduci() {
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll('.lingua button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.l === lang())));
  if (stato.rom) mostraRom();
  mostraRam();
  mostraPonte();
  aggiornaBreve();
  if (stato.resoconto.confronto) mostraConfronto(stato.resoconto.confronto);
  stato.comandi?.ridisegna();
  stato.tracker?.ridisegna();
}

// ------------------------------------------------------------------ scelta della ROM

async function mostraRecenti() {
  const ul = $('#recenti');
  let lista = [];
  try { lista = await elencoRom(); } catch { /* IndexedDB non disponibile */ }
  ul.innerHTML = lista.length ? '' : `<li class="muted">${esc(t('nessunaRecente'))}</li>`;
  for (const r of lista) {
    const li = document.createElement('li');
    li.innerHTML = `<button class="btn primario">${esc(t('avvia'))}</button>
      <span><b>${esc(r.nome)}</b><small>${esc(r.codice)} · ${mb(r.dimensione)}</small></span>
      <button class="btn piccolo">${esc(t('rimuovi'))}</button>`;
    const [gioca, , via] = li.children;
    gioca.onclick = async () => { const f = await prendiRom(r.id); if (f) apriRom(f, false); };
    via.onclick = async () => { await rimuoviRom(r.id); mostraRecenti(); };
    ul.appendChild(li);
  }
}

/** EmulatorJS parte una sola volta per pagina: un'altra ROM = ricarica con ?rom=<id> (parte da sola). */
function riapriCon(id) {
  location.href = location.pathname + (id ? '?rom=' + encodeURIComponent(id) : '');
}

async function apriRom(file, salva = true) {
  if (stato.modo === 'melon') return caricaRomDati(file, salva);
  if (stato.rom) {   // già in gioco: la salvo e ricarico la pagina con la nuova
    const r = await new Rom(file).apri();
    const id = await salvaRom(file, r.h).catch(() => null);
    riapriCon(id);
    return;
  }
  const rom = await new Rom(file).apri();
  stato.rom = rom;
  stato.inizio = await rom.inizio();
  stato.romId = idRom(file, rom.h.codice);
  if (salva) { try { await salvaRom(file, rom.h); } catch { /* spazio esaurito: si gioca lo stesso */ } }
  history.replaceState(null, '', location.pathname + '?rom=' + encodeURIComponent(stato.romId) + location.hash);   // #v=...: pagina della guida da aprire
  $('#scelta').hidden = true;
  $('#schermo').hidden = false;
  $('#pannello').hidden = false;
  mostraRom();
  mostraRam();
  forseAvviaTracker();

  const input = $('#file');
  stato.comandi = avviaComandi({
    romId: stato.romId,
    nomeBase: file.name.replace(/\.[^.]+$/, ''),
    barra: $('#menu'),
    recenti: [],
    apriRom: () => input.click(),
    apriRecente: (id) => riapriCon(id),
    mostraPannello: (v) => { $('#pannello').hidden = !v; document.body.classList.toggle('senza-pannello', !v); },
    infoRom: () => `<dl class="info">${$('#info-rom').innerHTML}</dl>`,
  });
  avvia(file, {
    contenitore: '#gioco',
    lingua: lang(),
    idGioco: `BB2-${rom.h.codice}`,
    quandoParte: () => { montaOsd($('#gioco')); stato.comandi.quandoParte(); cercaRam(0); },
  });
}

/** Modalità melonDS: la ROM serve solo per i dati del tracker (Pokémon, mosse...), non parte nessun emulatore. */
async function caricaRomDati(file, salva = true) {
  const rom = await new Rom(file).apri();
  stato.rom = rom;
  stato.inizio = await rom.inizio();
  stato.romId = idRom(file, rom.h.codice);
  if (salva) { try { await salvaRom(file, rom.h); } catch { /* niente */ } }
  try { localStorage.setItem('bb2t:romMelon', stato.romId); } catch { /* niente */ }
  mostraRom();
  mostraPonte();
  forseAvviaTracker();
}

// ------------------------------------------------------------------ modalità melonDS (con BB2 Ponte)

function avviaMelon() {
  stato.modo = 'melon';
  document.body.classList.add('modo-melon');
  history.replaceState(null, '', location.pathname + '?modo=melon' + location.hash);
  $('#scelta').hidden = true;
  $('#pannello').hidden = false;
  $('#carta-ponte').hidden = false;
  mostraRam();
  // la ROM usata l'ultima volta in questa modalità, per i dati del tracker
  let id = null;
  try { id = localStorage.getItem('bb2t:romMelon'); } catch { /* niente */ }
  if (id) prendiRom(id).then((f) => { if (f) caricaRomDati(f, false); }).catch(() => {});
  controllaPonte();
  setInterval(controllaPonte, 1500);
}

async function controllaPonte() {
  const s = await statoPonte();
  stato.ponte = s;
  stato.resoconto.ponte = s;
  if (s?.ram && !stato.ram) {
    stato.ram = new RamRemota();
    stato.resoconto.ram = { ponte: true, titolo: s.titolo, codice: s.codice };
    mostraRam();
    misuraCambiamenti();
    forseAvviaTracker();
  } else if (!s?.ram && stato.ram) {
    stato.ram = null;
    clearInterval(stato.timerCambi);
    mostraRam();
  }
  mostraPonte();
}

function mostraPonte() {
  aggiornaBreve();
  const el = $('#info-ponte');
  if (!el || stato.modo !== 'melon') return;
  const s = stato.ponte;
  const riga = (et, ok, testo) => `<dt>${esc(t(et))}</dt><dd class="${ok ? 'ok' : 'ko'}">${ok ? '✔' : '✖'} ${esc(testo)}</dd>`;
  let html = riga('ponte', !!s, s ? `${s.app} ${s.versione}` : t('ponteNonAttivo'));
  if (s) html += riga('melonds', s.melonds, s.melonds ? `${t('melonTrovato')} (pid ${s.pid})` : t('melonNonTrovato'));
  if (s?.melonds) html += riga('ram', s.ram, s.ram ? `${s.titolo} · ${s.codice}${s.modalita ? ' · ' + s.modalita : ''}` : (s.errore ?? t('ramAttesa')));
  if (s?.ram && stato.rom && stato.rom.h.codice !== s.codice) html += `<dd class="avviso">${esc(t('romDiversa'))}</dd>`;
  if (!stato.rom) html += `<dd class="avviso">${esc(t('romPerDatiAiuto'))}</dd>`;
  el.innerHTML = html;
}

/** La riga piccola sotto il tracker: ponte, melonDS, RAM, ROM (i dettagli sono nel riquadro a scomparsa). */
function aggiornaBreve() {
  const el = $('#breve');
  if (!el) return;
  const pz = (ok, testo) => `<span class="${ok ? 'ok' : 'ko'}">${ok ? '✔' : '✖'} ${esc(testo)}</span>`;
  const parti = [];
  if (stato.modo === 'melon') {
    const s = stato.ponte;
    parti.push(pz(!!s, s ? `${t('ponte')} ${s.versione}` : t('ponteNonAttivo')));
    if (s) parti.push(pz(s.melonds, 'melonDS'));
    if (s?.melonds) parti.push(pz(s.ram, s.ram ? `${t('ram')} · ${s.codice}${s.modalita ? ' ' + s.modalita : ''}` : t('ramAttesa')));
  } else if (stato.rom) {
    parti.push(pz(!!stato.ram, t('ram')));
  }
  if (stato.rom) parti.push(`<span>${esc(stato.rom.nome)}</span>`);
  else if (stato.modo === 'melon') parti.push(`<button class="btn piccolo primario" data-azione="rom">${esc(t('romPerDati'))}</button>`);
  el.innerHTML = parti.join('<span class="sep">·</span>');
}

// ------------------------------------------------------------------ tracker

let guidaInCorso = null;
function guida() {
  guidaInCorso ??= datiGuida().catch(() => null);   // per scegliere i formati dei dati e verificarli (facoltativa)
  return guidaInCorso;
}

// La guida per le pagine tipo wiki: i dati della wiki di Boundless Black 2 (percorsi.js: su zOS /bb2/, altrove guida/)
let wikiInCorso = null;
function guidaWiki() {
  const nomi = ['dex', 'it', 'selvatici', 'allenatori', 'strutture', 'varie'];
  if (wikiInCorso) return wikiInCorso;
  const g2 = fetch('data/guida2.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  wikiInCorso = Promise.all(nomi.map((n) => fetch(BASE_GUIDA + n + '.json').then((r) => { if (!r.ok) throw new Error(n + ' ' + r.status); return r.json(); })))
    .then(async (v) => uniscGuida2(Object.fromEntries(nomi.map((n, i) => [n, v[i]])), await g2))
    .catch((e) => { stato.resoconto.guidaWiki = String(e); return null; });
  return wikiInCorso;
}
/** Aggiunge alla guida della wiki i dati della nuova guida (data/guida2.json): tutor, posizioni delle MT, mosse. */
function uniscGuida2(G, g2) {
  if (!g2) return G;
  for (const [id, m] of Object.entries(g2.mosse ?? {})) G.dex.moves[id] ??= m;
  for (const [en, it] of Object.entries(g2.traduzioni ?? {})) G.it[en] ??= it;
  for (const m of G.dex.mons) {
    const t = g2.imparano?.[m.k];
    if (t) m.tut = t;
    // MT/MN: quelle della nuova guida (più complete), senza perdere quelle che ha solo la wiki
    const tm = g2.mtMon?.[m.k]?.split(' ').map((c) => (c[0] === 'h' ? 'HM' + c.slice(1).padStart(2, '0') : 'TM' + c.padStart(2, '0')))
      .filter((c) => g2.mt?.[c]).map((c) => [c, g2.mt[c].m]);
    if (tm && !m.same) m.tm = [...tm, ...(m.tm ?? []).filter(([s]) => !tm.some(([x]) => x === s))];
  }
  G.guida2 = g2;
  return G;
}
/** La guida nel formato che serve a caricaDati (per scegliere i formati della ROM). */
function guidaPerDati(G) {
  const mon = new Map();
  for (const m of G.dex.mons) if (m.k.endsWith('-0') && !mon.has(+m.d)) mon.set(+m.d, m);
  return { D: G.dex, mon };
}

/** Fa partire il tracker appena c'è la ROM (per i dati); la RAM del DS può arrivare dopo (la guida funziona già). */
async function forseAvviaTracker() {
  if (stato.tracker || stato.avvioTracker || !stato.rom) return;
  stato.avvioTracker = true;
  const el = $('#tracker');
  $('#carta-tracker').hidden = false;
  el.innerHTML = `<p class="muted">${esc(t('caricoDati'))}</p>`;
  try {
    const [G, strumenti, mt, sprite] = await Promise.all([guidaWiki(), caricaStrumenti(), caricaMt(), caricaSprite()]);
    stato.dati ??= await caricaDati(stato.rom, G ? guidaPerDati(G) : await guida());
    // la RAM si legge da dove c'è in quel momento (emulatore nel browser o melonDS col ponte): può mancare o cambiare
    const fonte = {
      leggi: async (a, n) => {
        const r = stato.ram;
        if (!r) throw new Error(t('ramAttesa'));
        return r.remota ? r.leggi(a, n) : r.blocco(a, n);
      },
      dim: () => (stato.ram?.remota ? stato.ponte?.dimRam ?? 0x400000 : 0x400000),
    };
    stato.tracker = avviaTracker(fonte, stato.dati, el, { nomi: creaNomi(stato.dati, G, strumenti), G, mt, sprite, codice: `${stato.rom.h.codice}-${stato.rom.dimensione}` });
    $('#tecnico').open = false;   // da qui in poi conta il tracker: i dettagli tecnici si chiudono
  } catch (e) {
    el.innerHTML = `<p class="ko">${esc(String(e))}</p>`;
  } finally {
    stato.avvioTracker = false;
  }
}

function mostraRom() {
  const { h, nome, dimensione } = stato.rom;
  const g = giocoRiconosciuto(h.codice, h.titolo);
  $('#info-rom').innerHTML = `
    <dt>${esc(t('rom'))}</dt><dd>${esc(nome)}</dd>
    <dt>${esc(t('gioco'))}</dt><dd>${esc(g.gioco ?? h.titolo)} <span class="muted">(${esc(g.regione)})</span></dd>
    <dt>${esc(t('codice'))}</dt><dd><code>${esc(h.titolo)} · ${esc(h.codice)}</code></dd>
    <dt>${esc(t('dimensione'))}</dt><dd>${mb(dimensione)} · ${stato.rom.file.size} file</dd>
    ${g.gioco ? '' : `<dd class="avviso">${esc(t('nonRiconosciuto'))}</dd>`}`;
  aggiornaBreve();
  stato.resoconto.rom = { nome, codice: h.codice, titolo: h.titolo, dimensione, file: stato.rom.file.size };
}

// ------------------------------------------------------------------ RAM del DS

function cercaRam(tentativo) {
  const r = trovaRam(stato.inizio);
  stato.resoconto.ram = r.dettagli;
  if (r.ram) {
    stato.ram = r.ram;
    mostraRam();
    misuraCambiamenti();
    forseAvviaTracker();
  } else if (tentativo < 20) {
    setTimeout(() => cercaRam(tentativo + 1), 500);   // il gioco può impiegare un attimo a copiarsi in RAM
  } else {
    mostraRam();
  }
}

/** Legge dalla RAM del DS: dall'emulatore nel browser (subito) o da melonDS attraverso il ponte (rete locale). */
async function leggiRam(indirizzo, n) {
  return stato.ram.remota ? stato.ram.leggi(indirizzo, n) : stato.ram.blocco(indirizzo, n);
}

async function mostraRam() {
  aggiornaBreve();
  const el = $('#info-ram');
  if (!el) return;
  if (!stato.rom && stato.modo !== 'melon') { el.innerHTML = ''; return; }
  if (!stato.ram) {
    const fallita = stato.resoconto.ram && !stato.resoconto.ram.base;
    el.innerHTML = `<dt>${esc(t('ram'))}</dt><dd class="${fallita ? 'ko' : 'muted'}">${esc(fallita ? t('ramNonTrovata') : t('ramAttesa'))}
      ${fallita ? `<small>(${esc(JSON.stringify(stato.resoconto.ram))})</small>` : ''}</dd>`;
    return;
  }
  let intest = '';
  try { intest = new TextDecoder('latin1').decode(await leggiRam(0x027ffe00, 16)).replace(/\0/g, ' '); } catch { /* ponte chiuso */ }
  const dove = stato.ram.remota ? 'melonDS' : `offset 0x${stato.ram.base.toString(16)}`;
  el.innerHTML = `
    <dt>${esc(t('ram'))}</dt><dd class="ok">✔ ${esc(t('ramTrovata'))} <small>(${esc(dove)})</small></dd>
    <dt>${esc(t('intestazioneRam'))}</dt><dd><code>${esc(intest)}</code></dd>
    <dt>${esc(t('contatore'))}</dt><dd><b id="cambi">…</b></dd>`;
}

/** Prova di lettura in tempo reale: quanti byte della RAM cambiano ogni mezzo secondo. */
async function misuraCambiamenti() {
  clearInterval(stato.timerCambi);
  let prima = await leggiRam(0x02000000, 0x400000).catch(() => null);
  stato.timerCambi = setInterval(async () => {
    if (!stato.ram) return;
    const ora = await leggiRam(0x02000000, 0x400000).catch(() => null);
    if (!ora || !prima) { prima = ora; return; }
    let n = 0;
    for (let i = 0; i < ora.length; i += 4) if (ora[i] !== prima[i]) n++;
    prima = ora;
    const el = $('#cambi');
    if (el) el.textContent = `${n * 4} byte / 0,5 s`;
    stato.resoconto.cambi = n * 4;
  }, 500);
}

// ------------------------------------------------------------------ ROM contro guida

const guida_ = () => guida().then((g) => { if (!g) throw new Error('guida non raggiungibile'); return g; });

async function avviaConfronto() {
  if (!stato.rom) { $('#confronto').innerHTML = `<p class="avviso">${esc(t('romPerDatiAiuto'))}</p>`; return; }
  const out = $('#confronto');
  const btn = $('#btn-confronto');
  btn.disabled = true;
  try {
    out.innerHTML = `<p class="muted">${esc(t('scaricoGuida'))}</p>`;
    const guida = await guida_();
    out.innerHTML = `<p class="muted">${esc(t('leggoRom'))} <span id="avanz"></span></p>`;
    const r = await confronta(stato.rom, guida, (i, n) => { const a = $('#avanz'); if (a) a.textContent = `${i + 1}/${n}`; });
    stato.resoconto.confronto = r;
    mostraConfronto(r);
  } catch (e) {
    stato.resoconto.confronto = { errore: String(e) };
    out.innerHTML = `<p class="ko">${esc(String(e))}</p>`;
  } finally {
    btn.disabled = false;
  }
}

function mostraConfronto(r) {
  const out = $('#confronto');
  if (r.errore) { out.innerHTML = `<p class="ko">${esc(r.errore)}</p>`; return; }
  if (!r.trovato) { out.innerHTML = `<p class="ko">${esc(t('tabellaNonTrovata'))} (${r.provati})</p>`; return; }
  const pct = (n) => `${n}/${r.totale} (${Math.round((n / r.totale) * 100)}%)`;
  const sp = r.spostati ?? { cercati: 0 };
  out.innerHTML = `
    <dl class="info">
      <dt>${esc(t('tabellaTrovata'))}</dt><dd><code>${esc(r.percorso)}</code> · ${r.voci} × ${r.dimVoce} byte</dd>
      <dt>${esc(t('statUguali'))}</dt><dd class="${r.statTot === r.totale ? 'ok' : 'avviso'}">${r.statTot === r.totale ? '✔ ' : ''}${pct(r.statTot ?? r.stat)}</dd>
      <dd class="muted piccolo">${r.stat} ${esc(t('alLoroNumero'))} + ${sp.trovati + (sp.soloStat ?? 0)} ${esc(t('inPosizioniHack'))}</dd>
      <dt>${esc(t('tipiUguali'))}</dt><dd class="${r.tipiTot === r.totale ? 'ok' : 'avviso'}">${r.tipiTot === r.totale ? '✔ ' : ''}${pct(r.tipiTot ?? r.tipi)}</dd>
    </dl>
    ${sp.cercati ? `<h4>${esc(t('spostati'))}</h4>
      <ul class="diversi">${sp.esempi.map((x) => `<li>#${x.d} <b>${esc(x.nome)}</b> → ${x.indici.join(', ')}</li>`).join('')}</ul>
      ${sp.mancanti.length ? `<p class="avviso">${esc(t('nonTrovati'))}: ${sp.mancanti.map((x) => '#' + x.d + ' ' + esc(x.nome)).join(', ')}</p>` : ''}` : ''}
    ${r.tipiDiversi?.length ? `<h4>${esc(t('tipiDiversi'))}</h4><ul class="diversi">${r.tipiDiversi.map((x) =>
      `<li>#${x.d} <b>${esc(x.nome)}</b>: ROM [${esc(x.tipiRom.join(', '))}] · ${lang() === 'it' ? 'guida' : 'guide'} [${esc(x.tipiGuida.join(', '))}]</li>`).join('')}</ul>` : ''}`;
}

async function copiaResoconto() {
  if (stato.tracker) stato.resoconto.tracker = stato.tracker.resoconto();
  const testo = JSON.stringify({ quando: new Date().toISOString(), browser: navigator.userAgent, ...stato.resoconto }, null, 1);
  try {
    await navigator.clipboard.writeText(testo);
    const b = $('#btn-copia');
    b.textContent = t('copiato');
    setTimeout(() => { b.textContent = t('copia'); }, 1500);
  } catch {
    prompt('', testo);
  }
}

// ------------------------------------------------------------------ avvio

async function init() {
  document.documentElement.lang = lang();
  document.querySelectorAll('.lingua button').forEach((b) => b.addEventListener('click', () => { impostaLingua(b.dataset.l); traduci(); mostraRecenti(); }));
  const input = $('#file');
  const zona = $('#zona');
  zona.addEventListener('click', () => input.click());
  zona.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') input.click(); });
  input.addEventListener('change', () => { if (input.files[0]) apriRom(input.files[0]); });
  zona.addEventListener('dragover', (e) => { e.preventDefault(); zona.classList.add('sopra'); });
  zona.addEventListener('dragleave', () => zona.classList.remove('sopra'));
  zona.addEventListener('drop', (e) => {
    e.preventDefault();
    zona.classList.remove('sopra');
    const f = e.dataTransfer.files[0];
    if (f) apriRom(f);
  });
  $('#btn-confronto').addEventListener('click', avviaConfronto);
  $('#btn-melon').addEventListener('click', avviaMelon);
  $('#btn-rom-dati').addEventListener('click', () => input.click());
  $('#btn-copia').addEventListener('click', copiaResoconto);
  $('#breve').addEventListener('click', (e) => { if (e.target.closest('[data-azione="rom"]')) input.click(); });
  $('#versione').textContent = `v${VERSIONE} · ${DATA}`;
  stato.resoconto.versione = VERSIONE;
  traduci();
  mostraRecenti();
  window.__bb2 = { stato, apriRom };   // per i test automatici

  // ?modo=melon: torna alla modalità melonDS
  if (new URLSearchParams(location.search).get('modo') === 'melon') { avviaMelon(); return; }
  // ?rom=<id>: riparte da sola con quella ROM (dopo "Apri ROM" o "ROM recenti")
  const id = new URLSearchParams(location.search).get('rom');
  if (id) {
    const f = await prendiRom(id).catch(() => null);
    if (f) apriRom(f, false);
    else history.replaceState(null, '', location.pathname);
  }
}

init();
