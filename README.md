# BB2 Tracker

**🇮🇹 Italiano** · [🇬🇧 English](#english)

Emulatore Nintendo DS nel browser (melonDS) con un tracker per **Pokémon Boundless Black 2**: mentre giochi vedi la tua squadra, quella avversaria, le mosse superefficaci, il Pokédex e gli incontri della zona, nella lingua della tua ROM (italiano o inglese).

> ⚠️ **Nessuna ROM, BIOS o firmware è incluso.** Usa una copia del gioco che possiedi, già patchata con Boundless Black 2. La ROM resta **solo nel tuo browser**: non viene mai inviata a nessun server.
>
> Progetto amatoriale, gratuito, senza pubblicità né donazioni. Non affiliato a Nintendo, Game Freak, Creatures o The Pokémon Company.

## Come si usa

1. Apri il sito **https://zos-xvii.github.io/BB2-Tracker/** e scegli (o trascina) la tua ROM `.nds` già patchata.
2. Si gioca subito; il salvataggio del gioco resta nel browser (si può esportare/importare come file `.sav`).
3. Le ROM caricate restano tra le "ROM recenti", per non doverle scegliere ogni volta.

## Stato del progetto

| Fase | Contenuto | Stato |
|---|---|---|
| 0 | Emulatore, caricamento della ROM, lettura della RAM del DS, confronto dei dati della ROM con la guida ufficiale | ✅ |
| 1 | Menu completo stile melonDS: save state a slot, import/export, tasti e scorciatoie, opzioni degli schermi | ✅ in prova |
| 2 | Lettura della squadra (tua e avversaria) | ✅ in prova |
| 3 | Tracker in lotta: mosse superefficaci, statistiche, abilità | ⏳ |
| 4 | Pokédex e incontri della zona attuale, livelli massimi | ⏳ |
| 5 | Cheat Action Replay pronti da attivare | ⏳ |

## Giocare con melonDS (BB2 Ponte)

Se preferisci giocare in **melonDS** sul tuo PC (più veloce, JIT, grafica in alta risoluzione), il tracker può leggere i dati da lì con **BB2 Ponte** (`ponte/`), un piccolo programma per Windows:

1. scarica `BB2-Ponte.exe` dalle [Release](https://github.com/zOS-XVII/BB2-Tracker/releases/latest), avvialo e lascia aperta la sua finestra;
2. apri melonDS con la tua ROM;
3. nella pagina scegli **Gioca con melonDS** e carica la stessa ROM (solo per i dati del tracker).

Il ponte **legge soltanto** la RAM del DS emulato da melonDS (non scrive niente e non tocca altri programmi) e risponde solo sul tuo PC (`127.0.0.1:47123`). L'`.exe` delle Release è compilato da GitHub Actions da questo codice ([`.github/workflows/ponte.yml`](.github/workflows/ponte.yml)); nelle note c'è il suo hash SHA-256. Non è ancora firmato: Windows può mostrare «PC protetto da Windows» → *Ulteriori informazioni* → *Esegui comunque*. Compilarlo da sé: `dotnet publish -c Release -o dist` nella cartella `ponte/` (serve .NET 10 SDK; l'`.exe` che esce non richiede .NET installato).

## Avviarlo in locale

Serve un qualsiasi server statico (i moduli JavaScript non si aprono da `file://`):

```sh
python -m http.server 8000
# poi apri http://localhost:8000
```

## Come funziona (in breve)

- L'emulazione è fatta da **melonDS** tramite **EmulatorJS** (WebAssembly).
- Il tracker legge la RAM del DS direttamente dalla memoria dell'emulatore, la trova confrontandola con l'intestazione e il codice della ROM.
- I dati di Pokémon, mosse e abilità si leggono **dalla tua ROM**: corrispondono sempre alla tua versione e alla sua lingua. La guida ufficiale di Boundless Black 2 si usa solo per verificare che la lettura sia corretta (si scarica al momento dal sito dell'autore).

## Crediti

- **[melonDS](https://melonds.kuribo64.net/)** di Arisotura e collaboratori: l'emulatore DS (GPL v3).
- **[EmulatorJS](https://emulatorjs.org/)** e il nucleo libretro di melonDS: l'emulatore nel browser (GPL v3).
- **[Pokémon Boundless Black 2](https://magickappy.github.io/boundless-black-2/)** di **magickappy**: la hack per cui è pensato il tracker.
- **[Poly](https://www.twitch.tv/poly)**: l'idea del tracker, ispirata al tracker che si vede nelle sue run di Kaizo IronMON.
- La sfida **IronMON** e la sua community, che hanno reso popolari i tracker per i giochi Pokémon.
- **[PokeAPI](https://github.com/PokeAPI/pokeapi)**: nomi e descrizioni degli strumenti in italiano e inglese (`data/strumenti.json`) e gli sprite.
- **[PokémonDB](https://pokemondb.net/black-white-2/tms)**: dove si trovano le MT/MN in Nero 2 / Bianco 2 (`data/mt.json`).

Pokémon e tutti i nomi correlati sono marchi di Nintendo, Game Freak, Creatures e The Pokémon Company.

## Licenza

[GNU GPL v3](LICENSE): puoi usare, studiare, modificare e ridistribuire il codice, a patto di mantenere la stessa licenza e rendere disponibile il sorgente.

---

<a id="english"></a>
## 🇬🇧 English

In-browser Nintendo DS emulator (melonDS) with a tracker for **Pokémon Boundless Black 2**: while you play you see your team, the opponent's, super-effective moves, the Pokédex and the area's encounters, in your ROM's language (Italian or English).

> ⚠️ **No ROM, BIOS or firmware is included.** Use a copy of the game you own, already patched with Boundless Black 2. The ROM stays **in your browser only**: it is never sent to any server.
>
> Free hobby project, no ads, no donations. Not affiliated with Nintendo, Game Freak, Creatures or The Pokémon Company.

### How to use

1. Open **https://zos-xvii.github.io/BB2-Tracker/** and pick (or drop) your already patched `.nds` ROM.
2. Play right away; the game save stays in the browser (export/import as a `.sav` file).
3. Loaded ROMs are kept under "Recent ROMs", so you don't have to pick them every time.

### Run it locally

Any static server works (JavaScript modules don't load from `file://`):

```sh
python -m http.server 8000
# then open http://localhost:8000
```

### Credits

- **[melonDS](https://melonds.kuribo64.net/)** by Arisotura and contributors: the DS emulator (GPL v3).
- **[EmulatorJS](https://emulatorjs.org/)** and the melonDS libretro core: the in-browser emulator (GPL v3).
- **[Pokémon Boundless Black 2](https://magickappy.github.io/boundless-black-2/)** by **magickappy**: the hack this tracker is made for.
- **[Poly](https://www.twitch.tv/poly)**: the tracker idea, inspired by the tracker seen in Poly's Kaizo IronMON runs.
- The **IronMON** challenge and its community, who made Pokémon trackers popular.
- **[PokeAPI](https://github.com/PokeAPI/pokeapi)**: Italian and English item names and descriptions (`data/strumenti.json`) and sprites.
- **[PokémonDB](https://pokemondb.net/black-white-2/tms)**: where the TMs/HMs are found in Black 2 / White 2 (`data/mt.json`).

Pokémon and all related names are trademarks of Nintendo, Game Freak, Creatures and The Pokémon Company.

### License

[GNU GPL v3](LICENSE).
