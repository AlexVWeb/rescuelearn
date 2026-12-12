# Sauvegarde de la base de prod

Chaque nuit à 03:00 UTC, le workflow `.github/workflows/db-backup.yml` :

1. dump le schéma `public` de la prod (`pg_dump`, tables, données, RLS, index, contraintes) ;
2. vérifie que le dump est complet ;
3. le compresse (`gzip`) et le chiffre avec une clé publique `age` ;
4. l'envoie dans le bucket R2 `rescuelearn-db-backups` sous `daily/`.

R2 supprime les fichiers au bout de 31 jours (règle de cycle de vie) et empêche
toute suppression avant 30 jours (bucket lock), même avec un token volé.

Scripts : `scripts/db-backup.sh` (sauvegarde), `scripts/db-restore.sh` (restauration).

> Le repo est public : les logs du workflow sont visibles par tous. Le dump n'est
> jamais publié en artefact, et l'hôte et l'utilisateur de la base sont masqués.

---

## Mise en place (une seule fois)

### 1. Générer la clé de chiffrement

```bash
age-keygen -o ~/rescuelearn-backup-key.txt
```

La commande affiche `Public key: age1...` : c'est la clé publique, à mettre dans GitHub.

Le fichier `~/rescuelearn-backup-key.txt` contient la **clé privée** :

- copiez son contenu dans votre gestionnaire de mots de passe ;
- ne la commitez jamais et ne la mettez jamais dans GitHub ;
- **sans elle, les sauvegardes sont illisibles.**

### 2. Créer le bucket R2 (dashboard Cloudflare)

1. **R2 Object Storage → Create bucket**
   - Nom : `rescuelearn-db-backups`
   - Location : **Specify jurisdiction → European Union**. Les données restent
     dans l'UE (RGPD) et l'endpoint devient `https://<ACCOUNT_ID>.eu.r2.cloudflarestorage.com`.
2. Dans le bucket → **Settings → Object lifecycle rules → Add rule**
   - Nom : `expire-daily`, préfixe `daily/`
   - Action : **Delete uploaded objects after 31 days**
3. Toujours dans **Settings → Bucket lock rules → Add rule**
   - Nom : `protect-daily`, préfixe `daily/`
   - Retention : **30 days**
4. Laissez le bucket privé (pas de domaine public, pas d'accès `r2.dev`).

### 3. Créer le token R2

**R2 Object Storage → Manage API tokens → Create API token**

- Permissions : **Object Read & Write**
- Specify bucket(s) : **uniquement `rescuelearn-db-backups`**
- TTL : Forever

Notez l'**Access Key ID**, le **Secret Access Key** (affiché une seule fois) et
l'endpoint S3 (en juridiction UE, il contient `.eu.`).

Utilisez un token dédié, distinct de celui de l'app (`R2_ACCESS_KEY_ID` dans Vercel).

### 4. Récupérer l'URL de la base de prod

Dashboard Supabase → bouton **Connect** → **Session pooler**, URI de la forme :

```
postgresql://postgres.<ref>:<MOT_DE_PASSE>@aws-0-<region>.pooler.supabase.com:5432/postgres
```

- Utilisez le **Session pooler** (port 5432). La connexion directe `db.<ref>.supabase.co`
  passe en IPv6 et les runners GitHub ne l'ont pas. Le pooler en mode transaction
  (port 6543) ne convient pas à `pg_dump`.
- Si le mot de passe contient des caractères spéciaux (`@`, `#`, `/`…), encodez-les
  en URL (par exemple `@` devient `%40`).

### 5. Ajouter les secrets GitHub

Repo GitHub → **Settings → Secrets and variables → Actions → New repository secret** :

| Secret | Valeur |
|---|---|
| `PROD_DB_URL` | URI de l'étape 4 |
| `BACKUP_AGE_PUBLIC_KEY` | `age1...` de l'étape 1 |
| `BACKUP_R2_ENDPOINT` | `https://<ACCOUNT_ID>.eu.r2.cloudflarestorage.com` |
| `BACKUP_R2_BUCKET` | `rescuelearn-db-backups` |
| `BACKUP_R2_ACCESS_KEY_ID` | Access Key ID de l'étape 3 |
| `BACKUP_R2_SECRET_ACCESS_KEY` | Secret Access Key de l'étape 3 |

Ou en ligne de commande (la valeur est demandée de façon masquée) :
`gh secret set PROD_DB_URL`, et ainsi de suite.

### 6. Pousser le workflow sur `main`

GitHub ne lance un workflow planifié (ou manuel) que s'il est présent sur la branche par défaut.
Après le merge sur `main` :

```bash
gh workflow run db-backup     # lance une sauvegarde tout de suite
gh run watch                  # suit son exécution
```

Vérifiez ensuite que le fichier est bien dans le bucket R2, sous `daily/`.

### 7. Faire un test de restauration (obligatoire au moins une fois)

Voir la section « Restaurer » ci-dessous, vers une base **locale**.

---

## Restaurer

### Télécharger une sauvegarde

```bash
export AWS_ACCESS_KEY_ID=...        # token R2 de sauvegarde
export AWS_SECRET_ACCESS_KEY=...
export AWS_DEFAULT_REGION=auto
EP=https://<ACCOUNT_ID>.eu.r2.cloudflarestorage.com

aws s3 ls s3://rescuelearn-db-backups/daily/ --endpoint-url $EP
aws s3 cp s3://rescuelearn-db-backups/daily/<fichier>.sql.gz.age . --endpoint-url $EP
```

### Restaurer dans une base vide

La base cible doit avoir un schéma `public` **vide** : nouvelle base locale ou nouveau projet Supabase.

Test en local (Supabase local démarré) :

```bash
export PATH="$(brew --prefix libpq)/bin:$PATH"
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -c "create database restore_test"
scripts/db-restore.sh <fichier>.sql.gz.age ~/rescuelearn-backup-key.txt \
  postgresql://postgres:postgres@127.0.0.1:54322/restore_test
```

La restauration se fait en une seule transaction : en cas d'erreur, rien n'est appliqué.

### Après une vraie restauration vers un nouveau projet Supabase

Le dump ne contient que le schéma `public`. Il faut aussi :

- réactiver le Realtime : réappliquer les migrations qui ajoutent les tables
  à la publication `supabase_realtime` (`prisma/migrations/*realtime*`) ;
- mettre à jour `DATABASE_URL` / `DIRECT_URL` dans Vercel ;
- les fichiers (PDF, images) sont dans le R2 de l'app : ils ne sont pas concernés.

---

## Surveillance

- En cas d'échec d'une exécution planifiée, GitHub envoie un email à la dernière personne
  qui a modifié le cron du workflow.
- Sur un repo public, GitHub **désactive les workflows planifiés après 60 jours sans
  activité** sur le repo. Si c'est le cas, réactivez-le dans l'onglet Actions.
- Historique : `gh run list --workflow db-backup`.
