#!/usr/bin/env bash
# Restaure une sauvegarde produite par scripts/db-backup.sh.
# Le schéma public existe déjà dans toute base neuve : son CREATE est rendu idempotent.
#
# Usage : scripts/db-restore.sh <fichier.sql.gz.age> <clé-privée-age> <URL-base-cible>
#
# La base cible doit avoir un schéma public VIDE (nouveau projet Supabase,
# ou base locale fraîche). Ne jamais viser la prod sans l'avoir décidé.
set -euo pipefail

if [ $# -ne 3 ]; then
  echo "Usage : $0 <fichier.sql.gz.age> <clé-privée-age> <URL-base-cible>" >&2
  exit 1
fi

FILE="$1"
KEY="$2"
TARGET="$3"

echo "→ Restauration de $(basename "$FILE")"
age -d -i "$KEY" "$FILE" \
  | gunzip \
  | sed 's/^CREATE SCHEMA "public";$/CREATE SCHEMA IF NOT EXISTS "public";/' \
  | psql "$TARGET" --quiet --set ON_ERROR_STOP=1 --single-transaction >/dev/null

echo "✓ Restauration terminée"
psql "$TARGET" -Atc "select count(*) || ' tables dans public' from information_schema.tables where table_schema='public'"
