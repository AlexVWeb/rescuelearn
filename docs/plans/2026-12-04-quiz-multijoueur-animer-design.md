# Spécification complète — Quiz Multijoueur Intégré à la Phase « Animer »

> [!IMPORTANT]
> Ce document constitue l'analyse complète (architecture, modèle de données, temps réel, sécurité, UX formateur & stagiaire, traçabilité pédagogique Qualiopi et plan de mise en œuvre) pour intégrer le quiz multijoueur directement dans les sessions de formation RescueLearn, avec **supervision temps réel totale pour le formateur**.

---

## 1. Synthèse exécutive & Audit de l'existant

### 1.1 Ce qui est déjà prêt dans RescueLearn

L'analyse du schéma Prisma et du code existant confirme que les fondations relationnelles sont déjà en place :

| Couche                           | Existant dans le projet                                                                                              | Fichier                                                                                                                      |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Lien Session ↔ Quiz**          | `QuizSession.trainingSessionId` (`onDelete: Cascade`) et `QuizSession.hostId` (`User?`) déjà déclarés                | `prisma/schema/quiz.prisma` (L62–80)                                                                                         |
| **Lien Stagiaire ↔ Participant** | `QuizParticipant.traineeId` (`Trainee?`, `onDelete: SetNull`) déjà déclaré                                           | `prisma/schema/quiz.prisma` (L89–103)                                                                                        |
| **Réponses détaillées**          | `QuizAnswer` (`participantId`, `questionId`, `optionId`, `isCorrect`, `responseTime`, `answeredAt`)                  | `prisma/schema/quiz.prisma` (L106–117)                                                                                       |
| **Thématiques pédagogiques**     | `Question.topicId` → `ReferencielTopic` (`chapter`, `title`, `levels`, `pageStart`/`pageEnd`) + `Quiz.referencielId` | `prisma/schema/quiz.prisma` & `prisma/schema/learning.prisma`                                                                |
| **Phase « Animer »**             | Structure extensible `SESSION_PHASES.animate.sections` (`emargement`, `mises_en_situation`)                          | `src/app/admin/training/lib/session-progress.ts`                                                                             |
| **Portail Stagiaire `/espace`**  | Authentification par cookie JWT `httpOnly` (`rl_trainee`), `NextActionCard`, `SlotRefresh`                           | `src/lib/trainee-session.ts` & `src/app/espace/sessions/[inscriptionId]/page.tsx`                                            |
| **Supabase Realtime sécurisé**   | RLS `deny-all` global + frappe de JWT `authenticated` sur `/api/realtime/token` (modèle `useEmargement`)             | `src/app/api/realtime/token/route.ts` & `src/app/admin/training/sessions/[id]/components/emargement/hooks/use-emargement.ts` |

### 1.2 Points critiques identifiés dans le moteur multijoueur V1 (à corriger / ne pas réutiliser tel quel)

L'audit du moteur public V1 (`src/app/actions/quiz-session-actions.ts` et `src/app/(public)/quiz/session/[code]/page.tsx`) révèle **9 écarts bloquants** pour un usage en salle de formation :

> [!WARNING]
> Le flux public `/quiz/session/[code]` ne doit **pas** être simplement « réutilisé avec un lien ». Il présente des limites critiques en sécurité, stabilité temps réel, pédagogie et chiffrement RGPD.

1. **Sécurité / Broken Access Control (V1)** : Dans `src/app/actions/quiz-session-actions.ts`, `startQuizSessionAction(sessionId)` et `nextQuestionAction(sessionId)` utilisent `sessionId` comme seul « token hôte », alors que `getQuizSessionStateAction` renvoie `data.id = session.id` à tous les joueurs. En mode formation, toutes les actions de pilotage doivent être vérifiées côté serveur via `requireOrganisme()`, `trainingSession.organismeId === user.organismeId` et `canAnimateTrainingSession(user, session)`.
2. **Scope du cookie stagiaire (`path: "/espace"`)** : Dans `src/lib/trainee-session.ts`, le cookie `rl_trainee` est strictement scopé à `path: "/espace"`. **Conséquence architecturale** : l'interface de jeu du stagiaire **doit** vivre sous `/espace/sessions/[inscriptionId]/quiz/[quizSessionId]` (et non rediriger vers `/quiz/session/[code]`), ce qui garantit l'authentification serveur sans `sessionStorage` et sans exposer le cookie aux pages publiques.
3. **Chiffrement Prisma (`Trainee`) non propagé aux quiz** : Dans `src/lib/prisma.ts`, `decryptData` déchiffre `trainee`, `inscriptions`, `inscription` et `externalTrainings`, mais **pas** `participants` ni `quizSessions` (et les modèles `quizSession` / `quizParticipant` n'ont pas de hook `$extends`). Sans ajout de ces hooks, `participant.trainee.firstName` / `lastName` reviendraient chiffrés.
4. **RGPD & Anonymisation incomplète** : Dans `src/lib/retention-service.ts`, `anonymizeInactiveTrainees()` efface les PII de `Trainee`, mais ne touche pas à `QuizParticipant.nickname`. Si le prénom/nom du stagiaire y est stocké, il fuiterait après anonymisation.
5. **Bug de reconnexion WebSocket à chaque action (V1)** : Dans `src/app/(public)/quiz/session/[code]/page.tsx`, le `useEffect` d'abonnement Supabase Realtime dépend de `[session, isHost, nickname, participantId, hasAnswered]`. Le canal WebSocket est donc **détruit et recréé à chaque réponse et chaque changement de question**, provoquant des clignotements de présence et des pertes d'événements.
6. **Aucune phase de débriefing & Deadlock du bouton « Suivant » (V1)** : En V1, la question passe automatiquement à la suivante dès que tout le monde a répondu, interdisant tout commentaire pédagogique. Pire, dans `MultiplayerGame.tsx`, le bouton « Suivant » est désactivé tant que `answeredCount < totalPlayers` : si un stagiaire perd sa connexion en mode sans chrono (`easy`), le quiz est bloqué définitivement.
7. **Absence totale de supervision formateur (V1)** : L'hôte ne voit qu'un compteur `Réponses : X / Y`. Il ne sait pas qui manque parmi les inscrits, qui n'a pas encore répondu, qui a choisi quelle option, quelles sont les erreurs récurrentes, ni qui est en difficulté.
8. **Impossibilité de rejoindre / reprendre en cours de partie** : `joinQuizSessionAction` bloque dès que `status !== "LOBBY"` et repose sur `sessionStorage`. En salle, un stagiaire dont le smartphone se met en veille ou qui arrive 2 minutes en retard doit pouvoir reprendre instantanément sa session.
9. **Collision potentielle sur `QuizSession.code`** : `code` est `@unique` sur toute la table `QuizSession`, mais la génération ne vérifiait l'unicité que sur les sessions `LOBBY`/`IN_PROGRESS`.

---

## 2. Modèle de données & Évolutions Prisma

### 2.1 Évolutions proposées (100 % rétro-compatibles avec le quiz public V1)

Tous les nouveaux champs sont optionnels ou dotés de valeurs par défaut : le quiz public `/quiz` continue de fonctionner sans aucune régression.

```prisma
// prisma/schema/quiz.prisma

enum QuizSessionPurpose {
  POSITIONING // Positionnement initial (diagnostic d'entrée)
  REVISION    // Révision / point d'étape en cours de formation
  EVALUATION  // Évaluation formative / bilan de fin de session
}

enum QuizPacingMode {
  HOST_CONTROLLED // Le formateur contrôle la révélation et le passage (défaut formation)
  AUTO            // Enchaînement automatique (comportement V1 public)
}

model QuizSession {
  id                       String             @id @default(uuid())
  code                     String             @unique
  quizId                   Int
  quiz                     Quiz               @relation(fields: [quizId], references: [id], onDelete: Cascade)
  status                   QuizSessionStatus  @default(LOBBY)
  difficulty               String             @default("medium")
  currentQuestionId        Int?
  currentQuestionStartedAt DateTime?
  createdAt                DateTime           @default(now())
  updatedAt                DateTime           @updatedAt
  participants             QuizParticipant[]

  // Champs V2 déjà présents
  hostId            String?
  host              User?            @relation(fields: [hostId], references: [id], onDelete: SetNull)
  trainingSessionId String?
  trainingSession   TrainingSession? @relation(fields: [trainingSessionId], references: [id], onDelete: Cascade)

  // --- Ajouts pour l'intégration « Animer » & supervision ---
  purpose                   QuizSessionPurpose? // null pour les sessions publiques V1
  label                     String?             // Libellé libre (ex: "Positionnement J1 matin")
  groupId                   String?             // Cible optionnelle : un TrainingGroup précis
  group                     TrainingGroup?      @relation(fields: [groupId], references: [id], onDelete: SetNull)
  pacingMode                QuizPacingMode      @default(AUTO)
  currentQuestionRevealedAt DateTime?           // Non-null = phase débriefing/révélation active
  pausedAt                  DateTime?           // Non-null = chronomètre gelé par le formateur
  pausedRemainingMs         Int?                // Temps restant figé à la pause
  startedAt                 DateTime?           // Horodatage réel de démarrage (traçabilité Qualiopi)
  finishedAt                DateTime?           // Horodatage réel de clôture (traçabilité Qualiopi)
  showLeaderboardToTrainees Boolean             @default(true)  // Masquable en positionnement
  anonymousProjection       Boolean             @default(true)  // Vue vidéoprojecteur anonymisée

  @@index([trainingSessionId, createdAt])
  @@index([hostId])
  @@index([groupId])
  @@index([status, updatedAt])
}

model QuizParticipant {
  id        String       @id @default(uuid())
  nickname  String
  sessionId String
  session   QuizSession  @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  score     Int          @default(0) // Score ludique (vitesse + justesse)
  answers   QuizAnswer[]
  joinedAt  DateTime     @default(now())

  traineeId String?
  trainee   Trainee? @relation(fields: [traineeId], references: [id], onDelete: SetNull)

  @@unique([sessionId, nickname])
  @@unique([sessionId, traineeId]) // En Postgres, autorise plusieurs NULL (public) et garantit l'idempotence stagiaire
  @@index([traineeId])
}

model QuizAnswer {
  id            String          @id @default(cuid())
  participantId String
  participant   QuizParticipant @relation(fields: [participantId], references: [id], onDelete: Cascade)
  questionId    Int
  optionId      Int?
  isCorrect     Boolean
  responseTime  Int
  answeredAt    DateTime        @default(now())

  @@unique([participantId, questionId])
  @@index([questionId])
}
```

Et dans `prisma/schema/training.prisma`, ajouter la relation inverse sur `TrainingGroup` :

```prisma
model TrainingGroup {
  // ...
  quizSessions QuizSession[]
}
```

> [!TIP]
> **Pourquoi ne pas ajouter de colonnes de scores dénormalisés sur `Inscription` ?**
> Une session peut contenir plusieurs quiz (positionnement J1, révision J1 soir, bilan J2). `QuizSession` → `QuizParticipant (traineeId)` → `QuizAnswer` est déjà la source de vérité normalisée et exacte, reliée à `Inscription` via le couple unique `(trainingSessionId, traineeId)`. Tous les indicateurs (score pédagogique %, delta Avant/Après, maîtrise par `ReferencielTopic`) sont calculés par une couche pure et testable (`src/lib/training/quiz-analytics.ts`).

### 2.2 Extensions Prisma, Chiffrement & RGPD

1. **Déchiffrement automatique dans `src/lib/prisma.ts`** :
   - Étendre `decryptData` pour parcourir `res.participants` (tableau de `QuizParticipant`) et `res.quizSessions` (tableau de `QuizSession`).
   - Ajouter les intercepteurs `findMany`/`findFirst`/`findUnique` sur `quizSession` et `quizParticipant` afin que tout `include: { trainee: true }` déchiffre automatiquement `firstName` / `lastName`.
2. **Anonymisation RGPD dans `src/lib/retention-service.ts`** :
   - Dans `anonymizeInactiveTrainees()`, anonymiser aussi `quizParticipations` :
     ```ts
     quizParticipations: {
       updateMany: {
         where: {},
         data: { nickname: `Stagiaire #${trainee.id.slice(-6)}` },
       },
     }
     ```
   - Lorsqu'un stagiaire participe à un quiz, appeler `RetentionService.touchTrainee(traineeId)` ou mettre à jour `lastActivityAt`.
3. **Cron de nettoyage `src/app/api/cron/cleanup-sessions/route.ts`** :
   - Ne **jamais** supprimer les `QuizSession` liées à une `trainingSessionId` (le cron actuel passe déjà en `status: "FINISHED"`, ce qui préserve les données).
   - Différencier le seuil d'inactivité : `2h` pour les sessions publiques (`trainingSessionId: null`), `6h` pour les sessions de formation (`trainingSessionId: { not: null }`) afin qu'un quiz lancé le matin et repris après la pause déjeuner ne soit pas clôturé par erreur, tout en fixant `finishedAt: new Date()`.

---

## 3. Machine à états & Architecture Temps Réel

### 3.1 Machine à états d'une session de quiz en salle

Contrairement au quiz public qui saute immédiatement d'une question à l'autre, une animation pédagogique suit **4 états distincts** :

```mermaid
stateDiagram-v2
    [*] --> LOBBY: Formateur crée le quiz
    LOBBY --> QUESTION_OPEN: Démarrer (Q1)
    QUESTION_OPEN --> QUESTION_PAUSED: Pause chrono
    QUESTION_PAUSED --> QUESTION_OPEN: Reprendre chrono
    QUESTION_OPEN --> QUESTION_REVEAL: Révéler correction / Fin chrono / Tous ont répondu
    QUESTION_PAUSED --> QUESTION_REVEAL: Révéler correction
    QUESTION_REVEAL --> QUESTION_OPEN: Question suivante (Qn+1)
    QUESTION_REVEAL --> FINISHED: Dernière question terminée
    QUESTION_OPEN --> FINISHED: Clôturer le quiz manuellement
    LOBBY --> FINISHED: Annuler / Clôturer
    FINISHED --> [*]
```

| État (dérivé de la DB) | Condition DB                                                     | Ce que voit le **Formateur**                                                                                                                                    | Ce que voit le **Stagiaire (`/espace`)**                                                                                                                | Ce qui est projeté (**Mode Salle**)                                                              |
| ---------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **LOBBY**              | `status = LOBBY`                                                 | Liste complète des inscrits (Connecté / Non rejoint), lien d'accès rapide, bouton _Démarrer_                                                                    | « Connecté en tant que Prénom N. — En attente du formateur… »                                                                                           | Code + QR/indication « Ouvrez votre Espace Stagiaire » + compteur de présents                    |
| **QUESTION_OPEN**      | `status = IN_PROGRESS` & `revealedAt = null` & `pausedAt = null` | Question + bonne réponse + **histogramme live A/B/C/D** + **qui a répondu quoi en direct** + chrono + boutons _Pause_ / _Révéler_ / _Passer_                    | Question + 4 boutons tactiles A/B/C/D + chrono ; une fois répondu : confirmation d'envoi (pas de correction avant révélation en mode `HOST_CONTROLLED`) | Question + 4 options neutres + chrono + compteur `X / Y réponses` (zéro bonne réponse, zéro nom) |
| **QUESTION_PAUSED**    | `status = IN_PROGRESS` & `pausedAt != null`                      | Chrono figé, boutons _Reprendre_ ou _Révéler_                                                                                                                   | Bandeau « Quiz en pause » (boutons désactivés)                                                                                                          | Bandeau « Pause »                                                                                |
| **QUESTION_REVEAL**    | `status = IN_PROGRESS` & `revealedAt != null`                    | Histogramme final + détail par stagiaire + explication + lien PDF référentiel + alerte si taux < 60% + bouton _Question suivante_                               | Son choix (✅/❌) + bonne réponse + explication + lien référentiel (sauf mode `hard`)                                                                   | Histogramme anonyme A/B/C/D + bonne réponse mise en avant + explication                          |
| **FINISHED**           | `status = FINISHED`                                              | Bilan complet : matrice Stagiaires × Questions, analyse par thème (`ReferencielTopic`), stagiaires à accompagner, delta Positionnement/Révision, export PDF/CSV | Récapitulatif personnel (score %, bonnes réponses, thèmes à revoir) + podium si activé                                                                  | Synthèse collective (taux de réussite global, podium si activé)                                  |

### 3.2 Architecture Temps Réel, Sécurité & Zéro Fuite

#### Contrôle d'accès & Activation du module (`ORGANISME_MODULES`)

- **Module activable par organisme (`quiz`)** : enregistré dans `src/lib/organisme-modules/registry.ts` (`defaults: { available: true, enabled: false }`, aucune migration supplémentaire).
  - Si inactif : la section `quiz` est ajoutée à `hiddenSections` dans `src/app/admin/training/sessions/[id]/page.tsx`, aucune carte quiz n'est affichée sur `/espace`, et toutes les Server Actions formateur/stagiaire vérifient `isModuleActive(organismeId, "quiz")` en amont (les résultats historiques déjà enregistrés restent préservés en cas de désactivation ultérieure).
- **Co-animation (tous les formateurs de la session)** :
  - Toute action de création ou de pilotage temps réel vérifie : `requireOrganisme()` + `session.organismeId === user.organismeId` + **`canAnimateTrainingSession(user, session)`** : autorisé pour les `SUPER_ADMIN` / `ADMIN_ORGANISME` de l'organisme ainsi que **tous les formateurs rattachés à la session** (`session.formateurId === user.id` ou présent dans `TrainingSessionFormateur`).
  - Plusieurs formateurs de la session peuvent ouvrir le cockpit simultanément (ex. 1 formateur anime sur sa tablette, 1 co-formateur suit ou projette sur son PC) : les actions restent synchronisées en temps réel sur tous les cockpits ouverts.
- **Zéro secret côté stagiaire** : le stagiaire ne reçoit JAMAIS `correctAnswer` ni `explanation` tant que `currentQuestionRevealedAt === null` (et jamais en mode `hard` avant `FINISHED`), ni les réponses des autres stagiaires.
- **Zéro confiance dans le client** :
  - L'identité du stagiaire vient exclusivement du cookie `httpOnly` `rl_trainee` (`requireTrainee()` + `getTraineeInscription()`).
  - Les transitions d'état et les réponses sont **toujours** persistées via Server Actions PostgreSQL avant toute diffusion temps réel.

#### Flux de synchronisation temps réel

```mermaid
sequenceDiagram
    actor F as Formateur (Cockpit)
    participant SA as Next.js Server Actions (Prisma)
    participant DB as PostgreSQL (Supabase)
    participant RT as Supabase Realtime
    actor S as Stagiaire (/espace)

    Note over F,S: 1. Ouverture du salon & apparition 1-clic dans /espace
    F->>SA: createTrainingQuizSession(trainingSessionId, config)
    SA->>DB: INSERT QuizSession (status=LOBBY)
    SA-->>F: { quizSession }
    F->>RT: Broadcast "quiz-opened" sur training-session-{tsId}
    RT-->>S: Carte "Quiz en direct — Rejoindre" apparaît sans F5

    Note over F,S: 2. Connexion 1-clic stagiaire (idempotente)
    S->>SA: joinTrainingQuizAction(inscriptionId, quizSessionId)
    SA->>DB: UPSERT QuizParticipant (sessionId, traineeId)
    SA-->>S: { participant, state }
    S->>RT: Track Presence sur quiz-room-{qsId} (participantId, online)
    DB-->>RT: postgres_changes INSERT QuizParticipant (JWT authenticated)
    RT-->>F: Radar présence mis à jour (Stagiaire passe en 🟢 Connecté)

    Note over F,S: 3. Réponse en direct & vision temps réel formateur
    F->>SA: startTrainingQuizAction(quizSessionId)
    SA->>DB: UPDATE status=IN_PROGRESS, currentQuestionId=Q1
    F->>RT: Broadcast "state-changed" sur quiz-room-{qsId}
    RT-->>S: Affiche Q1 (resync via getTraineeQuizState si besoin)

    S->>SA: submitTrainingQuizAnswer(inscriptionId, quizSessionId, qId, optionId)
    SA->>DB: INSERT QuizAnswer + UPDATE QuizParticipant.score
    SA-->>S: { accepted: true, answeredAt }
    DB-->>RT: postgres_changes INSERT QuizAnswer (JWT authenticated ONLY)
    RT-->>F: Cockpit reçoit la réponse exacte -> MAJ histogramme + ligne stagiaire + matrice !
    S->>RT: Track Presence (hasAnswered: true)
    RT-->>F: Fallback visuel immédiat

    Note over F,S: 4. Révélation & Débriefing pédagogique
    F->>SA: revealQuestionAction(quizSessionId)
    SA->>DB: UPDATE currentQuestionRevealedAt = now()
    F->>RT: Broadcast "question-revealed" sur quiz-room-{qsId}
    RT-->>S: Fetch correction sécurisée (getQuestionRevealForTrainee) -> affiche ✅/❌ + explication
```

#### Pourquoi `postgres_changes` (JWT `authenticated`) pour le Cockpit Formateur est la meilleure architecture ici

RescueLearn dispose déjà d'une infrastructure éprouvée pour `Emargement` (`use-emargement.ts` + `/api/realtime/token`) :

- **Migration SQL dédiée (RLS + Publication Realtime)** :
  - Ajouter `public."QuizParticipant"`, `public."QuizAnswer"` et `public."QuizSession"` à la publication `supabase_realtime`.
  - Créer une policy `FOR SELECT TO authenticated` (idéalement scopée via un claim `organisme_id` dans le JWT généré par `/api/realtime/token` pour isoler les tenants au niveau RLS).
  - Rôle `anon` : **aucune policy (deny-all)** → aucun stagiaire ni anonyme ne peut écouter `postgres_changes` sur `QuizAnswer` ou `QuizParticipant`.
- **Côté Stagiaire (`/espace`)** :
  - Utilise uniquement **Broadcast** (`state-changed`, `question-revealed`, `paused`, `finished`) et **Presence** (état connecté / en ligne) sur le canal `quiz-room-${quizSessionId}`.
  - Zéro accès direct aux tables DB, zéro exposition des réponses des autres stagiaires.
  - Sur reconnexion (`visibilitychange` ou `SUBSCRIBED`), appelle une Server Action légère `getTraineeQuizSnapshot` pour être 100 % resynchronisé avec PostgreSQL (même après une coupure réseau ou une mise en veille iOS/Android).
- **Correction du bug React/Realtime V1** :
  - Le hook `useTrainingQuizRealtime` ne dépend **que** de `quizSessionId` (et `isHost`). Les callbacks utilisent `useEffectEvent` (ou `useRef`), de sorte que le canal WebSocket n'est ouvert **qu'une seule fois** pour toute la durée du quiz.
- **Gestion des quotas Supabase Realtime** :
  - En mode formation, prioriser les sessions liées à un `trainingSessionId` : relever ou dissocier le quota (ex. max 40 participants par session de formation au lieu de 20, sans bloquer un formateur en salle à cause de joueurs anonymes publics, et bascule automatique sur polling léger en mode dégradé).

---

## 4. Expérience Formateur — Vision totale sur tout ce qui se passe

### 4.1 Intégration dans la Phase « Animer »

Dans `src/app/admin/training/lib/session-progress.ts`, la phase **2. Animer** s'enrichit d'un 3e sous-onglet (affiché uniquement quand le module `quiz` est actif pour l'organisme) :

```
2. Animer
 ├── Émargement
 ├── Quiz            ← NOUVEAU (badge : "Live ●" si un quiz est actif, sinon nombre de quiz réalisés)
 └── Mises en situation
```

Dans `QuizTab` (vue principale de l'onglet), deux états coexistent proprement :

1. **Un quiz est actif (`LOBBY` ou `IN_PROGRESS`)** : le **Cockpit Live** s'affiche immédiatement en pleine largeur (avec possibilité de réduire ou de consulter l'historique des quiz précédents).
2. **Aucun quiz actif** : écran d'accueil sobre avec :
   - Bouton primaire **« Lancer un quiz »** (ouvre la modale/sheet de configuration).
   - Cartes de synthèse de la session (si au moins 1 quiz terminé) : _Score moyen Positionnement_, _Score moyen Révision/Bilan_, _Progression moyenne (+X pts)_, _Notions les plus fragiles_.
   - Liste chronologique des quiz déjà passés dans cette session (cliquables pour ouvrir le **Rapport détaillé**).

### 4.2 Assistant de lancement d'un quiz (Configuration rapide en < 15 secondes)

Le formateur clique sur **« Lancer un quiz »** et choisit :

1. **Objectif pédagogique** (boutons radio visuels) :
   - 🎯 **Positionnement initial** (par défaut si aucun quiz lancé dans la session — pré-coche _Masquer le classement aux stagiaires_ pour éviter toute pression en début de formation)
   - 🔄 **Révision / Point d'étape**
   - 📋 **Évaluation / Bilan final**
   - _(Libellé optionnel, ex. « Jour 1 — Bilan Hémorragies »)_
2. **Sélection du quiz** :
   - Liste des quiz publics globaux (`status: PUBLISHED`, `archivedAt: null`), **automatiquement filtrés et mis en avant** selon `session.type` (correspondance entre `TrainingSession.type` — `PSC`, `PSE1`, `PSE2`, `SST` — et `Quiz.referenciel.levels` / `Quiz.level.name`).
   - Toggle « Voir tous les niveaux » + barre de recherche + prévisualisation du nombre de questions, durée estimée et thèmes (`ReferencielTopic`) couverts.
3. **Public cible** :
   - Toute la session _(par défaut)_ ou un **Groupe (`TrainingGroup`)** précis (pré-sélectionné sur le groupe du formateur connecté, comme dans `practice-tab.tsx`).
4. **Paramètres d'animation** (avec valeurs par défaut intelligentes, repliables dans « Options avancées ») :
   - **Rythme** : _Piloté par le formateur_ (`HOST_CONTROLLED`, recommandé) vs _Automatique_ (`AUTO`).
   - **Chronomètre & Correction** : _Sans chrono_ (`easy`), _Chrono + explication_ (`medium`, défaut), _Mode examen sans correction immédiate_ (`hard`).
   - **Classement stagiaires** : _Afficher le podium final_ / _Masquer le classement (mode bienveillant)_.

> [!TIP]
> **Règle d'unicité opérationnelle** : un seul quiz actif (`LOBBY` ou `IN_PROGRESS`) à la fois par `trainingSessionId` (ou par `groupId` si les groupes travaillent en parallèle avec 2 formateurs). Cela évite toute ambiguïté côté `/espace` sur quel quiz rejoindre en 1 clic.

### 4.3 Le Cockpit de Supervision Temps Réel (Vision à 360°)

Le formateur voit absolument tout ce qui se passe durant la session sur un écran unique clair et sans surcharge cognitive :

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│ [● EN DIRECT] Positionnement initial — PSC Secours de base    Q 3 / 10   ⏱ 00:18 │
│ [ ⏸ Pause ]  [ 👁 Révéler correction ]  [ ⏭ Question suivante ]  [ 📺 Projection ] │
├──────────────────────────────────────────────┬───────────────────────────────────┤
│ ZONE A — QUESTION & RÉPARTITION LIVE         │ ZONE B — RADAR STAGIAIRES (9/10)  │
│                                              │ [Filtre: Tous | En attente | ❌]  │
│ « Quelle est la conduite à tenir devant      │                                   │
│   une hémorragie externe qui persiste... »   │ 🟢 Alice Martin    ✅ B   3.2s   │
│                                              │ 🟢 Lucas Bernard   ❌ A   4.8s   │
│  [A] Poser un 2e pansement     ██ 2 (25%)    │ 🟢 Chloé Petit     ✅ B   5.1s   │
│  [B] ✓ Compression manuelle    █████ 5 (63%) │ 🟢 Karim Diallo    ✅ B   6.0s   │
│  [C] Garrot systématique       █ 1 (12%)     │ 🟢 Emma Laurent    ⏳ Réfléchit… │
│  [D] Attendre les secours      ░ 0 (0%)      │ 🟡 Hugo Moreau     ⚠ Déconnecté  │
│                                              │ ⚪ Sophie Leroy    Non rejoint    │
│  Taux de réussite actuel : 63% (5/8)         │                                   │
│  ⚠ 3 stagiaires en erreur (cliquer une barre │ ── Stagiaires à surveiller ──    │
│    pour filtrer leurs prénoms)               │ ⚠ Lucas Bernard : 33% (1/3)      │
│                                              │                                   │
│  [Explication & Lien Référentiel p.42 ↗]     │                                   │
├──────────────────────────────────────────────┴───────────────────────────────────┤
│ ZONE C (Onglets bas) : [ Matrice Stagiaires × Questions ]  [ Flux d'événements ] │
│                                                                                  │
│ Stagiaire       │ Score │ Q1 │ Q2 │ Q3 (live) │ Q4 │ ... │ Moy. temps            │
│ Alice Martin    │ 100%  │ ✅ │ ✅ │ ✅ (B)    │ ·  │     │ 3.8s                  │
│ Lucas Bernard   │  33%  │ ✅ │ ❌ │ ❌ (A)    │ ·  │     │ 5.4s                  │
│ Emma Laurent    │  50%  │ ❌ │ ✅ │ ⏳        │ ·  │     │ 7.1s                  │
└──────────────────────────────────────────────────────────────────────────────────┘
```

#### Détail des 4 vues temps réel du formateur

1. **Barre de pilotage infaillible (jamais bloquée)** :
   - **Démarrer** (en `LOBBY`, même si un stagiaire inscrit est absent de la salle).
   - **Pause / Reprendre** : gèle le chronomètre instantanément pour toute la salle.
   - **Révéler la correction maintenant** : clôture la réception des réponses pour la question en cours (même si tous n'ont pas répondu), affiche les résultats et l'explication aux stagiaires, et ouvre le temps de débriefing oral.
   - **Question suivante** (ou **Clôturer le quiz** sur la dernière question).
   - **Bouton « Mode Projection »** : ouvre dans un nouvel onglet (ou fenêtre dédiée au vidéoprojecteur) la route `/admin/training/sessions/[id]/quiz/[quizSessionId]/project` parfaitement synchronisée, mais **expurgée des noms et des réponses individuelles**.
   - **Copier le lien / code de secours** : pour un stagiaire qui n'aurait pas encore ouvert son `/espace`.

2. **Zone A — Analyse en direct de la question active** :
   - Énoncé de la question + thème associé (`ReferencielTopic.chapter` / `title`).
   - **Histogramme temps réel A / B / C / D** : barres animées se remplissant à chaque réponse reçue (nombre + pourcentage).
   - **Drill-down au clic/survol sur une option** : voir exactement quels stagiaires ont choisi chaque option pour cibler le débriefing.
   - **Jauge de réussite live + Alerte pédagogique** : Vert (`>= 80%`), Ambre (`60–79%`), Rouge (`< 60%` : _« Notion à reprendre à l'oral »_).
   - **Temps de réponse moyen** : détecte une hésitation collective même si le taux de réussite est bon.
   - **Bloc Explication & Source Référentiel** : affiché côté formateur avec `QuestionReferenceLink` vers la page exacte du PDF du référentiel.

3. **Zone B — Radar de présence et statut individuel de TOUS les inscrits** :
   - Croisement automatique entre `Inscriptions` (statuts comptés : `inscrit`, `présent`, `présent_partiel`, filtrés par `groupId` si quiz de groupe) et `QuizParticipant` + Supabase Presence.
   - **4 états clairs par stagiaire** :
     - 🟢 **Connecté — A répondu** : badge `✅ B (3.2s)` ou `❌ A (4.8s)` en temps réel.
     - 🟢 **Connecté — En réflexion** (`⏳`).
     - 🟡 **Déconnecté / En veille** (`⚠`) : avait rejoint le quiz mais présence WebSocket perdue.
     - ⚪ **Non rejoint** : inscrit à la formation mais pas encore entré dans le quiz (action rapide : « Copier son lien d'accès /espace »).
   - **Filtres rapides** : _Tous_, _En attente de réponse_, _En erreur sur cette question_, _Hors-ligne / Non rejoints_.
   - **Encart « Alertes d'accompagnement »** : signale automatiquement tout stagiaire cumulant `< passingScore` après au moins 3 questions ou 2 erreurs consécutives.

4. **Zone C — Matrice complète Live (`Stagiaires × Questions`) & Journal d'activité** :
   - **Onglet Matrice** : chaque stagiaire en ligne, chaque question en colonne (`Q1`..`Qn`), colonne **Score pédagogique (%)** triable + **Temps moyen** + ligne de synthèse du taux de réussite par question.
   - **Onglet Flux temps réel** : journal chronologique horodaté des événements (connexions, déconnexions, réponses soumises, pauses, passages de questions).

### 4.4 Mode Projection / Écran Salle (Double écran formateur)

- **Route dédiée** : `/admin/training/sessions/[id]/quiz/[quizSessionId]/project` (layout épuré, sans sidebar admin, grande typographie lisible au fond de la salle).
- **Garantie de confidentialité** :
  - Jamais d'affichage de qui a fait faux.
  - En `LOBBY` : titre du quiz, instruction _« Ouvrez votre Espace Stagiaire pour rejoindre en 1 clic »_, QR code vers `/espace`, liste des prénoms connectés (ou simple compteur si `anonymousProjection`).
  - En `QUESTION_OPEN` : énoncé grand format, 4 cartes A/B/C/D neutres, barre de chrono, compteur `X / Y réponses`.
  - En `QUESTION_REVEAL` : barres de répartition anonymes A/B/C/D, mise en surbrillance verte de la bonne réponse, affichage de l'explication pédagogique.
  - En `FINISHED` : taux de réussite collectif + Top 3 podium (uniquement si `showLeaderboardToTrainees === true`).

---

## 5. Expérience Stagiaire — Connexion en 1 clic depuis `/espace`

### 5.1 Apparition temps réel sur la page de session (`/espace/sessions/[inscriptionId]`)

1. **Priorité dans `getNextAction` (`src/app/espace/sessions/[inscriptionId]/view-model.ts`)** :
   - Nouveau type d'action : `{ kind: "live-quiz"; quiz: ActiveQuizView }`.
   - Ordre de priorité :
     1. `currentSlot?.state === "open"` (émargement ouvert à signer) — _si un quiz est aussi actif en même temps, afficher la carte Quiz juste en dessous dans `main` pour ne jamais masquer l'un par l'autre_.
     2. `activeQuiz !== null` → **`{ kind: "live-quiz", quiz: activeQuiz }`** (carte mise en avant avec pastille pulsée « En direct » et gros bouton **« Rejoindre le quiz »**).
     3. `prepare` / `evaluation` / `sign (déjà signé)` / `attestation` / `next-slot`.
2. **Détection instantanée sans rechargement manuel** :
   - Un composant client léger (`LiveQuizListener`) monté sur `/espace/sessions/[inscriptionId]` (uniquement lorsque le module `quiz` est actif et `phase === "during"` ou `phase === "before"` le jour J) s'abonne en Broadcast au canal `training-session-${session.id}-live`.
   - Dès que le formateur crée ou clôture un quiz, le composant déclenche `router.refresh()` → la carte « Rejoindre en 1 clic » apparaît automatiquement sans recharger la page.
   - Maintien du `visibilitychange` déjà présent dans `slot-refresh.tsx` pour le réveil d'écran.

### 5.2 Parcours 1-clic zéro friction (`/espace/sessions/[inscriptionId]/quiz/[quizSessionId]`)

1. Le stagiaire clique sur **« Rejoindre le quiz »** depuis son portail `/espace`.
2. La page serveur valide `requireTrainee()` + `getTraineeInscription(access, inscriptionId)` + `isModuleActive(organismeId, "quiz")` + appartenance du `quizSessionId` à `inscription.trainingSessionId` (et au `groupId` si le quiz est ciblé sur un groupe).
3. **Auto-inscription idempotente côté serveur (sans formulaire de pseudo)** :
   - Génération automatique du nom d'affichage à partir de `Trainee` (déchiffré côté serveur) : `Prénom N.` (ex. `Marie D.`), avec fonction utilitaire pure `buildTraineeDisplayNickname(trainee, existingNicknames)` gérant les homonymes (`Marie Du.`, puis `Marie D. #2`) et les prénoms manquants (`Stagiaire`).
   - `prisma.quizParticipant.upsert` sur la contrainte `@@unique([sessionId, traineeId])` → rafraîchissement, changement d'onglet ou double-clic sans doublon.
   - Autorisé aussi bien en `LOBBY` qu'en `IN_PROGRESS` (reprise transparente pour les retardataires ou après mise en veille).
4. **Expérience de jeu mobile-first** :
   - Boutons tactiles `min-h-[64px]`, contrastes conformes WCAG, respect de `prefers-reduced-motion`.
   - Synchronisation du chronomètre sur `currentQuestionStartedAt` compensée par `serverNow`.
   - Soumission optimiste anti-double-tap, révélation synchronisée sur `QUESTION_REVEAL` (avec explication + `QuestionReferenceLink` sauf mode `hard`).
   - En `FINISHED` : bilan individuel (`score %`, atteinte du seuil, notions à consolider par `ReferencielTopic`, podium si autorisé) et bouton **« Retour à ma formation »**.
5. **Historique consultable dans `/espace`** :
   - Carte secondaire « Mes quiz » dans `/espace/sessions/[inscriptionId]` listant les quiz terminés auxquels le stagiaire a participé, avec son score `%` et accès en lecture seule à la correction.

---

## 6. Traçabilité Pédagogique Automatique & Qualiopi

### 6.1 Modèle d'indicateurs pédagogiques (`src/lib/training/quiz-analytics.ts`)

> [!IMPORTANT]
> **Distinction fondamentale** : les **points de vitesse** (`QuizParticipant.score`, 500–1000 pts/question) servent à l'aspect ludique/classement, mais la **traçabilité pédagogique** repose exclusivement sur des métriques objectives :
>
> - **Taux de réussite (%)** : `Math.round((correctCount / totalQuestions) * 100)`
> - **Atteinte du seuil** : `accuracyPercent >= quiz.passingScore`
> - **Couverture** : `answeredCount / totalQuestions`
> - **Progression Δ (Positionnement → Révision/Évaluation)** : écart en points de pourcentage entre le premier quiz `POSITIONING` et le dernier quiz `REVISION`/`EVALUATION` de la session.

```typescript
export interface TraineeQuizMetric {
  quizSessionId: string;
  quizTitle: string;
  label: string | null;
  purpose: "POSITIONING" | "REVISION" | "EVALUATION" | null;
  finishedAt: string | null;
  participated: boolean;
  answeredCount: number;
  correctCount: number;
  totalQuestions: number;
  accuracyPercent: number | null; // null si non participé
  passingScore: number;
  passed: boolean | null;
  avgResponseTimeMs: number | null;
}

export interface TraineeSessionQuizSummary {
  traineeId: string;
  inscriptionId: string;
  quizzes: TraineeQuizMetric[];
  positioningPercent: number | null;
  latestRevisionOrEvalPercent: number | null;
  progressionDelta: number | null; // ex: +32 (points de %)
  overallAveragePercent: number | null;
  weakTopics: Array<{
    topicId: string;
    title: string;
    chapter: string;
    accuracyPercent: number;
  }>;
}
```

### 6.2 Points d'alimentation automatique dans RescueLearn

| Emplacement                                                              | Ce qui est alimenté automatiquement                                                                                                                                                                                                                                                   | Valeur métier / Qualiopi                                                                                       |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **1. Phase « Animer » → Onglet `Quiz` (Rapport post-quiz)**              | Matrice finale Stagiaires × Questions, taux de réussite par question, radar des thèmes `ReferencielTopic` fragiles, export CSV.                                                                                                                                                       | Permet au formateur d'ajuster immédiatement ses ateliers pratiques et cas concrets sur les notions ratées.     |
| **2. Phase « Clôturer » → Onglet `Résultats`** (`results-section.tsx`)   | Badge synthétique par stagiaire à côté d'`Émargement X/Y` et `Suivi FISE` (ex. `Positionnement 50% → Bilan 90% (+40 pts)` ou `Quiz 85%`), avec infobulle détaillant chaque quiz.                                                                                                      | Éclaire la décision finale (`Acquis` / `Non acquis`) sans se substituer au jugement du formateur.              |
| **3. Phase « Clôturer » → Onglet `Documents`** (`documents-section.tsx`) | Nouveau document PDF dédié (`pdf-quiz-bilan.tsx`, réutilisant `SharedChromePage` sans altérer les trames FISE) : **« Bilan pédagogique des quiz »** (en-tête organisme, méta session, tableau nominatif des scores par quiz, progression Avant/Après, synthèse collective par thème). | Preuve tangible d'évaluation des acquis à l'entrée et en cours/fin de formation (Indicateurs Qualiopi 8 & 11). |
| **4. Fiche Stagiaire** (`training-history-section.tsx`)                  | Affichage synthétique des scores aux quiz de la session (et progression) dans « Formations plateforme ».                                                                                                                                                                              | Historique individuel consolidé sur la fiche stagiaire.                                                        |
| **5. Portail Stagiaire (`/espace`)**                                     | Carte « Mes quiz » en lecture seule après clôture du quiz (scores + accès aux explications & références).                                                                                                                                                                             | Auto-évaluation et ancrage mémoriel post-formation.                                                            |

---

## 7. Architecture des fichiers & Modularité (`< 400 lignes`)

Conformément aux règles du projet (zéro `any`, Zod, `logger`, fichiers courts `< 400 lignes`, séparation logique pure / server actions / composants UI) :

### 7.1 Couche domaine & logique pure (`src/lib/training/`)

- `src/lib/training/quiz-schemas.ts` — Schémas Zod (`createTrainingQuizSchema`, `submitTrainingAnswerSchema`, etc.) et types partagés sérialisables (`TrainingQuizSummary`, `LiveQuizSnapshot`, `HostLiveState`, `TraineeLiveState`).
- `src/lib/training/quiz-analytics.ts` — Fonctions pures (100 % testables en TU) : calcul de `accuracyPercent`, `progressionDelta`, matrice Stagiaires × Questions, agrégats par option A/B/C/D, alertes stagiaires en difficulté, synthèse par `ReferencielTopic`, génération de `nickname` sans collision.
- `src/lib/training/quiz-state.ts` — Machine à états pure (`deriveQuizPhase`, `computeRemainingMs`, `canTransition`, `isQuestionTimedOut`).

### 7.2 Server Actions & Temps Réel

- `src/app/admin/training/actions/quiz.ts` — Actions formateur sécurisées (`requireOrganisme()` + `isModuleActive("quiz")` + `canAnimateTrainingSession`) :
  - `getSessionQuizData(trainingSessionId)`
  - `getAvailableQuizzesForSession(trainingSessionId)` (catalogue filtré par niveau/référentiel)
  - `createTrainingQuizSession(trainingSessionId, rawInput)`
  - `getHostQuizLiveSnapshot(quizSessionId)` (état complet + toutes les réponses + inscrits)
  - `startTrainingQuizSession(quizSessionId)`
  - `pauseTrainingQuizQuestion(quizSessionId)` / `resumeTrainingQuizQuestion(quizSessionId)`
  - `revealTrainingQuizQuestion(quizSessionId)`
  - `nextTrainingQuizQuestion(quizSessionId)`
  - `finishTrainingQuizSession(quizSessionId)`
  - `deleteTrainingQuizSession(quizSessionId)` _(uniquement si `LOBBY` avec 0 réponse, jamais de suppression silencieuse d'un quiz terminé pour préserver l'audit)_
- `src/app/espace/quiz-actions.ts` — Actions stagiaire sécurisées (`requireTrainee()` + `getTraineeInscription()` + `isModuleActive("quiz")`) :
  - `joinTrainingQuizAction(inscriptionId, quizSessionId)`
  - `getTraineeQuizSnapshot(inscriptionId, quizSessionId)`
  - `submitTrainingQuizAnswer(inscriptionId, quizSessionId, questionId, optionId)`
  - `getTraineeQuestionReveal(inscriptionId, quizSessionId, questionId)`
- `src/app/api/realtime/token/route.ts` — Enrichissement du JWT Realtime avec le claim `organisme_id` (isolation multi-tenant au niveau RLS).

### 7.3 Interface Formateur (`src/app/admin/training/sessions/[id]/`)

- `components/quiz/quiz-tab.tsx` — Conteneur principal de l'onglet « Quiz » dans Phase « Animer ».
- `components/quiz/launch-quiz-dialog.tsx` — Modale de sélection du quiz et paramètres d'animation.
- `components/quiz/hooks/use-host-quiz-live.ts` — Hook Realtime stable (JWT `/api/realtime/token` + `postgres_changes` sur `QuizParticipant` & `QuizAnswer` + Presence + Broadcast contrôle).
- `components/quiz/live-cockpit.tsx` — Orchestrateur du cockpit temps réel (barre de contrôle + layout 2 colonnes + zone basse).
- `components/quiz/live-question-panel.tsx` — Question active, histogramme temps réel A/B/C/D cliquable, alerte réussite, explication + `QuestionReferenceLink`.
- `components/quiz/live-trainees-radar.tsx` — Liste temps réel de tous les inscrits (Connecté / Répondu / En réflexion / Déconnecté / Non rejoint) + filtres + alertes d'accompagnement.
- `components/quiz/live-matrix-panel.tsx` — Matrice temps réel Stagiaires × Questions + onglet Flux d'événements.
- `components/quiz/quiz-report-dialog.tsx` — Vue rapport complet d'un quiz terminé + export CSV.
- `quiz/[quizSessionId]/project/page.tsx` + `components/quiz/projection-view.tsx` — Route plein écran dédiée au vidéoprojecteur (sans noms ni réponses en cours).
- `src/app/admin/training/lib/pdf-quiz-bilan.tsx` — Générateur PDF « Bilan pédagogique des quiz » (intégré à `DocumentsSection`).

### 7.4 Interface Stagiaire (`src/app/espace/sessions/[inscriptionId]/`)

- `components/live-quiz-listener.tsx` — Abonnement Broadcast léger qui rafraîchit la page dès qu'un quiz s'ouvre ou se ferme.
- `components/live-quiz-card.tsx` — Carte « Quiz en direct — Rejoindre en 1 clic » (dans `NextActionCard` + affichage parallèle si émargement ouvert).
- `components/quiz-history-card.tsx` — Historique des quiz réalisés par le stagiaire sur cette session.
- `quiz/[quizSessionId]/page.tsx` — Server Component : auth + `upsert` idempotent du participant + chargement snapshot initial.
- `quiz/[quizSessionId]/components/trainee-quiz-client.tsx` — Orchestrateur client + hook Realtime Broadcast/Presence stable + resync `visibilitychange`.
- `quiz/[quizSessionId]/components/trainee-question-view.tsx` — Vue tactile mobile-first (question, timer, sélection, révélation + explication).
- `quiz/[quizSessionId]/components/trainee-summary-view.tsx` — Bilan individuel de fin de quiz.

### 7.5 Fichiers existants à adapter

- `src/lib/organisme-modules/registry.ts` (ajout du module activable `quiz` avec `defaults: { available: true, enabled: false }`).
- `src/lib/documents/registry.ts` (optionnel : ajout `"quiz-bilan"` ou carte conditionnelle dans `DocumentsSection` quand le module `quiz` est actif / qu'au moins un quiz terminé existe).
- `prisma/schema/quiz.prisma` & `prisma/schema/training.prisma` + 2 migrations (schéma + RLS/Realtime publication).
- `src/lib/prisma.ts` (déchiffrement `participants` / `quizSessions`).
- `src/lib/retention-service.ts` (anonymisation `QuizParticipant.nickname`).
- `src/app/api/cron/cleanup-sessions/route.ts` (seuil 6h pour sessions de formation + `finishedAt`).
- `src/app/admin/training/lib/session-progress.ts` (ajout section `quiz` dans `animate`).
- `src/app/admin/training/sessions/[id]/page.tsx` & `session-workspace.tsx` (chargement & branchement `QuizTab`, gating `hiddenSections`, transmission des stats quiz à `ResultsSection` et `DocumentsSection`).
- `src/app/admin/training/sessions/[id]/components/close/results-section.tsx` (badge scores & progression).
- `src/app/admin/training/sessions/[id]/components/close/documents-section.tsx` (téléchargement PDF Bilan Quiz).
- `src/app/admin/training/stagiaires/[id]/components/training-history-section.tsx` (affichage synthétique des quiz).
- `src/app/espace/sessions/[inscriptionId]/page.tsx`, `view-model.ts`, `next-action-card.tsx`.
- `src/data/changelog.ts` (mise à jour du changelog public à la fin de l'implémentation).

---

## 8. Plan de mise en œuvre incrémental (5 lots)

```mermaid
flowchart LR
    L1["Lot 1<br/>DB, Prisma, RLS<br/>& Logique pure"] --> L2["Lot 2<br/>Actions Formateur<br/>& Stagiaire"]
    L2 --> L3["Lot 3<br/>Cockpit Formateur<br/>& Projection"]
    L2 --> L4["Lot 4<br/>Portail /espace<br/>1-clic & Jeu Mobile"]
    L3 --> L5["Lot 5<br/>Traçabilité, PDF<br/>& Changelog"]
    L4 --> L5
```

| Lot                                                 | Périmètre                                                                                                                                                                                                                                                                                                     | Livrable vérifiable                                                                            |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| **Lot 1 — Socle DB, Sécurité & Domaine**            | Migration Prisma (`QuizSession` enrichi, `@@unique([sessionId, traineeId])`, index), migration SQL RLS + `supabase_realtime`, module `quiz` dans `ORGANISME_MODULES`, hooks déchiffrement `prisma.ts`, `retention-service.ts`, `quiz-schemas.ts`, `quiz-state.ts`, `quiz-analytics.ts` + TU 100 %.            | `bun run db:generate` + TU verts sur analytics, machine à états, chiffrement et anonymisation. |
| **Lot 2 — Backend Server Actions**                  | `actions/quiz.ts` (pilotage formateur, co-animation, catalogue filtré, snapshot live) et `espace/quiz-actions.ts` (join 1-clic idempotent, soumission sécurisée, révélation) + adaptation cron `cleanup-sessions` + tests d'intégration Vitest (dont tests OWASP cross-tenant, module inactif & anti-triche). | Tous les scénarios métier + sécurité couverts par tests automatisés.                           |
| **Lot 3 — Cockpit Formateur & Mode Projection**     | Section `quiz` dans « Animer », `LaunchQuizDialog`, `useHostQuizLive`, `LiveCockpit` (histogramme live, radar présences, matrice live, flux, contrôles Pause/Révéler/Suivant), route `project` plein écran.                                                                                                   | Le formateur lance, supervise en temps réel et projette un quiz de bout en bout.               |
| **Lot 4 — Expérience Stagiaire 1-clic (`/espace`)** | `LiveQuizListener`, `LiveQuizCard` dans `NextActionCard`, route `/espace/sessions/[inscriptionId]/quiz/[quizSessionId]`, UI mobile-first, reprise après veille/F5, carte « Mes quiz ».                                                                                                                        | Un stagiaire rejoint en 1 clic sans pseudo, joue en live et retrouve ses résultats.            |
| **Lot 5 — Traçabilité Pédagogique & Clôture**       | Rapport post-quiz + export CSV, badges dans `ResultsSection`, PDF séparé « Bilan pédagogique des quiz » dans `DocumentsSection`, historique sur la fiche stagiaire, mise à jour `src/data/changelog.ts`.                                                                                                      | Chaîne complète Positionnement → Animation → Traçabilité Qualiopi validée.                     |

---

## 9. Stratégie de tests & Validation « Zero Failure »

### Tests unitaires (100 % de couverture sur la logique pure)

- `src/lib/training/quiz-state.test.ts` : transitions valides/invalides, calcul temps restant avec pause/reprise, grace period timeout.
- `src/lib/training/quiz-analytics.test.ts` : pourcentage de réussite, delta Positionnement → Révision/Évaluation, agrégation par option A/B/C/D, détection des stagiaires en difficulté, analyse par `ReferencielTopic`, génération/désambiguïsation de `nickname`.
- `src/app/espace/sessions/[inscriptionId]/view-model.test.ts` : priorité de `live-quiz` dans `getNextAction`.
- `src/app/admin/training/lib/session-progress.test.ts` : résolution de la section `quiz` dans `animate` (visible / masquée via `hiddenSections`).
- `src/lib/prisma-extension.test.ts` & `src/lib/retention-service.test.ts` : déchiffrement `participants[].trainee` et anonymisation des `nickname`.

### Tests d'intégration Server Actions & Sécurité (OWASP)

- **Isolation multi-tenant & module** : un formateur de l'organisme B ne peut ni lire, ni piloter, ni projeter un quiz de l'organisme A ; un organisme avec le module `quiz` désactivé est refusé côté serveur.
- **Co-animation** : un co-formateur assigné dans `TrainingSessionFormateur` ou un `ADMIN_ORGANISME` peut ouvrir et piloter le cockpit ; un formateur de l'organisme non rattaché à la session ne peut pas piloter.
- **Anti-triche stagiaire** :
  - `getTraineeQuizSnapshot` ne renvoie jamais `correctAnswer` ni `explanation` tant que `currentQuestionRevealedAt === null`.
  - Un stagiaire inscrit à la session A ne peut pas rejoindre un quiz de la session B ni un quiz restreint à un autre `TrainingGroup`.
  - Soumission hors question active, après révélation, après timeout ou en doublon rejetée proprement.
- **Idempotence & résilience** : double appel à `joinTrainingQuizAction` renvoie le même `participantId` ; reconnexion en `IN_PROGRESS` conserve les réponses passées.

### Pipeline obligatoire avant validation de chaque lot

```bash
bun run type-check && bun run validate && bun run test && bun x lint-staged
```

---

## 10. Risques techniques & Points de vigilance

| Risque                                                                | Impact                                                                                     | Mitigation prévue                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Quotas Supabase Realtime (Free Tier : 200 connexions simultanées)** | Plusieurs organismes lançant un quiz lundi 9h pourraient saturer les connexions WebSocket. | 1) Corriger le bug de re-souscription V1 (1 seul canal par participant). 2) Ne monter `LiveQuizListener` sur `/espace` que lorsque le module `quiz` est actif et le jour de la formation (`phase === "during"`). 3) Mode dégradé automatique : si le canal Realtime passe en `CHANNEL_ERROR`/`TIMED_OUT`, bascule transparente sur un rafraîchissement léger (toutes les 3s côté formateur, 4s côté stagiaire) pour que la séance en salle ne soit **jamais** interrompue. |
| **Mise en veille smartphone (iOS Safari / Android Chrome)**           | Le WebSocket se coupe quand l'écran s'éteint entre deux explications du formateur.         | Sur `visibilitychange` (`visible`) et `online`, reconnexion du canal + appel immédiat de `getTraineeQuizSnapshot` pour synchroniser la question active et le chrono.                                                                                                                                                                                                                                                                                                       |
| **Stagiaire sans smartphone ou sans lien `/espace` activé**           | Ne peut pas participer au quiz numérique.                                                  | Le radar affiche « Non rejoint » avec action rapide « Copier son lien d'accès » ; le bouton « Révéler » / « Suivant » n'est **jamais** bloqué par les non-répondants ; le stagiaire est marqué _Non participé_ (et non `0%`) dans les statistiques pour ne pas fausser la moyenne.                                                                                                                                                                                         |
| **Performances du Cockpit Formateur**                                 | 25 stagiaires répondant dans la même seconde = rafale de 25 événements `postgres_changes`. | Mise à jour locale optimiste de l'état React à partir du payload `postgres_changes` (`QuizAnswer` contient `participantId`, `questionId`, `optionId`, `isCorrect`, `responseTime`) sans refaire de requête serveur à chaque réponse.                                                                                                                                                                                                                                       |

---

## 11. Arbitrages produit validés (périmètre figé V1 → V2)

| #      | Décision validée                                       | Traduction technique immédiate (V1)                                                                                                                                                                                                                               | Ouverture V2                                                                                                                                                                                                                 |
| ------ | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Q1** | **Catalogue de quiz publics publiés en V1**            | `getAvailableQuizzesForSession` lit uniquement les `Quiz` globaux (`status: PUBLISHED`, `archivedAt: null`) pré-filtrés par niveau/référentiel de la session.                                                                                                     | Ajout d'un champ optionnel `Quiz.organismeId String?` + Quiz Builder d'organisme, sans casser le contrat `getAvailableQuizzesForSession` (il suffira d'élargir le `where` à `OR: [{ organismeId: null }, { organismeId }]`). |
| **Q2** | **Module activable par organisme**                     | Entrée `quiz` dans `src/lib/organisme-modules/registry.ts` (`available: true, enabled: false`), vérification `isModuleActive(organismeId, "quiz")` dans `SessionDetailsPage` (`hiddenSections`), `/espace` et toutes les Server Actions.                          | Activation self-service par l'admin organisme (et verrouillage/déblocage par le super-admin déjà supporté nativement).                                                                                                       |
| **Q3** | **Co-animation par tous les formateurs de la session** | Helper `canAnimateTrainingSession(user, session)` autorisant le propriétaire (`formateurId`), tous les membres de `TrainingSessionFormateur`, ainsi que les `ADMIN_ORGANISME` / `SUPER_ADMIN` de l'organisme. Synchronisation multi-cockpits native via Realtime. | —                                                                                                                                                                                                                            |
| **Q4** | **Document PDF séparé**                                | Nouveau document téléchargeable **« Bilan pédagogique des quiz (PDF) »** (`src/app/admin/training/lib/pdf-quiz-bilan.tsx`) dans _Clôturer → Documents_, réutilisant l'en-tête/charte `SharedChromePage` sans altérer les trames officielles FISE.                 | Possibilité d'ajouter le modèle `quiz-bilan` au Document Builder si personnalisation demandée.                                                                                                                               |
