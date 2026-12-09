// Effetti aggiuntivi delle mosse in breve: le etichette accanto al nome nelle righe delle mosse del tracker.
//
// Quasi tutto viene dai dati della mossa nella ROM (a/0/2/1, 36 byte, letti da datirom.js): problema di stato e
// probabilità, tentennamento, brutto colpo, colpi multipli, assorbe/contraccolpo, cura, priorità, bersaglio (area),
// modifiche delle statistiche. Quello che i campi non dicono (cambio dopo l'attacco, carica, ricarica, KO in un colpo,
// mosse di stato "uniche"...) lo fa lo script della mossa: si riconosce dal numero di sequenza (u16 a 0x10), con
// qualche mossa nuova di Boundless Black 2 riconosciuta dal nome inglese perché riusa una sequenza vecchia.
// Le mosse che fanno solo danno non hanno etichette. La potenza variabile (Ritorno, Colpo Basso...) e i danni fissi
// non hanno etichette: li calcola già la colonna POT.
//
// Ogni etichetta: { t: testo breve, c: classe (colore), d: spiegazione per il title }.

const STAT = [['', 'Att', 'Dif', 'A.Sp', 'D.Sp', 'Vel', 'Prec', 'Elus', 'Tutte'], ['', 'Atk', 'Def', 'SpA', 'SpD', 'Spe', 'Acc', 'Eva', 'All']];
const STAT_LUNGHE = [['', 'Attacco', 'Difesa', 'Attacco Speciale', 'Difesa Speciale', 'Velocità', 'Precisione', 'Elusione', 'tutte le statistiche'],
  ['', 'Attack', 'Defense', 'Sp. Atk', 'Sp. Def', 'Speed', 'accuracy', 'evasion', 'all stats']];

// problema di stato (u16 a 0x08) -> [classe, testo it, testo en, spiegazione it, spiegazione en]
const STATI = {
  1: ['ef-par', 'Paralizza', 'Paralyzes', 'Paralisi', 'Paralysis'],
  2: ['ef-son', 'Addormenta', 'Sleep', 'Sonno', 'Sleep'],
  3: ['ef-con', 'Congela', 'Freezes', 'Congelamento', 'Freeze'],
  4: ['ef-bru', 'Scotta', 'Burns', 'Scottatura', 'Burn'],
  5: ['ef-avv', 'Avvelena', 'Poisons', 'Avvelenamento', 'Poison'],
  6: ['ef-conf', 'Confonde', 'Confuses', 'Confusione', 'Confusion'],
  7: ['ef-conf', 'Infatua', 'Infatuates', 'Infatuazione (solo sesso opposto)', 'Infatuation (opposite gender only)'],
  8: ['ef-neu', 'Intrappola', 'Traps', 'Intrappola e toglie 1/8 dei PS a turno per 4-5 turni', 'Traps and deals 1/8 HP per turn for 4-5 turns'],
  9: ['ef-neu', 'Incubo', 'Nightmare', 'Chi dorme perde 1/4 dei PS a turno', 'A sleeping target loses 1/4 HP per turn'],
  12: ['ef-neu', 'Tormento', 'Torment', 'Non può usare la stessa mossa due volte di fila', 'Cannot use the same move twice in a row'],
  13: ['ef-neu', 'Blocca mossa', 'Disables', 'Blocca l\'ultima mossa usata dal bersaglio per 4 turni', 'Disables the target\'s last move for 4 turns'],
  14: ['ef-son', 'Sonnolenza', 'Drowsy', 'Il bersaglio si addormenta alla fine del turno dopo', 'The target falls asleep at the end of the next turn'],
  15: ['ef-neu', 'Blocca cure', 'Heal Block', 'Il bersaglio non può curarsi per 5 turni', 'The target cannot heal for 5 turns'],
  17: ['ef-neu', 'Svela', 'Identifies', 'Annulla l\'elusione; Normale e Lotta colpiscono gli Spettro (Miracolvista: Psico colpisce i Buio)', 'Ignores evasion; Normal and Fighting hit Ghosts (Miracle Eye: Psychic hits Dark)'],
  18: ['ef-su', 'Semina', 'Seeds', 'Ruba 1/8 dei PS a turno', 'Drains 1/8 HP per turn'],
  19: ['ef-neu', 'Blocca strumenti', 'Embargo', 'Il bersaglio non può usare strumenti per 5 turni', 'The target cannot use items for 5 turns'],
  20: ['ef-neu', 'KO in 3 turni', 'KO in 3 turns', 'Tutti i Pokémon in campo vanno KO dopo 3 turni, se non cambiano', 'All Pokémon on the field faint in 3 turns unless switched out'],
  21: ['ef-su', 'Radici', 'Roots', 'Recupera 1/16 dei PS a turno, ma non può essere cambiato', 'Restores 1/16 HP per turn, but cannot switch out'],
};

// sequenze (u16 a 0x10) -> [testo it, testo en, spiegazione it, spiegazione en, opzioni]
// opzioni: d = solo mosse con danno, s = solo mosse di stato, c = classe, solo = niente etichette dai campi
const SEQ = {
  7: ['Va KO', 'User faints', 'Chi la usa va KO', 'The user faints', { c: 'ef-giu' }],
  8: ['Solo su chi dorme', 'Sleeping target', 'Funziona solo se il bersaglio dorme', 'Works only if the target is asleep'],
  9: ['Copia la mossa', 'Copies move', 'Usa l\'ultima mossa del bersaglio', 'Uses the target\'s last move'],
  17: ['Non manca', 'Never misses', 'Non sbaglia mai (ignora precisione ed elusione)', 'Never misses (ignores accuracy and evasion)'],
  25: ['Azzera modifiche', 'Resets stats', 'Azzera le modifiche alle statistiche di tutti', 'Resets everyone\'s stat changes'],
  26: ['Restituisce ×2', 'Returns ×2', 'Subisce per 2 turni, poi restituisce il doppio dei danni', 'Endures 2 turns, then returns double the damage'],
  27: ['Poi confuso', 'Then confused', 'Attacca per 2-3 turni senza poter cambiare, poi si confonde', 'Attacks for 2-3 turns, then becomes confused', { c: 'ef-giu' }],
  28: ['Fa cambiare', 'Forces switch', 'Costringe il bersaglio a cambiare (in natura fa finire la lotta)', 'Forces the target to switch out (ends wild battles)'],
  30: ['Cambia tipo', 'Changes type', 'Diventa del tipo di una delle sue mosse', 'Becomes the type of one of its moves', { s: 1 }],
  34: ['Monete', 'Coins', 'Sparge monete raccolte a fine lotta', 'Scatters coins picked up after battle'],
  35: ['Speciali ½', 'Special ½', 'Dimezza i danni speciali alla tua squadra per 5 turni', 'Halves special damage to your side for 5 turns'],
  36: ['Scotta/Par./Cong.', 'Brn/Par/Frz', 'Può scottare, paralizzare o congelare', 'May burn, paralyze or freeze', { c: 'ef-bru' }],
  37: ['Cura tutto, dorme', 'Full heal, sleeps', 'Recupera tutti i PS e cura gli stati, poi dorme 2 turni', 'Restores all HP and status, then sleeps 2 turns', { c: 'ef-su' }],
  38: ['KO in un colpo', 'OHKO', 'Manda KO in un colpo (non funziona su livelli più alti)', 'Knocks out in one hit (fails on higher levels)', { c: 'ef-su' }],
  39: ['Carica 1 turno', 'Charges', 'Si carica al primo turno, attacca al secondo', 'Charges on the first turn, attacks on the second'],
  45: ['Danno se manca', 'Crash if miss', 'Se manca, chi la usa perde metà dei PS', 'If it misses, the user loses half its HP', { c: 'ef-giu' }],
  46: ['Blocca i cali', 'No stat drops', 'Impedisce i cali di statistiche alla tua squadra per 5 turni', 'Prevents stat drops on your side for 5 turns'],
  47: ['Brutto colpo +2', 'Crit +2', 'Aumenta molto la probabilità di brutti colpi', 'Greatly raises the critical-hit ratio', { c: 'ef-su' }],
  57: ['Si trasforma', 'Transforms', 'Si trasforma nel bersaglio (mosse con 5 PP)', 'Transforms into the target (moves with 5 PP)'],
  65: ['Fisici ½', 'Physical ½', 'Dimezza i danni fisici alla tua squadra per 5 turni', 'Halves physical damage to your side for 5 turns'],
  75: ['Carica 1 turno', 'Charges', 'Si carica al primo turno, attacca al secondo', 'Charges on the first turn, attacks on the second'],
  78: ['Non manca', 'Never misses', 'Non sbaglia mai', 'Never misses'],
  79: ['Sostituto', 'Substitute', 'Crea un sostituto con 1/4 dei PS', 'Makes a substitute with 1/4 HP'],
  80: ['Ricarica 1 turno', 'Recharge', 'Al turno dopo non può agire', 'Cannot act on the next turn', { c: 'ef-giu' }],
  81: ['Att +1 se colpito', 'Atk +1 if hit', 'Continua a attaccare; l\'Attacco sale quando viene colpito', 'Keeps attacking; Attack rises when hit'],
  82: ['Copia una mossa', 'Copies a move', 'Sostituisce questa mossa con l\'ultima del bersaglio', 'Replaces this move with the target\'s last move'],
  83: ['Mossa a caso', 'Random move', 'Usa una mossa a caso', 'Uses a random move'],
  85: ['Nessun effetto', 'No effect', 'Non fa nulla', 'Does nothing'],
  89: ['Restituisce ×2', 'Returns ×2', 'Restituisce il doppio dei danni fisici subiti nel turno', 'Returns double the physical damage taken this turn'],
  90: ['Ripete l\'ultima', 'Encore', 'Il bersaglio deve ripetere l\'ultima mossa per 3 turni', 'The target must repeat its last move for 3 turns'],
  91: ['Divide i PS', 'Splits HP', 'Somma i PS dei due e li divide a metà', 'Adds both Pokémon\'s HP and splits it evenly'],
  92: ['Solo se dorme', 'While asleep', 'Funziona solo se chi la usa dorme', 'Works only while the user is asleep'],
  93: ['Resiste all\'ultima', 'Resists last', 'Diventa di un tipo che resiste all\'ultima mossa subita', 'Becomes a type that resists the last move taken'],
  94: ['Prossima non manca', 'Next hits', 'La prossima mossa non manca', 'The next move cannot miss'],
  95: ['Impara una mossa', 'Learns move', 'Impara per sempre l\'ultima mossa del bersaglio', 'Permanently learns the target\'s last move'],
  97: ['Mossa a caso', 'Random move', 'Se dorme, usa una delle sue mosse a caso', 'While asleep, uses one of its moves at random'],
  98: ['Porta con sé', 'Destiny Bond', 'Se va KO prima della sua prossima mossa, ci va anche chi l\'ha colpito', 'If it faints before its next move, so does the attacker'],
  100: ['−4 PP', '−4 PP', 'Toglie 4 PP all\'ultima mossa del bersaglio', 'Removes 4 PP from the target\'s last move'],
  101: ['Lascia 1 PS', 'Leaves 1 HP', 'Lascia al bersaglio almeno 1 PS', 'Always leaves the target with at least 1 HP'],
  102: ['Cura la squadra', 'Heals party status', 'Cura i problemi di stato di tutta la squadra', 'Cures the whole party\'s status problems', { c: 'ef-su' }],
  104: ['Colpi crescenti', 'Rising hits', 'Fino a 3 colpi, ognuno più forte (ognuno può mancare)', 'Up to 3 hits, each stronger (each can miss)'],
  105: ['Ruba strumento', 'Steals item', 'Ruba lo strumento del bersaglio', 'Steals the target\'s item', { c: 'ef-su' }],
  106: ['Blocca la fuga', 'No escape', 'Il bersaglio non può fuggire né cambiare', 'The target cannot flee or switch'],
  109: ['Maledizione', 'Curse', 'Spettro: perde 1/2 dei PS e il bersaglio perde 1/4 a turno. Altri: Att e Dif +1, Vel −1', 'Ghost: loses 1/2 HP, target loses 1/4 per turn. Others: Atk and Def +1, Spe −1', { solo: 1 }],
  111: ['Protezione', 'Protects', 'Si protegge dalle mosse per un turno (di fila può fallire)', 'Protects from moves this turn (may fail if repeated)'],
  112: ['Punte', 'Spikes', 'Danni a chi entra nel campo avversario (fino a 3 strati)', 'Damages foes that switch in (up to 3 layers)'],
  115: [['Danni 1/16 a turno', 'Damage 1/16 per turn', 'Ogni turno toglie 1/16 dei PS a chi non è Roccia, Terra o Acciaio', 'Each turn deals 1/16 HP to Pokémon that are not Rock, Ground or Steel', { c: 'ef-giu' }],
    ['Roccia D.Sp ×1,5', 'Rock SpD ×1.5', 'La Difesa Speciale dei Pokémon Roccia è ×1,5', 'Rock-type Pokémon get ×1.5 Sp. Def', { c: 'ef-su' }],
    ['5 turni', '5 turns', 'Tempesta di sabbia per 5 turni (8 con Roccialiscia)', 'Sandstorm for 5 turns (8 with Smooth Rock)']],
  116: ['Resta a 1 PS', 'Endures', 'In questo turno resta con almeno 1 PS', 'Survives this turn with at least 1 HP'],
  117: ['×2 a turno', 'Doubles each turn', 'Attacca per 5 turni, ogni volta più forte', 'Attacks for 5 turns, stronger each time'],
  119: ['×2 se ripetuta', '×2 when repeated', 'Più forte a ogni uso consecutivo', 'Stronger with each consecutive use'],
  124: ['Niente stati', 'Safeguard', 'Protegge la tua squadra dagli stati per 5 turni', 'Protects your side from status for 5 turns'],
  125: ['Scongela', 'Thaws user', 'Scongela chi la usa', 'Thaws the user out'],
  127: ['Passa le modifiche', 'Baton Pass', 'Cambia e passa le modifiche al Pokémon che entra', 'Switches out, passing stat changes on'],
  128: ['×2 su chi cambia', '×2 on switch', 'Doppia potenza se il bersaglio sta cambiando', 'Double power if the target is switching out'],
  129: ['Toglie trappole', 'Clears hazards', 'Libera da Punte, Levitoroccia, Fiocchi Tossici e trappole', 'Removes Spikes, Stealth Rock, Toxic Spikes and binding'],
  132: ['Cura (meteo)', 'Heals (weather)', 'Recupera PS: metà, 2/3 col sole, 1/4 con altri meteo', 'Restores HP: half, 2/3 in sun, 1/4 in other weather', { c: 'ef-su', solo: 1 }],
  135: ['Tipo variabile', 'Variable type', 'Il tipo dipende dal Pokémon', 'Its type depends on the Pokémon'],
  136: [['Acqua ×1,5', 'Water ×1.5', 'Le mosse Acqua fanno ×1,5 di danni', 'Water moves deal ×1.5 damage', { c: 'ef-su' }],
    ['Fuoco ×0,5', 'Fire ×0.5', 'Le mosse Fuoco fanno metà danni', 'Fire moves deal half damage', { c: 'ef-giu' }],
    ['5 turni', '5 turns', 'Pioggia per 5 turni (8 con Rocciaumida). Tuono e Tifone non mancano; Solarraggio ha metà potenza; Mattindoro, Sintesi e Lucelunare curano 1/4', 'Rain for 5 turns (8 with Damp Rock). Thunder and Hurricane never miss; Solar Beam has half power; Morning Sun, Synthesis and Moonlight heal 1/4']],
  137: [['Fuoco ×1,5', 'Fire ×1.5', 'Le mosse Fuoco fanno ×1,5 di danni', 'Fire moves deal ×1.5 damage', { c: 'ef-su' }],
    ['Acqua ×0,5', 'Water ×0.5', 'Le mosse Acqua fanno metà danni', 'Water moves deal half damage', { c: 'ef-giu' }],
    ['5 turni', '5 turns', 'Sole per 5 turni (8 con Rocciacalda). Solarraggio senza carica; nessuno viene congelato; Tuono e Tifone hanno precisione 50%; Mattindoro, Sintesi e Lucelunare curano 2/3', 'Sun for 5 turns (8 with Heat Rock). Solar Beam needs no charge; nobody gets frozen; Thunder and Hurricane have 50% accuracy; Morning Sun, Synthesis and Moonlight heal 2/3']],
  142: ['Att al massimo', 'Max Atk', 'Perde metà dei PS e porta l\'Attacco al massimo', 'Loses half its HP to maximize Attack', { c: 'ef-su', solo: 1 }],
  143: ['Copia modifiche', 'Copies stats', 'Copia le modifiche alle statistiche del bersaglio', 'Copies the target\'s stat changes'],
  144: ['Restituisce ×2', 'Returns ×2', 'Restituisce il doppio dei danni speciali subiti nel turno', 'Returns double the special damage taken this turn'],
  145: ['Carica (Dif +1)', 'Charges (Def +1)', 'Al primo turno si carica alzando la Difesa, attacca al secondo', 'Charges on the first turn raising Defense, attacks on the second'],
  146: ['×2 su Volo/Rimbalzo', '×2 vs Fly/Bounce', 'Doppia potenza su chi è in aria per Volo, Rimbalzo o Cadutalibera', 'Double power against a target in the air (Fly, Bounce, Sky Drop)'],
  147: ['×2 su Fossa', '×2 vs Dig', 'Doppia potenza su chi è sottoterra per Fossa', 'Double power against a target underground (Dig)'],
  148: ['Colpisce fra 2 turni', 'Hits in 2 turns', 'Il colpo arriva due turni dopo', 'The attack lands two turns later'],
  149: ['×2 su Volo/Rimbalzo', '×2 vs Fly/Bounce', 'Doppia potenza su chi è in aria per Volo, Rimbalzo o Cadutalibera', 'Double power against a target in the air (Fly, Bounce, Sky Drop)'],
  150: ['×2 su Minimizzato', '×2 vs Minimize', 'Doppia potenza e non manca su chi ha usato Minimizzato', 'Double power and never misses after Minimize'],
  151: ['Carica 1 turno', 'Charges', 'Si carica al primo turno (col sole attacca subito)', 'Charges on the first turn (attacks at once in sun)'],
  152: ['Non manca con pioggia', 'Sure hit in rain', 'Con la pioggia non manca, col sole è meno precisa', 'Never misses in rain, less accurate in sun'],
  153: ['Fugge', 'Flees', 'Fugge dalle lotte con Pokémon selvatici', 'Flees from wild battles'],
  154: ['Colpo per compagno', 'Hit per ally', 'Un colpo per ogni Pokémon della squadra in grado di lottare', 'One hit per able Pokémon in the party'],
  155: ['In volo 1 turno', 'Flies 1 turn', 'Vola al primo turno (quasi intoccabile), attacca al secondo', 'Flies up on the first turn (hard to hit), attacks on the second'],
  158: ['Solo al primo turno', 'First turn only', 'Funziona solo al primo turno in campo', 'Works only on the first turn in battle'],
  159: ['3 turni, niente sonno', 'Uproar', 'Attacca per 3 turni; nessuno può addormentarsi', 'Attacks for 3 turns; nobody can fall asleep'],
  160: ['Sé Dif/D.Sp +1', 'Self Def/SpD +1', 'Accumula energia (fino a 3 volte) per Sfoghenergia e Introenergia: Difesa e Difesa Speciale +1 a ogni uso', 'Stockpiles (up to 3) for Spit Up and Swallow: Defense and Sp. Def +1 each time', { c: 'ef-su' }],
  162: ['Cura (Accumulo)', 'Heals (Stockpile)', 'Recupera più PS quanto più ha accumulato', 'Restores more HP the more it has stockpiled', { c: 'ef-su', solo: 1 }],
  164: [['Danni 1/16 a turno', 'Damage 1/16 per turn', 'Ogni turno toglie 1/16 dei PS a chi non è Ghiaccio', 'Each turn deals 1/16 HP to Pokémon that are not Ice', { c: 'ef-giu' }],
    ['Bora non manca', 'Blizzard sure hit', 'Con la grandine Bora non manca mai', 'In hail Blizzard never misses'],
    ['5 turni', '5 turns', 'Grandine per 5 turni (8 con Rocciagelo)', 'Hail for 5 turns (8 with Icy Rock)']],
  168: ['Va KO', 'User faints', 'Chi la usa va KO', 'The user faints', { c: 'ef-giu' }],
  170: ['Fallisce se colpito', 'Fails if hit', 'Fallisce se chi la usa viene colpito prima', 'Fails if the user is hit first', { c: 'ef-giu' }],
  171: ['×2 su paralizzato', '×2 vs paralysis', 'Doppia potenza se il bersaglio è paralizzato (e lo cura)', 'Double power against paralysis (and cures it)'],
  172: ['Attira gli attacchi', 'Draws attacks', 'Gli avversari attaccano solo chi la usa (lotte in doppio)', 'Foes target only the user (double battles)'],
  173: ['Mossa dal luogo', 'Move by terrain', 'Diventa una mossa diversa a seconda del luogo', 'Becomes a different move depending on the place'],
  174: ['Prossima Elettro ×2', 'Next Electric ×2', 'La prossima mossa Elettro ha doppia potenza', 'The next Electric move has double power'],
  175: ['Solo attacchi', 'Taunt', 'Il bersaglio può usare solo mosse d\'attacco per 3 turni', 'The target can only use attacking moves for 3 turns'],
  176: ['Alleato ×1,5', 'Ally ×1.5', 'Rinforza la mossa del compagno (×1,5)', 'Boosts the partner\'s move (×1.5)'],
  177: ['Scambia strumenti', 'Swaps items', 'Scambia gli strumenti con il bersaglio', 'Swaps items with the target'],
  178: ['Copia l\'abilità', 'Copies ability', 'Prende l\'abilità del bersaglio', 'Copies the target\'s ability'],
  179: ['Cura ½ il turno dopo', 'Heals ½ next turn', 'Alla fine del turno dopo recupera metà dei PS', 'Restores half HP at the end of the next turn', { c: 'ef-su' }],
  180: ['Mossa di un compagno', 'Ally\'s move', 'Usa a caso una mossa di un altro Pokémon della squadra', 'Uses a random move of another party Pokémon'],
  183: ['Rimanda gli stati', 'Reflects status', 'Rimanda indietro le mosse di stato per un turno', 'Bounces status moves back this turn'],
  184: ['Recupera strumento', 'Recycles', 'Recupera lo strumento usato', 'Recovers a used item'],
  185: ['×2 se colpito prima', '×2 if hit first', 'Doppia potenza se nel turno è già stato colpito', 'Double power if hit earlier this turn'],
  186: ['Rompe gli schermi', 'Breaks screens', 'Distrugge Riflesso e Schermoluce', 'Breaks Reflect and Light Screen'],
  188: ['Toglie strumento', 'Knocks off item', 'Fa cadere lo strumento del bersaglio (potenza ×1,5 se ne ha uno)', 'Knocks off the target\'s item (×1.5 power if it has one)', { c: 'ef-su' }],
  191: ['Scambia abilità', 'Swaps abilities', 'Scambia le abilità con il bersaglio', 'Swaps abilities with the target'],
  192: ['Blocca mosse comuni', 'Imprison', 'Gli avversari non possono usare le mosse che conosce anche lui', 'Foes cannot use moves the user also knows'],
  193: ['Cura i suoi stati', 'Cures own status', 'Cura scottatura, avvelenamento e paralisi', 'Cures its own burn, poison and paralysis', { c: 'ef-su' }],
  194: ['Rancore', 'Grudge', 'Se va KO, l\'ultima mossa di chi l\'ha colpito perde tutti i PP', 'If it faints, the attacker\'s move loses all PP'],
  195: ['Ruba mossa di stato', 'Snatch', 'Ruba l\'effetto della prossima mossa di stato avversaria', 'Steals the effect of the next status move'],
  197: ['Effetto dal luogo', 'Effect by place', 'Effetto aggiuntivo (30%) diverso a seconda del luogo', 'Added effect (30%) that depends on the place'],
  201: ['Elettro ½', 'Electric ½', 'Dimezza la potenza delle mosse Elettro', 'Halves the power of Electric moves'],
  203: ['Tipo dal meteo', 'Type by weather', 'Col meteo cambia tipo e raddoppia la potenza', 'Changes type and doubles power in weather'],
  207: ['Colpisce chi vola', 'Hits flying', 'Colpisce anche chi è in volo', 'Also hits a target in the air'],
  210: ['Fuoco ½', 'Fire ½', 'Dimezza la potenza delle mosse Fuoco', 'Halves the power of Fire moves'],
  213: ['Tipo dal luogo', 'Type by place', 'Cambia tipo a seconda del luogo', 'Changes type depending on the place'],
  214: ['Perde Volante', 'Loses Flying', 'Per questo turno perde il tipo Volante', 'Loses the Flying type for this turn'],
  215: ['Gravità 5 turni', 'Gravity 5 turns', 'Per 5 turni tutti a terra, precisione più alta, niente mosse in volo', 'For 5 turns everyone is grounded, accuracy rises, no flying moves'],
  217: ['×2 su chi dorme', '×2 vs sleeping', 'Doppia potenza se il bersaglio dorme (e lo sveglia)', 'Double power against a sleeping target (wakes it)'],
  220: ['Va KO, cura chi entra', 'Faints, heals next', 'Va KO; il Pokémon che entra è curato del tutto', 'Faints; the incoming Pokémon is fully healed', { c: 'ef-giu' }],
  223: ['Supera Protezione', 'Breaks Protect', 'Colpisce anche chi usa Protezione e la annulla', 'Hits through Protect and lifts it'],
  224: ['Mangia la bacca', 'Eats berry', 'Mangia la bacca del bersaglio e ne prende l\'effetto', 'Eats the target\'s berry and gets its effect', { c: 'ef-su' }],
  225: ['Vel ×2 4 turni', 'Speed ×2', 'Raddoppia la Velocità della tua squadra per 4 turni', 'Doubles your side\'s Speed for 4 turns', { c: 'ef-su' }],
  226: ['+2 a caso', '+2 random', 'Aumenta molto una statistica a caso', 'Sharply raises a random stat', { c: 'ef-su' }],
  227: ['Restituisce ×1,5', 'Returns ×1.5', 'Restituisce 1,5 volte i danni subiti nel turno', 'Returns 1.5× the damage taken this turn'],
  228: ['Poi cambia', 'Then switches', 'Dopo l\'attacco torna nella squadra e ne entra un altro', 'Switches out after attacking'],
  230: ['×2 se agisce dopo', '×2 if last', 'Doppia potenza se agisce dopo il bersaglio', 'Double power if it moves after the target'],
  231: ['×2 se già colpito', '×2 if damaged', 'Doppia potenza se il bersaglio è già stato colpito nel turno', 'Double power if the target was already hit this turn'],
  234: ['Passa il suo stato', 'Passes status', 'Passa il suo problema di stato al bersaglio', 'Passes its status problem to the target'],
  238: ['Scambia Att e Dif', 'Swaps Atk/Def', 'Scambia il proprio Attacco con la Difesa', 'Swaps its Attack and Defense'],
  239: ['Annulla l\'abilità', 'Suppresses ability', 'Annulla l\'abilità del bersaglio', 'Suppresses the target\'s ability'],
  240: ['Niente brutti colpi', 'No crits', 'Niente brutti colpi alla tua squadra per 5 turni', 'No critical hits on your side for 5 turns'],
  241: ['Copia ×1,5', 'Copies ×1.5', 'Usa prima la mossa del bersaglio, con potenza ×1,5', 'Uses the target\'s move first, ×1.5 power'],
  242: ['Copia l\'ultima mossa', 'Copies last move', 'Usa l\'ultima mossa usata in lotta', 'Uses the last move used in battle'],
  243: ['Scambia Att/A.Sp', 'Swaps Atk/SpA', 'Scambia le modifiche di Attacco e Attacco Speciale', 'Swaps Attack and Sp. Atk changes'],
  244: ['Scambia Dif/D.Sp', 'Swaps Def/SpD', 'Scambia le modifiche di Difesa e Difesa Speciale', 'Swaps Defense and Sp. Def changes'],
  246: ['Solo dopo le altre', 'After others', 'Funziona solo dopo aver usato tutte le altre mosse', 'Works only after all other moves were used'],
  247: ['Abilità: Insonnia', 'Ability: Insomnia', 'L\'abilità del bersaglio diventa Insonnia', 'The target\'s ability becomes Insomnia'],
  248: ['Solo se l\'altro attacca', 'If target attacks', 'Funziona solo se il bersaglio sta per usare una mossa d\'attacco', 'Works only if the target is about to attack'],
  249: ['Fiocchi tossici', 'Toxic Spikes', 'Avvelena chi entra nel campo avversario (2 strati: iperveleno)', 'Poisons foes that switch in (2 layers: badly)'],
  250: ['Scambia modifiche', 'Swaps stats', 'Scambia tutte le modifiche alle statistiche con il bersaglio', 'Swaps all stat changes with the target'],
  251: ['Cura ogni turno', 'Heals each turn', 'Recupera 1/16 dei PS a ogni turno', 'Restores 1/16 HP each turn', { c: 'ef-su' }],
  252: ['Levita 5 turni', 'Levitates', 'Immune alle mosse Terra per 5 turni', 'Immune to Ground moves for 5 turns'],
  254: ['Contraccolpo ¼ PS', 'Recoil ¼ HP', 'Perde 1/4 dei PS massimi', 'Loses 1/4 of max HP', { c: 'ef-giu', solo: 1 }],
  255: ['Sott\'acqua 1 turno', 'Dives 1 turn', 'Si immerge al primo turno (quasi intoccabile), attacca al secondo', 'Dives on the first turn (hard to hit), attacks on the second'],
  256: ['Sottoterra 1 turno', 'Digs 1 turn', 'Scava al primo turno (quasi intoccabile), attacca al secondo', 'Digs on the first turn (hard to hit), attacks on the second'],
  257: ['×2 su Sub', '×2 vs Dive', 'Doppia potenza su chi è sott’acqua per Sub', 'Double power against a target underwater (Dive)'],
  258: ['Toglie schermi e trappole', 'Clears screens', 'Toglie schermi e trappole dal campo del bersaglio', 'Clears screens and hazards from the target\'s side'],
  259: ['Lenti prima 5 turni', 'Slow first', 'Per 5 turni agisce prima chi è più lento', 'For 5 turns slower Pokémon move first'],
  260: ['Non manca con grandine', 'Sure hit in hail', 'Con la grandine non manca', 'Never misses in hail'],
  261: ['×2 su Sub', '×2 vs Dive', 'Doppia potenza su chi è sott’acqua per Sub', 'Double power against a target underwater (Dive)'],
  263: ['In volo 1 turno', 'Bounces 1 turn', 'Salta al primo turno (quasi intoccabile), attacca al secondo', 'Springs up on the first turn (hard to hit), attacks on the second'],
  265: ['Solo sesso opposto', 'Opposite gender', 'Funziona solo sul sesso opposto', 'Works only on the opposite gender'],
  266: ['Rocce a chi entra', 'Rocks on entry', 'Danni (secondo il tipo Roccia) a chi entra nel campo avversario', 'Rock-type damage to foes that switch in'],
  268: ['Tipo dallo strumento', 'Type by item', 'Il tipo dipende dallo strumento tenuto', 'Its type depends on the held item'],
  270: ['Va KO, cura chi entra', 'Faints, heals next', 'Va KO; il Pokémon che entra è curato del tutto (anche i PP)', 'Faints; the incoming Pokémon is fully healed (PP too)', { c: 'ef-giu' }],
  272: ['Sparisce 1 turno', 'Vanishes 1 turn', 'Sparisce al primo turno, attacca al secondo superando Protezione', 'Vanishes on the first turn, strikes through Protect on the second'],
  278: ['Blocca mosse ad area', 'Wide Guard', 'Protegge la squadra dalle mosse ad area per un turno', 'Protects your side from spread moves this turn'],
  279: ['Media Dif/D.Sp', 'Averages defenses', 'Fa la media di Difesa e Difesa Speciale con il bersaglio', 'Averages Defense and Sp. Def with the target'],
  280: ['Media Att/A.Sp', 'Averages attacks', 'Fa la media di Attacco e Attacco Speciale con il bersaglio', 'Averages Attack and Sp. Atk with the target'],
  281: ['Scambia Dif/D.Sp 5 turni', 'Wonder Room', 'Per 5 turni Difesa e Difesa Speciale si scambiano', 'For 5 turns Defense and Sp. Def are swapped'],
  282: ['Colpisce la Dif', 'Hits Defense', 'Speciale, ma i danni si calcolano sulla Difesa del bersaglio', 'Special, but damage uses the target\'s Defense'],
  283: ['×2 su avvelenato', '×2 vs poisoned', 'Doppia potenza se il bersaglio è avvelenato', 'Double power if the target is poisoned'],
  284: ['Peso −100 kg', 'Weight −100 kg', 'Il peso cala di 100 kg', 'Weight drops by 100 kg'],
  285: ['Levitazione 3 turni', 'Levitates target', 'Il bersaglio fluttua per 3 turni: ogni mossa lo colpisce', 'The target floats for 3 turns: every move hits it'],
  287: ['Abbatte a terra', 'Grounds target', 'Il bersaglio cade a terra: le mosse Terra lo colpiscono', 'The target falls to the ground: Ground moves hit it'],
  289: ['Colpisce anche i vicini', 'Splashes', 'Ferisce un po\' anche i Pokémon vicini al bersaglio', 'Also hurts Pokémon next to the target'],
  292: ['Solo tipi in comune', 'Shared type only', 'Colpisce solo chi ha un tipo in comune con chi la usa', 'Only hits Pokémon sharing a type with the user'],
  294: ['Diventa Acqua', 'Becomes Water', 'Il bersaglio diventa di tipo Acqua', 'The target becomes Water type'],
  297: ['Usa l\'Att del bersaglio', 'Uses target\'s Atk', 'I danni si calcolano con l\'Attacco del bersaglio', 'Damage uses the target\'s Attack'],
  298: ['Abilità: Disinvoltura', 'Ability: Simple', 'L\'abilità del bersaglio diventa Disinvoltura', 'The target\'s ability becomes Simple'],
  299: ['Dà la sua abilità', 'Gives ability', 'Il bersaglio prende l\'abilità di chi la usa', 'The target gets the user\'s ability'],
  300: ['Fa agire subito', 'Target next', 'Il bersaglio agisce subito dopo', 'The target moves right after'],
  301: ['×2 se usata insieme', '×2 together', 'Doppia potenza se un compagno l\'ha appena usata', 'Double power if an ally just used it'],
  302: ['Più forte a turno', 'Grows each turn', 'Più forte a ogni turno in cui viene usata', 'Stronger each turn it is used'],
  303: ['Ignora modifiche', 'Ignores stats', 'Ignora le modifiche alle statistiche del bersaglio', 'Ignores the target\'s stat changes'],
  304: ['Azzera modifiche', 'Resets stats', 'Azzera le modifiche alle statistiche del bersaglio', 'Resets the target\'s stat changes'],
  306: ['Blocca le priorità', 'Quick Guard', 'Protegge la squadra dalle mosse con priorità per un turno', 'Protects your side from priority moves this turn'],
  307: ['Scambia posto', 'Swaps places', 'Scambia di posto con il compagno', 'Swaps places with its partner'],
  309: ['Cura il bersaglio', 'Heals target', 'Il bersaglio recupera metà dei PS', 'The target restores half its HP', { c: 'ef-su', solo: 1 }],
  311: ['Porta in volo', 'Sky Drop', 'Porta il bersaglio in volo al primo turno, lo fa cadere al secondo', 'Lifts the target on the first turn, drops it on the second'],
  313: ['Fa cambiare', 'Forces switch', 'Costringe il bersaglio a cambiare (in natura fa finire la lotta)', 'Forces the target to switch out (ends wild battles)'],
  314: ['Brucia la bacca', 'Burns berry', 'Distrugge la bacca del bersaglio', 'Destroys the target\'s berry'],
  315: ['Fa agire per ultimo', 'Quash', 'Il bersaglio agisce per ultimo nel turno', 'The target moves last this turn'],
  318: ['Copia i tipi', 'Copies types', 'Prende i tipi del bersaglio', 'Becomes the target\'s types'],
  319: ['×2 dopo un KO', '×2 after KO', 'Doppia potenza se un compagno è andato KO nel turno prima', 'Double power if an ally fainted last turn'],
  320: ['Danni = suoi PS, va KO', 'HP damage, faints', 'Infligge danni pari ai suoi PS e va KO', 'Deals damage equal to its HP and faints', { c: 'ef-giu' }],
  323: ['Dà lo strumento', 'Gives item', 'Dà il suo strumento al bersaglio', 'Gives its item to the target'],
  324: ['Combinabile', 'Combo', 'Usata con un\'altra Promessa nello stesso turno crea un effetto sul campo', 'Combined with another Pledge it creates a field effect'],
  325: ['Combinabile', 'Combo', 'Usata con un\'altra Promessa nello stesso turno crea un effetto sul campo', 'Combined with another Pledge it creates a field effect'],
  326: ['Combinabile', 'Combo', 'Usata con un\'altra Promessa nello stesso turno crea un effetto sul campo', 'Combined with another Pledge it creates a field effect'],
  331: ['Carica 1 turno', 'Charges', 'Si carica al primo turno, attacca al secondo', 'Charges on the first turn, attacks on the second'],
  332: ['Carica 1 turno', 'Charges', 'Si carica al primo turno, attacca al secondo', 'Charges on the first turn, attacks on the second'],
  335: ['×2 dopo Incrociotuono', '×2 after Fusion Bolt', 'Doppia potenza se nel turno è stata usata Incrociotuono', 'Double power after Fusion Bolt this turn'],
  336: ['×2 dopo Incrociofiamma', '×2 after Fusion Flare', 'Doppia potenza se nel turno è stata usata Incrociofiamma', 'Double power after Fusion Flare this turn'],
  337: ['Non manca con pioggia', 'Sure hit in rain', 'Con la pioggia non manca, col sole è meno precisa', 'Never misses in rain, less accurate in sun'],
};

// mosse (nome inglese normalizzato) con effetti che i dati non dicono o con una sequenza riusata da Boundless Black 2.
// Valore: elenco di etichette [testo it, testo en, spiegazione it, spiegazione en, opzioni]; [] = nessuna etichetta
// dalla sequenza. opzioni come in SEQ, più via = niente etichette dai campi.
const NOMI = {
  auroraveil: [['Fisici e speciali ½', 'Physical & special ½', 'Dimezza tutti i danni alla tua squadra per 5 turni (solo con la grandine)', 'Halves all damage to your side for 5 turns (hail only)']],
  stickyweb: [['Vel −1 a chi entra', 'Spe −1 on entry', 'Chi entra nel campo avversario perde un livello di Velocità', 'Foes that switch in lose one Speed stage']],
  eerieimpulse: [],
  kingsshield: [['Protezione', 'Protects', 'Si protegge dagli attacchi per un turno; chi lo tocca perde Attacco', 'Protects from attacks this turn; contact lowers the attacker\'s Attack']],
  spikyshield: [['Protezione', 'Protects', 'Si protegge per un turno; chi lo tocca perde 1/8 dei PS', 'Protects this turn; contact costs the attacker 1/8 HP']],
  grassyterrain: [['Erba ↑', 'Grass ↑', 'Le mosse Erba di chi è a terra sono più forti', 'Grass moves of grounded Pokémon are stronger', { c: 'ef-su' }],
    ['Cura a turno', 'Heals each turn', 'Chi è a terra recupera 1/16 dei PS a ogni turno', 'Grounded Pokémon restore 1/16 HP each turn', { c: 'ef-su' }],
    ['5 turni', '5 turns', 'Campo Erboso per 5 turni (vale per chi tocca terra: non Volante né Levitazione)', 'Grassy Terrain for 5 turns (only grounded Pokémon: not Flying or Levitate)']],
  mistyterrain: [['Niente stati', 'No status', 'Chi è a terra non subisce problemi di stato né confusione', 'Grounded Pokémon cannot get status problems or confusion', { c: 'ef-su' }],
    ['Drago ×0,5', 'Dragon ×0.5', 'Le mosse Drago contro chi è a terra fanno metà danni', 'Dragon moves deal half damage to grounded Pokémon', { c: 'ef-giu' }],
    ['5 turni', '5 turns', 'Campo Nebbioso per 5 turni (vale per chi tocca terra: non Volante né Levitazione)', 'Misty Terrain for 5 turns (only grounded Pokémon: not Flying or Levitate)']],
  electerrain: [['Elettro ↑', 'Electric ↑', 'Le mosse Elettro di chi è a terra sono più forti', 'Electric moves of grounded Pokémon are stronger', { c: 'ef-su' }],
    ['Niente sonno', 'No sleep', 'Chi è a terra non può addormentarsi', 'Grounded Pokémon cannot fall asleep', { c: 'ef-su' }],
    ['5 turni', '5 turns', 'Campo Elettrico per 5 turni (vale per chi tocca terra: non Volante né Levitazione)', 'Electric Terrain for 5 turns (only grounded Pokémon: not Flying or Levitate)']],
  electricterrain: [['Elettro ↑', 'Electric ↑', 'Le mosse Elettro di chi è a terra sono più forti', 'Electric moves of grounded Pokémon are stronger', { c: 'ef-su' }],
    ['Niente sonno', 'No sleep', 'Chi è a terra non può addormentarsi', 'Grounded Pokémon cannot fall asleep', { c: 'ef-su' }],
    ['5 turni', '5 turns', 'Campo Elettrico per 5 turni (vale per chi tocca terra: non Volante né Levitazione)', 'Electric Terrain for 5 turns (only grounded Pokémon: not Flying or Levitate)']],
  psychicterrain: [['Psico ↑', 'Psychic ↑', 'Le mosse Psico di chi è a terra sono più forti', 'Psychic moves of grounded Pokémon are stronger', { c: 'ef-su' }],
    ['Niente priorità', 'No priority', 'Chi è a terra non può essere colpito da mosse con priorità', 'Grounded Pokémon cannot be hit by priority moves', { c: 'ef-su' }],
    ['5 turni', '5 turns', 'Campo Psichico per 5 turni (vale per chi tocca terra: non Volante né Levitazione)', 'Psychic Terrain for 5 turns (only grounded Pokémon: not Flying or Levitate)']],
  magicroom: [['Niente strumenti 5 turni', 'No items 5 turns', 'Per 5 turni gli strumenti tenuti non hanno effetto', 'For 5 turns held items have no effect']],
  partingshot: [['Att/A.Sp −1', 'Atk/SpA −1', 'Attacco −1, Attacco Speciale −1 al bersaglio', 'Attack −1, Sp. Atk −1 to the target', { c: 'ef-su' }],
    ['Poi cambia', 'Then switches', 'Dopo torna nella squadra e ne entra un altro', 'Then switches out']],
  memento: [['Att/A.Sp −2', 'Atk/SpA −2', 'Attacco −2, Attacco Speciale −2 al bersaglio', 'Attack −2, Sp. Atk −2 to the target', { c: 'ef-su' }],
    ['Va KO', 'User faints', 'Chi la usa va KO', 'The user faints', { c: 'ef-giu' }]],
  shellsmash: [['Sé Att/A.Sp/Vel +2', 'Self Atk/SpA/Spe +2', 'Attacco +2, Attacco Speciale +2, Velocità +2 a chi la usa', 'Attack +2, Sp. Atk +2, Speed +2 to the user', { c: 'ef-su' }],
    ['Sé Dif/D.Sp −1', 'Self Def/SpD −1', 'Difesa −1, Difesa Speciale −1 a chi la usa', 'Defense −1, Sp. Def −1 to the user', { c: 'ef-giu' }]],
  strengthsap: [['Cura = Att del bersaglio', 'Heals by target Atk', 'Recupera PS pari all\'Attacco del bersaglio, che perde un livello', 'Restores HP equal to the target\'s Attack, then lowers it']],
  freezedry: [['Superefficace su Acqua', 'Super effective on Water', 'È superefficace contro il tipo Acqua', 'Super effective against Water types']],
  multiattack: [['Tipo dal ROM', 'Type by Memory', 'Il tipo dipende dal ROM (Memoria) tenuto', 'Its type depends on the held Memory']],
  revelationdance: [['Tipo di chi la usa', 'User\'s type', 'Ha il tipo principale di chi la usa', 'Has the user\'s primary type']],
  firstimpression: [['Solo al primo turno', 'First turn only', 'Funziona solo al primo turno in campo', 'Works only on the first turn in battle']],
  belch: [['Dopo una bacca', 'After a berry', 'Si può usare solo dopo aver mangiato una bacca', 'Usable only after eating a berry']],
  throatchop: [['Niente mosse sonore', 'No sound moves', 'Il bersaglio non può usare mosse sonore per 2 turni', 'The target cannot use sound moves for 2 turns']],
  bodypress: [['Usa la Difesa', 'Uses Defense', 'I danni si calcolano con la Difesa di chi la usa', 'Damage uses the user\'s Defense']],
  steelbeam: [['Perde ½ PS', 'Loses ½ HP', 'Chi la usa perde metà dei PS massimi', 'The user loses half its max HP', { c: 'ef-giu' }]],
  lifedew: [['Cura 25% (+alleato)', 'Heals 25% (+ally)', 'Recupera 1/4 dei PS a chi la usa e al compagno', 'Restores 1/4 HP to the user and its partner', { c: 'ef-su', solo: 1 }]],
  shoreup: [['Cura (sabbia ⅔)', 'Heals (sand ⅔)', 'Recupera metà dei PS, 2/3 con la tempesta di sabbia', 'Restores half HP, 2/3 in a sandstorm', { c: 'ef-su', solo: 1 }]],
  grassyglide: [['Priorità sul Campo Erboso', 'Priority on Grassy', 'Ha priorità +1 sul Campo Erboso', 'Has +1 priority on Grassy Terrain']],
  meteorbeam: [['Carica (A.Sp +1)', 'Charges (SpA +1)', 'Al primo turno si carica alzando l\'Attacco Speciale, attacca al secondo', 'Charges on the first turn raising Sp. Atk, attacks on the second']],
  electroshot: [['Carica (A.Sp +1)', 'Charges (SpA +1)', 'Al primo turno si carica alzando l\'Attacco Speciale; con la pioggia attacca subito', 'Charges on the first turn raising Sp. Atk; attacks at once in rain']],
  burningjealousy: [['Scotta chi è salito', 'Burns if boosted', 'Scotta i bersagli a cui sono salite le statistiche in questo turno', 'Burns targets whose stats rose this turn', { c: 'ef-bru', via: 1 }]],
  temperflare: [['×2 se l\'ultima è fallita', '×2 after a fail', 'Doppia potenza se la mossa precedente è fallita', 'Double power if the previous move failed']],
  stompingtantrum: [['×2 se l\'ultima è fallita', '×2 after a fail', 'Doppia potenza se la mossa precedente è fallita', 'Double power if the previous move failed']],
  lashout: [['×2 se ha perso stat', '×2 if stats fell', 'Doppia potenza se nel turno gli sono calate le statistiche', 'Double power if its stats fell this turn']],
  poltergeist: [['Solo se ha uno strumento', 'Needs item', 'Fallisce se il bersaglio non ha uno strumento', 'Fails if the target holds no item']],
  ivycudgel: [['Tipo dalla maschera', 'Type by mask', 'Il tipo dipende dalla maschera di Ogerpon', 'Its type depends on Ogerpon\'s mask']],
  terablast: [],
  icespinner: [['Toglie il campo', 'Removes terrain', 'Toglie il campo (Erboso, Elettrico...) in gioco', 'Removes any active terrain']],
  aurawheel: [['Tipo da Morpeko', 'Type by form', 'Elettro o Buio a seconda della forma di Morpeko', 'Electric or Dark depending on Morpeko\'s form']],
  scaleshot: [['Sé Dif −1, Vel +1', 'Self Def −1, Spe +1', 'Dopo l\'ultimo colpo: Difesa −1 e Velocità +1 a chi la usa', 'After the last hit: user\'s Defense −1 and Speed +1']],
};

const norma = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Le etichette degli effetti aggiuntivi di una mossa.
 * @param {object} d dati della mossa da datirom.js (mossa(id))
 * @param {string} nomeEn nome inglese della mossa (guida), per le eccezioni
 * @param {number} l 0 italiano, 1 inglese
 * @returns {{t: string, c: string, d: string}[]}
 */
export function effettiMossa(d, nomeEn, l = 0) {
  if (!d || d.qualita == null) return [];
  const out = [];
  const add = (t, c, sp) => out.push({ t, c: c || 'ef-neu', d: sp || t });
  const danno = d.cat !== 0;
  const perc = (p) => (p > 0 && p < 100 ? ` ${p}%` : '');
  const nome = NOMI[norma(nomeEn)];
  const seq = nome ? null : SEQ[d.sequenza];
  const opzSeq = seq ? (Array.isArray(seq[0]) ? seq[0][4] : seq[4]) : null;
  const seqOk = seq && !(opzSeq?.d && !danno) && !(opzSeq?.s && danno);
  const via = nome?.some((x) => x[4]?.via) || (seqOk && opzSeq?.solo) || nome?.some((x) => x[4]?.solo);

  // problema di stato
  const st = STATI[d.stato];
  if (st && !(d.sequenza === 36) && !via) {
    const iper = d.stato === 5 && d.statoTurni === 15;
    const testo = iper ? ['Iperavvelena', 'Badly poisons'][l] : st[1 + l];
    const prob = danno ? perc(d.probEffetto) : '';
    add(testo + prob, st[0], (iper ? ['Iperavvelenamento', 'Bad poison'][l] : st[3 + l]) + (prob ? ` (${prob.trim()} ${['di probabilità', 'chance'][l]})` : ''));
  }
  if (d.sequenza === 36 && d.probEffetto) {
    const s = SEQ[36];
    add(s[l] + perc(d.probEffetto), 'ef-bru', s[2 + l] + ` (${d.probEffetto}%)`);
  }
  if (!via) {
    // tentennamento, brutti colpi, colpi multipli
    if (d.tentennamento) add(['Tentenna', 'Flinch'][l] + perc(d.tentennamento), 'ef-neu',
      ['Il bersaglio tentenna (salta il turno se colpito prima di agire)', 'The target flinches (loses its turn if hit before moving)'][l] + perc(d.tentennamento));
    if (d.brutto >= 3) add(['Sempre brutto colpo', 'Always crits'][l], 'ef-su', ['È sempre un brutto colpo', 'Always lands a critical hit'][l]);
    else if (d.brutto > 0) add(['Brutto colpo +', 'High crit'][l], 'ef-su', ['Probabilità di brutto colpo più alta', 'High critical-hit ratio'][l]);
    if (d.colpi && d.sequenza !== 154 && d.sequenza !== 104) {
      const [a, b] = d.colpi;
      add(a === b ? `${a} ${['colpi', 'hits'][l]}` : `${a}–${b} ${['colpi', 'hits'][l]}`, 'ef-neu',
        a === b ? [`Colpisce ${a} volte`, `Hits ${a} times`][l] : [`Colpisce da ${a} a ${b} volte`, `Hits ${a} to ${b} times`][l]);
    }
    // assorbe / contraccolpo / cura
    if (d.assorbe > 0) add(`${['Assorbe', 'Drains'][l]} ${d.assorbe}%`, 'ef-su', ['Recupera il {n}% dei danni inflitti', 'Restores {n}% of the damage dealt'][l].replace('{n}', d.assorbe));
    if (d.assorbe < 0) add(`${['Contraccolpo', 'Recoil'][l]} ${-d.assorbe}%`, 'ef-giu', ['Subisce il {n}% dei danni inflitti', 'Takes {n}% of the damage dealt'][l].replace('{n}', -d.assorbe));
    if (d.cura > 0 && d.cura <= 100) add(`${['Cura', 'Heals'][l]} ${d.cura}%`, 'ef-su', ['Recupera il {n}% dei PS massimi', 'Restores {n}% of max HP'][l].replace('{n}', d.cura));
    // modifiche delle statistiche: a chi la usa (segnato «Sé») o al bersaglio
    for (const chi of [true, false]) {
      const gruppo = (d.modifiche ?? []).filter((m) => m.aChiLaUsa === chi);
      if (!gruppo.length) continue;
      // un'etichetta per chi e per effetto (buono / cattivo): «Sé Dif/D.Sp −1», «Sé Att +1, Vel +2»
      for (const buono of [true, false]) {
        const ms = gruppo.filter((m) => (chi ? m.livelli > 0 : m.livelli < 0) === buono).sort((x, y) => x.stat - y.stat);
        if (!ms.length) continue;
        const prob = danno ? perc(ms[0].prob) : '';
        const segno = (liv) => `${liv > 0 ? '+' : '−'}${Math.abs(liv)}`;
        const pre = chi ? ['Sé ', 'Self '][l] : !buono ? ['Bers. ', 'Foe '][l] : '';
        const uguali = ms.every((m) => m.livelli === ms[0].livelli);
        const testo = uguali ? `${ms.map((m) => STAT[l][m.stat]).join('/')} ${segno(ms[0].livelli)}`
          : ms.map((m) => `${STAT[l][m.stat]} ${segno(m.livelli)}`).join(', ');
        const lungo = ms.map((m) => `${STAT_LUNGHE[l][m.stat]} ${segno(m.livelli)}`).join(', ');
        add(`${pre}${testo}${prob}`, buono ? 'ef-su' : 'ef-giu',
          `${lungo} ${chi ? ['a chi la usa', 'to the user'][l] : ['al bersaglio', 'to the target'][l]}${prob ? ` (${prob.trim()})` : ''}`);
      }
    }
    // priorità
    if (d.priorita) add(`${['Priorità', 'Priority'][l]} ${d.priorita > 0 ? '+' : '−'}${Math.abs(d.priorita)}`, d.priorita > 0 ? 'ef-su' : 'ef-giu',
      d.priorita > 0 ? ['Agisce prima delle mosse normali', 'Moves before normal moves'][l] : ['Agisce dopo le mosse normali', 'Moves after normal moves'][l]);
  }
  // effetto dello script (sequenza) o della mossa
  // una sequenza può avere più etichette (il meteo: cosa potenzia, cosa indebolisce, quanto dura)
  for (const e of nome ?? (seqOk && d.sequenza !== 36 ? (Array.isArray(seq[0]) ? seq : [seq]) : [])) {
    const c = e[4]?.c || (e[4]?.se ? 'ef-su' : 'ef-neu');
    add(e[l], c, e[2 + l]);
  }
  // area
  if (d.bersaglio === 4) add(['Area +alleato', 'Spread +ally'][l], 'ef-area', ['Colpisce tutti i Pokémon vicini, anche il compagno', 'Hits all adjacent Pokémon, including the partner'][l]);
  else if (d.bersaglio === 5 && danno) add(['Area', 'Spread'][l], 'ef-area', ['Colpisce tutti gli avversari vicini', 'Hits all adjacent foes'][l]);
  else if (d.bersaglio === 5) add(['Su entrambi', 'Both foes'][l], 'ef-area', ['Agisce su tutti gli avversari vicini', 'Affects all adjacent foes'][l]);
  else if (d.bersaglio === 8) add(['Tutti in campo', 'Everyone'][l], 'ef-area', ['Agisce su tutti i Pokémon in campo', 'Affects every Pokémon on the field'][l]);
  return out;
}
