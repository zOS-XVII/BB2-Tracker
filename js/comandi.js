// Comandi dell'emulatore stile melonDS: barra dei menu, scorciatoie, save state, salvataggi .sav, tasti.
import { eliminaStato, elencoRom, leggiStato, salvaStato, slotOccupati } from './archivio.js';
import * as emu from './emulatore.js';
import { PULSANTI, avviaTastiera, nomeTasto } from './input.js';
import { lang, t } from './lingua.js';
import { creaMenu, dialogo } from './menu.js';
import { TASTI_PREDEFINITI, impostaOpz, opz } from './opzioni.js';
import { DATA, VERSIONE } from './versione.js';

const SLOT = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const DISPOSIZIONI = [
  ['Top/Bottom', 'dispSopraSotto'], ['Bottom/Top', 'dispSottoSopra'], ['Left/Right', 'dispAffiancati'],
  ['Right/Left', 'dispAffiancatiInv'], ['Top Only', 'dispSoloSopra'], ['Bottom Only', 'dispSoloSotto'],
  ['Hybrid Top', 'dispIbridoSopra'], ['Hybrid Bottom', 'dispIbridoSotto'],
];
const DISTANZE = ['0', '1', '8', '64', '90', '126'];
const ROTAZIONI = [0, 90, 180, 270];
const VELOCITA = [2, 3, 4, 0];
const GRAFICHE = [['nitido', 'grNitido'], ['morbido', 'grMorbido'], ['hq2', 'grHq2'], ['hq4', 'grHq4'], ['crt', 'grCrt']];
const SLOT_RIAVVIO = 0;   // slot nascosto: la partita in corso, conservata quando si riavvia per applicare un'opzione

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
}
function scarica(nome, dati, tipo = 'application/octet-stream') {
  const url = URL.createObjectURL(new Blob([dati], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function scegliFile(accetta) {
  return new Promise((ok) => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = accetta;
    i.onchange = () => ok(i.files[0] ?? null);
    i.click();
  });
}
function data(ms) {
  return new Date(ms).toLocaleString(lang() === 'it' ? 'it-IT' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' });
}

/**
 * @param {{romId: string, nomeBase: string, barra: HTMLElement, apriRom: () => void, mostraPannello: (v: boolean) => void,
 *   infoRom: () => string}} ctx
 */
export function avviaComandi(ctx) {
  let annulla = null;   // stato prima dell'ultimo caricamento (F12)
  let occupato = false; // un salvataggio/caricamento di stato in corso: le richieste ripetute si ignorano

  const pronto = () => {
    if (!emu.pronto()) { emu.messaggio(t('attendiAvvio')); return false; }
    return true;
  };

  // ---------------------------------------------------------------- azioni
  const az = {
    premi: (i, giu) => { if (emu.pronto()) emu.premi(i, giu); },
    async salvaStato(n) {
      if (!pronto() || occupato) return;
      occupato = true;
      try {
        const sav = emu.leggiSav();
        await salvaStato(ctx.romId, n, emu.leggiStato(), sav);
        emu.messaggio(t('statoSalvato') + ' ' + n);
        if (opz().savConStato && sav) scarica(nomeSavSlot(n), sav);
      } catch (e) {
        emu.messaggio(t('erroreStato') + ': ' + e.message);
      } finally {
        occupato = false;
      }
    },
    async caricaStato(n) {
      if (!pronto() || occupato) return;
      occupato = true;
      try {
        const st = await leggiStato(ctx.romId, n);
        if (!st) { emu.messaggio(t('slotVuoto') + ' ' + n); return; }
        try { annulla = emu.leggiStato(); } catch { annulla = null; }
        emu.scriviStato(st.dati);
        emu.messaggio(t('statoCaricato') + ' ' + n);
      } finally {
        occupato = false;
      }
    },
    annullaCaricamento() {
      if (!pronto()) return;
      if (!annulla) { emu.messaggio(t('nienteDaAnnullare')); return; }
      const a = annulla;
      annulla = null;
      emu.scriviStato(a);
      emu.messaggio(t('caricamentoAnnullato'));
    },
    avantiVeloce: (attivo) => { if (emu.pronto()) emu.avantiVeloce(attivo); },
    pausa() {
      if (!pronto()) return;
      emu.pausa();
      emu.messaggio(emu.inPausa() ? t('inPausa') : t('ripreso'));
      menu.ridisegna();
    },
    reset() {
      if (!pronto()) return;
      emu.reset();
      emu.messaggio(t('resettato'));
    },
    apriRom: () => ctx.apriRom(),
    schermoIntero: () => emu.schermoIntero(),
    async screenshot() {
      if (!pronto()) return;
      const png = await emu.screenshot();
      scarica(`${ctx.nomeBase}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`, png, 'image/png');
    },
  };
  const tastiera = avviaTastiera(az);

  // ---------------------------------------------------------------- salvataggi e stati su file
  function esportaSav() {
    if (!pronto()) return;
    const sav = emu.leggiSav();
    if (!sav) { emu.messaggio(t('nessunSav')); return; }
    scarica(ctx.nomeBase + '.sav', sav);
  }
  async function importaSav() {
    if (!pronto()) return;
    const f = await scegliFile('.sav,.dsv,.bin');
    if (!f) return;
    if (!confirm(t('confermaImportaSav'))) return;
    emu.scriviSav(new Uint8Array(await f.arrayBuffer()));
    emu.reset();
    emu.messaggio(t('savImportato'));
  }
  function nomeSavSlot(n) {
    return `${ctx.nomeBase} - save${n}.sav`;
  }
  /** Il salvataggio del gioco com'era quando è stato salvato lo stato dello slot. */
  async function esportaSavSlot(n) {
    const st = await leggiStato(ctx.romId, n);
    if (!st?.sav) { emu.messaggio(t('slotSenzaSav') + ' ' + n); return; }
    scarica(nomeSavSlot(n), st.sav);
  }

  /** Alcune opzioni (grafica, multithread) valgono solo riavviando: la partita viene conservata e ripresa. */
  async function riavviaConservando() {
    if (emu.pronto()) {
      try {
        await salvaStato(ctx.romId, SLOT_RIAVVIO, emu.leggiStato(), emu.leggiSav());
        sessionStorage.setItem('bb2t:ripristina', ctx.romId);
      } catch { /* si riavvia comunque */ }
    }
    location.reload();
  }
  async function ripristinaDopoRiavvio() {
    if (sessionStorage.getItem('bb2t:ripristina') !== ctx.romId) return;
    sessionStorage.removeItem('bb2t:ripristina');
    const st = await leggiStato(ctx.romId, SLOT_RIAVVIO);
    if (!st) return;
    emu.scriviStato(st.dati);
    await eliminaStato(ctx.romId, SLOT_RIAVVIO);
    emu.messaggio(t('partitaRipresa'));
  }

  // ---------------------------------------------------------------- impostazioni
  function applica() {
    const o = opz();
    emu.opzioneNucleo('melonds_screen_layout', o.disposizione);
    emu.opzioneNucleo('melonds_screen_gap', o.distanza);
    emu.rotazione(o.rotazione);
    emu.velocita(o.velocita);
    emu.volume(o.muto ? 0 : o.volume);
    emu.applicaGrafica();
    ctx.mostraPannello(o.pannello);
  }
  function cambia(chiave, valore) {
    impostaOpz(chiave, valore);
    if (emu.pronto()) applica();
    else ctx.mostraPannello(opz().pannello);
  }
  /** Cambia un'opzione che vale solo dopo un riavvio (la partita viene conservata). */
  function cambiaERiavvia(chiave, valore) {
    if (opz()[chiave] === valore) return;
    impostaOpz(chiave, valore);
    emu.messaggio(t('riavvioPerApplicare'));
    setTimeout(riavviaConservando, 300);
  }

  // ---------------------------------------------------------------- FPS
  let ultimi = { f: 0, t: performance.now() };
  setInterval(() => {
    const f = emu.fotogrammi();
    const ora = performance.now();
    const val = Math.round(((f - ultimi.f) * 1000) / (ora - ultimi.t));
    ultimi = { f, t: ora };
    emu.mostraFps(opz().mostraFps && emu.pronto() && !emu.inPausa() ? Math.max(0, val) : null);
  }, 1000);

  // ---------------------------------------------------------------- dialoghi
  function dialogoTasti() {
    const disegna = (el) => {
      const tasti = opz().tasti;
      const b = (nome, etichetta = nome) => `<div class="tasto-ds" data-nome="${nome}"><span>${esc(etichetta)}</span>
        <button class="btn piccolo">${esc(nomeTasto(tasti[nome]))}</button></div>`;
      el.innerHTML = `
        <p class="muted piccolo">${esc(t('tastiAiuto'))}</p>
        <div class="ds-mappa">
          <div class="spalle">${b('L')}${b('R')}</div>
          <div class="ds-corpo">
            <div class="croce">${b('Su', '↑')}<div class="riga">${b('Sinistra', '←')}${b('Destra', '→')}</div>${b('Giu', '↓')}</div>
            <div class="ds-schermi"><i></i><i></i></div>
            <div class="abxy">${b('X')}<div class="riga">${b('Y')}${b('A')}</div>${b('B')}</div>
          </div>
          <div class="start">${b('Select')}${b('Start')}</div>
        </div>
        <div class="dialogo-piede"><button class="btn" data-azione="predefiniti">${esc(t('predefiniti'))}</button></div>
        <h4>${esc(t('scorciatoie'))}</h4>${tabellaScorciatoie()}`;
      el.querySelectorAll('.tasto-ds').forEach((box) => {
        const btn = box.querySelector('button');
        btn.addEventListener('click', () => {
          btn.textContent = t('premiTasto');
          btn.classList.add('attesa');
          tastiera.aspettaTasto((code) => {
            if (code !== 'Escape') impostaOpz('tasti', { ...opz().tasti, [box.dataset.nome]: code });
            disegna(el);
          });
        });
      });
      el.querySelector('[data-azione="predefiniti"]').addEventListener('click', () => { impostaOpz('tasti', { ...TASTI_PREDEFINITI }); disegna(el); });
    };
    const d = dialogo(t('tastiTitolo'), '', { largo: true, quandoChiude: () => tastiera.annullaAttesa() });
    disegna(d.el);
  }
  function tabellaScorciatoie() {
    const r = [
      ['Shift + F1…F9', t('scSalva')], ['F1…F9', t('scCarica')], ['F12', t('scAnnulla')],
      ['Tab', t('scVeloce')], ['P', t('scPausa')], ['Ctrl + R', t('scReset')], ['Ctrl + O', t('scApri')],
      ['F10', t('scScreenshot')], ['F11', t('scSchermo')],
    ];
    return `<table class="tab-sc">${r.map(([k, v]) => `<tr><td><kbd>${esc(k)}</kbd></td><td>${esc(v)}</td></tr>`).join('')}</table>`;
  }
  function dialogoInfo() {
    dialogo(t('infoTitolo'), `
      <p><b>BB2 Tracker</b> v${VERSIONE} · ${DATA}</p>
      <p>${esc(t('sottotitolo'))}</p>
      <p>${esc(t('avvisoLegale'))}</p>
      <ul>
        <li><a href="https://melonds.kuribo64.net/" target="_blank" rel="noopener">melonDS</a> — Arisotura (GPL v3)</li>
        <li><a href="https://emulatorjs.org/" target="_blank" rel="noopener">EmulatorJS</a> ${emu.VERSIONE_EJS} (GPL v3)</li>
        <li><a href="https://magickappy.github.io/boundless-black-2/" target="_blank" rel="noopener">Pokémon Boundless Black 2</a> — magickappy</li>
        <li><a href="https://www.twitch.tv/poly" target="_blank" rel="noopener">Poly</a> — ${esc(t('creditoPoly'))}</li>
      </ul>`);
  }

  // ---------------------------------------------------------------- struttura dei menu
  const struttura = () => {
    const o = opz();
    const occupati = slotOccupati(ctx.romId);
    const nomeSlot = (n) => `${t('slot')} ${n}` + (occupati[n] ? ` — ${data(occupati[n])}` : ` — ${t('vuoto')}`);
    return [
      { t: t('mFile'), voci: [
        { t: t('apriRom'), tasto: 'Ctrl+O', fai: az.apriRom },
        { t: t('romRecenti'), sotto: ctx.recenti.length ? ctx.recenti.map((r) => ({ t: r.nome, fai: () => ctx.apriRecente(r.id) })) : [{ t: t('nessunaRecente'), disattiva: true }] },
        '-',
        { t: t('importaSav'), fai: importaSav },
        { t: t('esportaSav'), fai: esportaSav },
        '-',
        { t: t('salvaStato'), sotto: SLOT.map((n) => ({ t: nomeSlot(n), tasto: 'Shift+F' + n, fai: () => az.salvaStato(n) })) },
        { t: t('caricaStato'), sotto: SLOT.map((n) => ({ t: nomeSlot(n), tasto: 'F' + n, disattiva: !occupati[n], fai: () => az.caricaStato(n) })) },
        { t: t('annullaCaricamento'), tasto: 'F12', disattiva: !annulla, fai: az.annullaCaricamento },
        '-',
        { t: t('esportaSavSlot'), sotto: SLOT.map((n) => ({ t: nomeSlot(n), disattiva: !occupati[n], fai: () => esportaSavSlot(n) })) },
        { t: t('savConStato'), spunta: o.savConStato, fai: () => cambia('savConStato', !o.savConStato) },
      ] },
      { t: t('mSistema'), voci: [
        { t: emu.inPausa() ? t('riprendi') : t('pausaVoce'), tasto: 'P', fai: az.pausa },
        { t: t('resetVoce'), tasto: 'Ctrl+R', fai: az.reset },
        '-',
        { t: t('veloceFisso'), spunta: emu.eVeloceFisso(), fai: () => emu.avantiVeloceFisso(!emu.eVeloceFisso()) },
        { t: t('velocitaVoce'), sotto: VELOCITA.map((v) => ({ t: v ? v + '×' : t('massima'), spunta: o.velocita === v, fai: () => cambia('velocita', v) })) },
        '-',
        { t: t('cheatVoce'), disattiva: true, tasto: t('presto') },
        { t: t('infoRomVoce'), fai: () => dialogo(t('infoRomVoce'), ctx.infoRom()) },
        { t: t('screenshotVoce'), tasto: 'F10', fai: az.screenshot },
      ] },
      { t: t('mVista'), voci: [
        { t: t('disposizione'), sotto: DISPOSIZIONI.map(([v, k]) => ({ t: t(k), spunta: o.disposizione === v, fai: () => cambia('disposizione', v) })) },
        { t: t('distanza'), sotto: DISTANZE.map((v) => ({ t: v + ' px', spunta: o.distanza === v, fai: () => cambia('distanza', v) })) },
        { t: t('rotazioneVoce'), sotto: ROTAZIONI.map((v) => ({ t: v + '°', spunta: o.rotazione === v, fai: () => cambia('rotazione', v) })) },
        { t: t('graficaVoce'), sotto: GRAFICHE.map(([v, k]) => ({ t: t(k), spunta: o.grafica === v, fai: () => cambia('grafica', v) })) },
        '-',
        { t: t('schermoInteroVoce'), tasto: 'F11', fai: az.schermoIntero },
        { t: t('mostraOsd'), spunta: o.osd, fai: () => cambia('osd', !o.osd) },
        { t: t('mostraFps'), spunta: o.mostraFps, fai: () => cambia('mostraFps', !o.mostraFps) },
        { t: t('mostraPannello'), spunta: o.pannello, fai: () => cambia('pannello', !o.pannello) },
      ] },
      { t: t('mConfig'), voci: [
        { t: t('tastiVoce'), fai: dialogoTasti },
        { t: t('prestazioni'), sotto: [
          { t: emu.multithreadPossibile() ? t('multithread') : t('multithreadNo'), spunta: emu.multithread(), disattiva: !emu.multithreadPossibile(),
            fai: () => cambiaERiavvia('multithread', !o.multithread) },
        ] },
        { t: t('audioVoce'), sotto: [
          { t: t('muto'), spunta: o.muto, fai: () => cambia('muto', !o.muto) },
          ...[0.25, 0.5, 0.75, 1].map((v) => ({ t: Math.round(v * 100) + '%', spunta: !o.muto && o.volume === v, fai: () => { impostaOpz('muto', false); cambia('volume', v); } })),
        ] },
      ] },
      { t: t('mAiuto'), voci: [
        { t: t('scorciatoie'), fai: () => dialogo(t('scorciatoie'), tabellaScorciatoie()) },
        { t: t('infoTitolo'), fai: dialogoInfo },
      ] },
    ];
  };
  const menu = creaMenu(ctx.barra, struttura);
  ctx.mostraPannello(opz().pannello);
  elencoRom().then((l) => { ctx.recenti = l; }).catch(() => {});

  // avvio automatico (?rom=): senza un clic il browser sospende l'audio e l'emulatore resta fermo
  function controllaAudio() {
    const vel = document.querySelector('#velo');
    if (!emu.audioSospeso()) { vel?.remove(); return; }
    if (vel) return;
    const v = document.createElement('button');
    v.id = 'velo';
    v.className = 'velo';
    v.innerHTML = `<span>▶</span>${esc(t('cliccaPerGiocare'))}`;
    document.querySelector('#gioco').appendChild(v);
    const via = () => {
      emu.riattivaAudio();
      v.remove();
    };
    v.addEventListener('click', via);
    window.addEventListener('keydown', via, { once: true, capture: true });
  }

  return {
    quandoParte() { applica(); menu.ridisegna(); setTimeout(controllaAudio, 800); setTimeout(ripristinaDopoRiavvio, 500); },
    ridisegna: () => menu.ridisegna(),
  };
}

export { PULSANTI };
