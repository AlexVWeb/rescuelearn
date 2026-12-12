#!/usr/bin/env bash
# Sauvegarde chiffrée de la base Postgres (schéma public) vers Cloudflare R2.
#
# Variables requises :
#   DB_URL          URL Postgres (connexion directe ou pooler en mode session)
#   AGE_RECIPIENT   Clé publique age (age1...) : seule la clé privée associée déchiffre
# Variables optionnelles (upload R2 ; sans elles, le fichier reste en local) :
#   R2_ENDPOINT, R2_BUCKET, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY
#   R2_PREFIX       Préfixe des objets (défaut : daily/)
#   OUTPUT_DIR      Dossier de travail (défaut : dossier temporaire)
#   REQUIRE_UPLOAD  1 = échec si la config R2 manque (utilisé en CI)
#
# Le repo est public : ce script n'affiche jamais de donnée ni d'URL de connexion.
set -euo pipefail

: "${DB_URL:?DB_URL manquant}"
: "${AGE_RECIPIENT:?AGE_RECIPIENT manquant}"

R2_PREFIX="${R2_PREFIX:-daily/}"
OUTPUT_DIR="${OUTPUT_DIR:-$(mktemp -d)}"
STAMP="$(date -u +%Y-%m-%dT%H%M%SZ)"
NAME="rescuelearn-${STAMP}.sql.gz.age"
RAW="${OUTPUT_DIR}/dump.sql"
OUT="${OUTPUT_DIR}/${NAME}"

cleanup() { rm -f "$RAW"; }
trap cleanup EXIT

echo "→ Dump du schéma public"
pg_dump "$DB_URL" \
  --schema=public \
  --no-owner \
  --quote-all-identifiers \
  --file="$RAW"

# Un dump complet se termine toujours par ce marqueur : son absence = dump tronqué.
if ! tail -n 5 "$RAW" | grep -q "PostgreSQL database dump complete"; then
  echo "✗ Dump incomplet (marqueur de fin absent)" >&2
  exit 1
fi

TABLES=$(grep -c '^CREATE TABLE ' "$RAW" || true)
if [ "$TABLES" -eq 0 ]; then
  echo "✗ Aucune table dans le dump" >&2
  exit 1
fi
echo "  ${TABLES} tables, $(du -h "$RAW" | cut -f1) en clair"

echo "→ Compression + chiffrement"
gzip -9 -c "$RAW" | age -r "$AGE_RECIPIENT" -o "$OUT"
echo "  ${NAME} ($(du -h "$OUT" | cut -f1))"

if [ -n "${R2_ENDPOINT:-}" ] && [ -n "${R2_BUCKET:-}" ]; then
  echo "→ Upload vers R2"
  # Recommandation Cloudflare : pas de checksums CRC32 automatiques du SDK.
  AWS_REQUEST_CHECKSUM_CALCULATION=WHEN_REQUIRED \
  AWS_RESPONSE_CHECKSUM_VALIDATION=WHEN_REQUIRED \
  AWS_DEFAULT_REGION=auto \
    aws s3 cp "$OUT" "s3://${R2_BUCKET}/${R2_PREFIX}${NAME}" \
      --endpoint-url "$R2_ENDPOINT" --only-show-errors
  echo "  ✓ s3://${R2_BUCKET}/${R2_PREFIX}${NAME}"
  rm -f "$OUT"
elif [ "${REQUIRE_UPLOAD:-0}" = "1" ]; then
  echo "✗ R2_ENDPOINT / R2_BUCKET manquants alors que l'upload est obligatoire" >&2
  exit 1
else
  echo "  (pas de config R2 : fichier conservé dans ${OUTPUT_DIR})"
fi
