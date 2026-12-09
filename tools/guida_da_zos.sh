#!/usr/bin/env bash
# Copia in guida/ i dati della wiki di Boundless Black 2 di zOS (frontend/public/bb2, generati da tools/bb2/converti.py):
# servono alla versione su GitHub Pages, che non può leggerli da zOS.
#   bash tools/guida_da_zos.sh [cartella di zOS]      (predefinita: ../zOS)
set -euo pipefail
cd "$(dirname "$0")/.."
ZOS="${1:-../zOS}"
test -f "$ZOS/frontend/public/bb2/dex.json" || { echo "non trovo $ZOS/frontend/public/bb2"; exit 1; }
rm -rf guida && mkdir -p guida && cp -r "$ZOS/frontend/public/bb2/"* guida/
echo "guida aggiornata: $(du -sh guida | cut -f1)"
