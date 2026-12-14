#!/bin/sh
set -eu
# Install model packages once into the mounted Argos data directory.
if [ ! -f /argos-data/.panorama-models-installed ]; then
  argospm update || true
  for pair in en_es pt_es fr_es de_es ru_es zh_es ja_es ar_es; do
    argospm install "translate-${pair}" || echo "[PANORAMA] Par no disponible en el índice Argos: ${pair}"
  done
  touch /argos-data/.panorama-models-installed
fi
exec uvicorn app:app --host 0.0.0.0 --port 5001
