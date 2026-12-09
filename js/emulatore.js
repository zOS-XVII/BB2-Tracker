// Emulatore: EmulatorJS con il nucleo melonDS (GPL v3), versione fissata per non avere sorprese.
// La barra di EmulatorJS è nascosta: menu, tastiera e scorciatoie sono nostri (stile melonDS).
import { catturaMemorieWasm } from './memoria.js';
import { opz } from './opzioni.js';
import { fps, osd } from './osd.js';

export const VERSIONE_EJS = '4.2.3';
const DATI_EJS = `https://cdn.emulatorjs.org/${VERSIONE_EJS}/data/`;

// gamepad: mappatura standard di EmulatorJS; tastiera: vuota (la gestisce input.js)
const GAMEPAD = {
  0: 'BUTTON_2', 1: 'BUTTON_4', 2: 'SELECT', 3: 'START', 4: 'DPAD_UP', 5: 'DPAD_DOWN', 6: 'DPAD_LEFT', 7: 'DPAD_RIGHT',
  8: 'BUTTON_1', 9: 'BUTTON_3', 10: 'LEFT_TOP_SHOULDER', 11: 'RIGHT_TOP_SHOULDER',
};

let avviato = false;
const AUDIO = new Set();

/** Tiene traccia dei contesti audio creati dall'emulatore (il browser li sospende senza un clic dell'utente). */
function tracciaAudio() {
  const Originale = window.AudioContext || window.webkitAudioContext;
  if (!Originale || Originale.__bb2) return;
  const Tracciato = class extends Originale {
    constructor(...a) { super(...a); AUDIO.add(this); }
  };
  Tracciato.__bb2 = true;
  window.AudioContext = Tracciato;
  if (window.webkitAudioContext) window.webkitAudioContext = Tracciato;
}
/** true se il browser ha sospeso l'audio: finché non si clicca l'emulatore resta fermo. */
export function audioSospeso() {
  return [...AUDIO].some((c) => c.state === 'suspended');
}
export function riattivaAudio() {
  for (const c of AUDIO) if (c.state === 'suspended') c.resume().catch(() => {});
}

/**
 * Grafica: il nucleo melonDS di EmulatorJS disegna a 256x192 (non include il renderer OpenGL ad alta risoluzione),
 * quindi la qualità si migliora con i filtri (shader) di EmulatorJS: ScaleHQ è pensato per la pixel art.
 */
export const GRAFICA = {
  nitido: { shader: 'disabled', pixel: true },
  morbido: { shader: 'disabled', pixel: false },
  hq2: { shader: '2xScaleHQ.glslp', pixel: false },
  hq4: { shader: '4xScaleHQ.glslp', pixel: false },
  crt: { shader: 'crt-easymode.glslp', pixel: false },
};
function opzioniGrafica() {
  return { melonds_threaded_renderer: multithread() ? 'enabled' : 'disabled' };
}
/** Il multithread serve SharedArrayBuffer, che il browser concede solo a pagine "isolate" (intestazioni COOP/COEP). */
export function multithreadPossibile() {
  return typeof SharedArrayBuffer === 'function' && window.crossOriginIsolated === true;
}
export function multithread() {
  return opz().multithread && multithreadPossibile();
}

/**
 * I messaggi di RetroArch disegnati dentro il gioco ("Fast-Forward.", "State saved...") sono sostituiti dai nostri
 * stile melonDS: li spengo aggiungendo due righe alla configurazione che EmulatorJS scrive per RetroArch.
 */
function spegniMessaggiRetroArch() {
  const prova = () => {
    const GM = window.EJS_GameManager;
    if (!GM) return false;
    if (!GM.prototype.__bb2) {
      const orig = GM.prototype.getRetroArchCfg;
      GM.prototype.getRetroArchCfg = function () {
        return orig.call(this) + ['video_font_enable = "false"', 'menu_enable_widgets = "false"',
          'notification_show_fast_forward = "false"', ''].join('\n');
      };
      GM.prototype.__bb2 = true;
    }
    return true;
  };
  if (prova()) return;
  const t = setInterval(() => { if (prova()) clearInterval(t); }, 5);
  setTimeout(() => clearInterval(t), 60000);
}

/**
 * Avvia il gioco. EmulatorJS si può avviare una sola volta per pagina: per cambiare ROM si ricarica la pagina.
 * @param {File|Blob} file la ROM (già patchata)
 */
export function avvia(file, { contenitore, lingua, idGioco, quandoParte }) {
  if (avviato) throw new Error('emulatore già avviato');
  avviato = true;
  catturaMemorieWasm();   // prima che il nucleo venga caricato
  tracciaAudio();
  spegniMessaggiRetroArch();

  const controlli = { 0: {}, 1: {}, 2: {}, 3: {} };
  for (let i = 0; i < 30; i++) controlli[0][i] = { value: '', value2: GAMEPAD[i] ?? '' };

  const o = opz();
  Object.assign(window, {
    EJS_player: contenitore,
    EJS_core: 'melonds',
    EJS_pathtodata: DATI_EJS,
    EJS_gameUrl: file,
    EJS_gameName: idGioco,          // i salvataggi del gioco nel browser sono legati a questo nome
    EJS_gameID: 1,
    EJS_startOnLoaded: true,
    EJS_language: lingua === 'it' ? 'it-IT' : 'en-US',
    EJS_color: '#2b6cd4',
    EJS_backgroundColor: '#000000',
    EJS_volume: o.muto ? 0 : o.volume,
    EJS_defaultControls: controlli,
    EJS_threads: multithread(),
    EJS_defaultOptions: {
      'save-save-interval': '15',   // salvataggio del gioco nel browser ogni 15 secondi
      'ejs_threads': multithread() ? 'enabled' : 'disabled',
      melonds_screen_layout: o.disposizione,
      melonds_screen_gap: o.distanza,
      melonds_touch_mode: 'Mouse',
      ...opzioniGrafica(),
    },
    EJS_onGameStart: () => {
      sistemaControlli();
      quandoParte?.();
    },
  });
  const s = document.createElement('script');
  s.src = DATI_EJS + 'loader.js';
  document.body.appendChild(s);
}

/** Toglie eventuali tasti da tastiera salvati da EmulatorJS (evita doppi input con input.js). */
function sistemaControlli() {
  const e = ejs();
  if (!e?.controls) return;
  for (let i = 0; i < 30; i++) {
    if (!e.controls[0][i]) e.controls[0][i] = {};
    e.controls[0][i].value = 0;
    if (GAMEPAD[i]) e.controls[0][i].value2 = e.controls[0][i].value2 || GAMEPAD[i];
  }
  try { e.saveSettings(); } catch { /* niente */ }
}

/** L'istanza di EmulatorJS (dopo l'avvio). */
export function ejs() {
  return window.EJS_emulator ?? null;
}
function gm() {
  return ejs()?.gameManager ?? null;
}
export function pronto() {
  return !!ejs()?.started && !!gm();
}

// ------------------------------------------------------------------ comandi

export function premi(indice, giu) {
  gm()?.simulateInput(0, indice, giu ? 1 : 0);
}
export function messaggio(testo) {
  if (opz().osd) osd(testo);
}
export function mostraFps(valore) {
  fps(valore);
}
/** Fotogrammi emulati finora (per gli FPS). */
export function fotogrammi() {
  try { return gm()?.getFrameNum() ?? 0; } catch { return 0; }
}
/** Applica il filtro grafico scelto (al volo, senza riavvio). */
export function applicaGrafica() {
  const g = GRAFICA[opz().grafica] ?? GRAFICA.nitido;
  try { ejs()?.enableShader?.(g.shader); } catch { /* niente */ }
  document.body.classList.toggle('filtro-morbido', !g.pixel);
}
export function inPausa() {
  return !!ejs()?.paused;
}
export function pausa() {
  ejs()?.togglePlaying?.();
}
export function reset() {
  gm()?.restart();
}
let veloce = false;
let veloceFisso = false;
export function avantiVeloce(attivo) {
  const v = attivo || veloceFisso;
  if (v === veloce) return;
  veloce = v;
  gm()?.toggleFastForward(v ? 1 : 0);
}
export function avantiVeloceFisso(attivo) {
  veloceFisso = attivo;
  avantiVeloce(false);
}
export function eVeloceFisso() {
  return veloceFisso;
}
export function velocita(ratio) {
  gm()?.setFastForwardRatio(ratio);
}
export function opzioneNucleo(nome, valore) {
  gm()?.setVariable(nome, String(valore));
}
export function rotazione(gradi) {
  gm()?.setVideoRotation?.({ 0: 0, 90: 1, 180: 2, 270: 3 }[gradi] ?? 0);
}
export function volume(v) {
  const e = ejs();
  if (!e) return;
  e.volume = v;
  e.setVolume?.(v);
}
export function schermoIntero() {
  const e = ejs();
  if (!e) return;
  e.toggleFullscreen?.(!document.fullscreenElement);
}

// ------------------------------------------------------------------ stati e salvataggi

/** Istantanea completa dell'emulatore (save state). */
export function leggiStato() {
  return gm().getState();
}
export function scriviStato(dati) {
  gm().loadState(dati);
}
/** Il salvataggio del gioco (.sav, lo stesso formato di melonDS e delle flashcard). */
export function leggiSav() {
  return gm()?.getSaveFile() ?? null;
}
export function scriviSav(dati) {
  const g = gm();
  const percorso = g.getSaveFilePath();
  const parti = percorso.split('/');
  let p = '';
  for (let i = 0; i < parti.length - 1; i++) {
    if (!parti[i]) continue;
    p += '/' + parti[i];
    if (!g.FS.analyzePath(p).exists) g.FS.mkdir(p);
  }
  if (g.FS.analyzePath(percorso).exists) g.FS.unlink(percorso);
  g.FS.writeFile(percorso, dati);
  g.loadSaveFiles();
}
export async function screenshot() {
  return gm().screenshot();
}
