// Dove si trovano i dati della guida (wiki di Boundless Black 2) e il programma BB2 Ponte:
// - su zOS la guida è la wiki del sito (/bb2/) e il ponte sta accanto alla pagina;
// - altrove (GitHub Pages, server locale) la guida è una copia dentro il sito (guida/) e il ponte si scarica dalle
//   Release di GitHub, compilato dal codice pubblico.
const suZos = location.hostname === 'josh-xvii.duckdns.org';
export const BASE_GUIDA = new URL(suZos ? '../bb2/' : 'guida/', location.href).href;
export const IMG_GUIDA = BASE_GUIDA + 'img/';
export const PONTE_EXE = suZos ? 'ponte/BB2-Ponte.exe' : 'https://github.com/zOS-XVII/BB2-Tracker/releases/latest/download/BB2-Ponte.exe';
