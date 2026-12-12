export interface ChangelogItem {
  id: string;
  title: string;
  description: string;
  date?: string; // Optionnel si planifié/en cours
  status: "completed" | "in-progress" | "planned";
  category: "feature" | "improvement" | "bugfix";
  details?: string[];
}

export const changelogData: ChangelogItem[] = [
  {
    id: "emargement-formateurs-session",
    title: "Émargement des Formateurs sur les Sessions",
    description:
      "Les formateurs affectés à une session peuvent désormais émarger leur présence sur chaque créneau, directement depuis le tableau d'émargement ou via le code PIN de la salle, avec reprise automatique sur la feuille d'émargement PDF.",
    date: "2026-12-12",
    status: "completed",
    category: "feature",
    details: [
      "Nouvelle section « Formateurs » affichée sous les stagiaires dans le tableau d'émargement, alignée sur les mêmes créneaux et synchronisée en temps réel en co-animation.",
      "Émargement autonome possible par code PIN ou QR Code depuis la page de validation, sans signature manuscrite obligatoire.",
      "Respect des règles de traçabilité Qualiopi : chaque formateur pointe sa propre présence, tandis que les administrateurs de l'organisme peuvent ajuster l'ensemble de l'équipe pédagogique.",
      "Intégration automatique de la section « Formateurs » sous les stagiaires dans l'export PDF de la feuille d'émargement (et conservation de l'historique si un formateur est remplacé en cours de session).",
    ],
  },
  {
    id: "rendu-markdown-cartes-memo",
    title: "Mise en Forme des Cartes Mémo et Flashcards",
    description:
      "Le texte mis en forme (gras, italique et listes numérotées) est désormais correctement affiché sur l'ensemble des cartes mémo et flashcards pour une mémorisation plus lisible.",
    date: "2026-12-11",
    status: "completed",
    category: "bugfix",
    details: [
      "Interprétation du formatage Markdown (gras, italique, listes) sur les flashcards des parcours de progression et dans la bibliothèque de cartes mémo.",
      "Mise en liste automatique des étapes numérotées sur une même ligne (1., 2., 3.) pour améliorer la lisibilité des conduites à tenir.",
      "Rendu sécurisé sans injection HTML brute sur les micro-cours, flashcards et explications de quiz.",
    ],
  },
  {
    id: "mini-jeux-parcours-progression",
    title: "Mini-Jeux Interactifs dans les Parcours de Progression",
    description:
      "Trois nouveaux mini-jeux interactifs viennent dynamiser vos leçons entre micro-cours et QCM pour ancrer vos réflexes de secourisme tout en gagnant des bonus d'XP de rapidité.",
    date: "2026-12-06",
    status: "completed",
    category: "feature",
    details: [
      "Chrono-Procédure : remettez dans le bon ordre les étapes d'une conduite à tenir (avec parfois un geste dangereux ou inutile à écarter).",
      "Duos Secouristes : associez rapidement les signes aux détresses, le matériel aux débits ou les numéros aux services d'urgence.",
      "Trieur Réflexe : classez des situations par glissement (swipe tactile ou boutons) dans 2 ou 3 catégories, avec récapitulatif explicatif après validation.",
      "Bonus « Réflexe ! +5 XP » attribué sur la première réussite d'un nœud lorsque vous complétez un mini-jeu sans erreur sous le temps cible.",
    ],
  },
  {
    id: "quiz-multijoueur-animer-session",
    title: "Quiz Multijoueur Intégré à la Phase « Animer »",
    description:
      "Animez des quiz de positionnement, de révision ou de bilan directement dans vos sessions de formation : vos stagiaires rejoignent en 1 clic depuis leur Espace Stagiaire et vous supervisez chaque réponse en temps réel.",
    date: "2026-12-04",
    status: "completed",
    category: "feature",
    details: [
      "Nouveau module activable par organisme ajoutant l'onglet « Quiz » dans la phase Animer de vos sessions (compatible co-animation entre tous les formateurs de la session).",
      "Cockpit formateur temps réel à 360° : radar de présence de tous les inscrits (connecté, en réflexion, en veille ou non rejoint), histogramme en direct des choix A/B/C/D avec détail nominatif au clic, matrice Stagiaires × Questions et alertes sur les notions à reprendre.",
      "Pilotage pédagogique complet : mise en pause du chronomètre, révélation de la correction au moment choisi, passage manuel à la question suivante et Mode Projection salle plein écran anonymisé.",
      "Connexion en 1 clic depuis le portail /espace sans saisie de pseudo, reprise automatique après mise en veille mobile et consultation des corrections après la session.",
      "Traçabilité pédagogique automatique : badges de scores et de progression Avant/Après dans l'onglet Résultats, historique sur la fiche stagiaire, export CSV et nouveau document PDF dédié « Bilan pédagogique des quiz ».",
    ],
  },
  {
    id: "edition-en-ligne-creneaux-planifies",
    title: "Édition en Ligne des Créneaux Planifiés",
    description:
      "Le programme d'une session se corrige désormais directement en un clic sans avoir à supprimer puis recréer un créneau, tout en conservant les émargements existants.",
    date: "2026-12-04",
    status: "completed",
    category: "improvement",
    details: [
      "Édition directe sur chaque créneau (libellé, date, heure de début et heure de fin) via le bouton « Modifier » ou un double-clic, avec raccourcis clavier Entrée et Échap.",
      "Conservation automatique des émargements déjà enregistrés lors d'une modification, et confirmation renforcée avant toute suppression d'un créneau émargé.",
      "Regroupement chronologique par journée avec affichage de la durée de chaque créneau, du cumul par jour et du volume horaire total de la session.",
      "Contrôle en temps réel des horaires incohérents, des chevauchements sur une même journée et des dates hors période de session.",
    ],
  },
  {
    id: "controle-ratios-encadrement-pse-2024",
    title: "Contrôle des Ratios d'Encadrement PSE & PSC",
    description:
      "Les sessions de formation affichent désormais un avertissement automatique lorsque l'encadrement ou l'effectif ne respecte pas les ratios réglementaires (dont l'arrêté du 15 juin 2024 pour le PSE).",
    date: "2026-12-03",
    status: "completed",
    category: "improvement",
    details: [
      "Prise en compte des paliers PSE1 / PSE2 en formation initiale (6 à 12 apprenants : 1 responsable pédagogique + 1 formateur ; 13 à 18 : 1 RP + 2 formateurs) et en formation continue (6 à 12 : 1 RP ; 13 à 18 : 1 RP + 1 formateur).",
      "Alerte dédiée en cas d'effectif hors bornes réglementaires (< 6 ou > 18 apprenants en PSE) ou d'absence de responsable pédagogique.",
      "Bandeau d'avertissement visible dès l'en-tête de la session, dans l'onglet Groupes et en temps réel dans le formulaire de session.",
    ],
  },
  {
    id: "evaluation-mises-en-situation-psc-pse",
    title: "Tableau d'Évaluation des Mises en Situation (PSC & PSE)",
    description:
      "Les formateurs peuvent désormais créer, générer et évaluer les mises en situation directement pendant la session et remplir automatiquement les fiches PDF de chaque stagiaire.",
    date: "2026-12-03",
    status: "completed",
    category: "feature",
    details: [
      "Nouvel onglet « Mises en situation » dans la phase Animer de chaque session, filtrable par groupe et par formateur.",
      "Tableau matriciel Stagiaires × Mises en situation : ajoutez vos colonnes de scénarios et évaluez chaque passage en direct avec critères Oui/Non, sous-critères, observations par section et observation globale.",
      "Prise en charge complète du PSC (6 blocs réglementaires + suivi des ateliers) et du PSE1 / PSE2 (rôles en équipe, validation des techniques en cas concret et grille dédiée des 61/18 techniques d'apprentissage).",
      "Générateur d'idées intégré : piochez dans la bibliothèque pédagogique par thème et décor, générez des scénarios sur mesure avec l'IA (ciblant même les techniques PSE manquantes) ou saisissez votre situation en texte libre pour la structurer automatiquement.",
      "Remplissage assisté depuis un compte-rendu libre et pré-remplissage automatique des documents PDF : Fiche d'évaluation formative PSC, FISE PSC et FISE PSE1/PSE2 (croix Validé*, synthèse OUI/NON et Observations).",
    ],
  },
  {
    id: "document-builder-modeles",
    title: "Éditeur Visuel des Modèles de Documents",
    description:
      "Chaque organisme de formation peut désormais personnaliser visuellement ses modèles de documents (en-têtes, logos, pieds de page, couleurs et mise en page complète des attestations) directement depuis son espace.",
    date: "2026-12-03",
    status: "completed",
    category: "feature",
    details: [
      "Charte partagée : définissez une seule fois votre en-tête (logo organisme, logos secondaires comme Qualiopi ou fédération, coordonnées), votre pied de page, vos couleurs et votre police pour tous vos documents.",
      "Personnalisation modèle par modèle avec calque libre : visualisez le fond réglementaire verrouillé en arrière-plan et placez librement par-dessus vos cadres de signature, noms de formateurs, dates et tampons (avec ciblage de page sur les documents multi-pages comme le PV et la feuille d'émargement).",
      "Checklist de conformité par document : vérifiez en un coup d'œil les signatures et variables attendues sur chaque modèle, placez les éléments manquants en un clic et bénéficiez d'une protection automatique sur les documents signés électroniquement.",
      "Attestation de fin de formation entièrement libre : déplacez et ajustez librement tous les blocs sur la page A4 avec des variables automatiques (stagiaire, session, formateur, organisme) et la zone de signature électronique.",
      "Tous les modèles accessibles à toutes les associations : l'ensemble des 9 documents (dont le PV de formation) est désormais disponible et personnalisable quelle que soit votre fédération, avec la possibilité de nous transmettre une trame réglementaire fédérale dédiée si besoin.",
      "Aperçu PDF temps réel, guides magnétiques d'alignement, raccourcis clavier et réinitialisation par défaut en un clic.",
    ],
  },
  {
    id: "player-dark-theme",
    title: "Thème Sombre dans l'Espace Élève",
    description:
      "Un mode sombre complet, fidèle à la charte RescueLearn et pensé pour le confort visuel, est désormais disponible directement depuis le menu de l'espace élève.",
    date: "2026-12-02",
    status: "completed",
    category: "feature",
    details: [
      "Bouton icône clair/sombre accessible à tout moment dans la barre de menu de l'espace élève.",
      "Palette bleu-ardoise conçue pour préserver l'identité RescueLearn et garantir un contraste élevé (normes d'accessibilité WCAG).",
      "Prise en charge complète du tableau de bord, du parcours de progression, des sessions (quiz, micro-cours, cartes mémo, vidéos), du profil et des notifications.",
      "Préférence mémorisée automatiquement d'une visite à l'autre sans flash lumineux au chargement.",
    ],
  },
  {
    id: "reinitialisation-creneaux",
    title: "Réinitialisation des Créneaux en un Clic",
    description:
      "Le programme d'une session peut être vidé d'un coup pour recréer proprement tous ses créneaux.",
    date: "2026-11-01",
    status: "completed",
    category: "improvement",
    details: [
      "Bouton « Réinitialiser les créneaux » dans l'onglet Programme, avec confirmation.",
      "Le formulaire repart ensuite du premier jour de la session.",
      "Bloqué dès qu'un émargement est enregistré, pour ne jamais effacer une preuve de présence.",
    ],
  },
  {
    id: "tableau-de-bord-organisme-semaine",
    title: "Tableau de Bord Organisme Repensé",
    description:
      "Le tableau de bord montre d'abord la semaine à venir et ce qui attend une action, avant les statistiques.",
    date: "2026-11-01",
    status: "completed",
    category: "improvement",
    details: [
      "Agenda des 7 prochains jours, jour par jour, avec horaires, lieu et nombre d'inscrits de chaque session.",
      "Liste « À faire » : sessions terminées à clôturer et sessions proches avec moins de la moitié des places prises.",
      "Sessions à venir triées par date de début, avec accès direct à chaque session.",
      "Chiffres clés plus justes : plus de taux affiché à 0 % ou 100 % quand il n'y a pas encore de données.",
      "Code formateurs et création de session accessibles dès l'en-tête ; jours du planning cliquables.",
    ],
  },
  {
    id: "attestation-signature-formateur",
    title: "Signature des Attestations par le Formateur",
    description:
      "Le formateur de la session signe électroniquement les attestations de fin de formation au moment de les publier dans l'espace stagiaire.",
    date: "2026-10-23",
    status: "completed",
    category: "feature",
    details: [
      "Tracé de la signature au doigt, au stylet ou à la souris, réservé aux formateurs affectés à la session.",
      "Attestation figée à la signature : le stagiaire télécharge exactement le document signé, avec date, heure et référence.",
      "Empreinte numérique conservée pour chaque attestation, preuve de son intégrité.",
      "Résultats, inscrits et formateurs verrouillés tant que les attestations signées restent publiées.",
    ],
  },
  {
    id: "espace-stagiaire-documents",
    title: "Portail Stagiaire & Partage Sécurisé de Documents",
    description:
      "Déploiement d'un espace dédié aux apprenants avec accès sans mot de passe, consultation de supports et téléchargement des attestations.",
    date: "2026-10-23",
    status: "completed",
    category: "feature",
    details: [
      "Accès simplifié et sécurisé via un lien personnel unique sans création de mot de passe.",
      "Partage des supports de formation et documents pédagogiques avec visibilité programmable à la minute.",
      "Téléchargement direct des attestations de fin de formation dès leur publication par l'organisme.",
      "Émargement électronique autonome avec saisie sécurisée du code PIN et traçabilité de signature.",
    ],
  },
  {
    id: "attestation-dates-horaires-fix",
    title: "Correction des Dates et Horaires sur les Attestations",
    description:
      "Affichage précis des plages de dates multi-jours et fiabilisation des plages horaires sur les attestations de fin de formation.",
    date: "2026-10-23",
    status: "completed",
    category: "bugfix",
    details: [
      "Prise en compte des sessions multi-jours avec affichage de la plage complète ('du ... au ...').",
      "Calcul fiabilisé des créneaux horaires entre l'heure de début la plus matinale et l'heure de fin la plus tardive.",
      "Cohérence totale entre les dates, la plage horaire quotidienne et la durée totale en heures de la formation.",
    ],
  },
  {
    id: "session-phases-groupes-formateurs",
    title: "Organisation des Sessions en 3 Phases & Multi-Formateurs",
    description:
      "Restructuration de l'espace session en 3 étapes guidées (Préparer, Animer, Clôturer) avec gestion des équipes pédagogiques et groupes d'ateliers.",
    date: "2026-10-22",
    status: "completed",
    category: "feature",
    details: [
      "Déroulement clair et guidé de la session à travers 3 phases : Préparer, Animer et Clôturer.",
      "Co-animation et équipe pédagogique : assignation de plusieurs formateurs et d'un responsable pédagogique par session.",
      "Répartition des stagiaires en sous-groupes de travail avec affectation d'un formateur référent.",
      "Intégration des grilles d'évaluation officielles complètes pour le PSE1 et le PSE2 (FISE).",
    ],
  },
  {
    id: "quiz-referentiel-justifications",
    title: "Liaison aux Référentiels Officiels & Corrections Détaillées",
    description:
      "Accès direct au texte officiel justifiant chaque réponse de quiz et carte de révision.",
    date: "2026-10-13",
    status: "completed",
    category: "improvement",
    details: [
      "Ouverture automatique à la page exacte du référentiel officiel correspondant (PDF) depuis les questions et flashcards.",
      "Affichage immédiat des corrections et explications à l'issue de chaque question en partie multijoueur.",
      "Outils d'édition groupée des cartes d'apprentissage pour les formateurs.",
    ],
  },
  {
    id: "exercices-video-progression",
    title: "Exercices Vidéo & Parcours de Progression Dynamique",
    description:
      "Enrichissement des parcours d'apprentissage avec des modules vidéo interactifs et validation des paliers.",
    date: "2026-10-11",
    status: "completed",
    category: "feature",
    details: [
      "Intégration d'exercices vidéo pédagogiques avec suivi du visionnage et validation des acquis.",
      "Validation sécurisée des tentatives côté serveur pour l'ascension des niveaux de compétences.",
      "Paramétrage des modules visibles sur le tableau de bord apprenant.",
    ],
  },
  {
    id: "passkey-auth-profil",
    title: "Connexion par Passkey (Biométrie) & Sécurité du Profil",
    description:
      "Connexion moderne et rapide sans mot de passe via empreinte digitale ou reconnaissance faciale.",
    date: "2026-10-06",
    status: "completed",
    category: "feature",
    details: [
      "Support des clés d'accès Passkey (Touch ID, Face ID, Windows Hello) pour une authentification instantanée.",
      "Changement sécurisé d'adresse email avec lien de confirmation préalable.",
      "Gestion et mise à jour autonomes du mot de passe et des données de profil utilisateur.",
    ],
  },
  {
    id: "formations-externes-logo",
    title: "Gestion des Formations Externes & Refonte Visuelle",
    description:
      "Possibilité de modifier les formations externes, validation automatique et harmonisation graphique.",
    date: "2026-07-21",
    status: "completed",
    category: "feature",
    details: [
      "Ajout de la modification et de la mise à jour des formations externes existantes.",
      "Verrouillage strict des sessions clôturées (créneaux, inscriptions, émargements et résultats), tout en préservant l'édition des données personnelles des stagiaires.",
      "Validation automatique de la présence stagiaire dès validation de l'émargement.",
      "Harmonisation visuelle des espaces administration et formation avec le nouveau logo de la plateforme.",
      "Nettoyage et amélioration des formulaires de session.",
    ],
  },
  {
    id: "space-organismes-emargement",
    title: "Émargement Numérique & Feuilles de Présence",
    description:
      "Déploiement initial du module d'émargement en ligne avec validation sécurisée.",
    date: "2026-07-07",
    status: "completed",
    category: "feature",
    details: [
      "Génération automatique de codes PIN uniques à 6 chiffres par créneau (slot) de formation.",
      "Validation de la présence stagiaire via QR Code et signature sur mobile.",
      "Décryptage automatique à la volée côté base de données pour la conformité de l'émargement.",
      "Exportation au format PDF des feuilles d'émargement, attestations de fin de formation et fiches d'évaluation (FISE).",
    ],
  },
  {
    id: "progression-pse1-pse2",
    title: "Arbre de Progression PSE1 & PSE2",
    description:
      "Découpage du système d'apprentissage et de progression pour s'adapter aux deux niveaux clés du secourisme en équipe.",
    date: "2026-07-12",
    status: "completed",
    category: "feature",
    details: [
      "Séparation complète de l'arbre de progression en deux filières distinctes : PSE1 et PSE2.",
      "Génération de parcours de progression personnalisés via un créateur de nœuds d'apprentissage intelligent.",
    ],
  },
  {
    id: "quiz-multijoueur-ia",
    title: "Quiz Multijoueur & Génération IA",
    description:
      "Une toute nouvelle façon de se tester à plusieurs ou de réviser ses connaissances au quotidien.",
    date: "2026-07-10",
    status: "completed",
    category: "feature",
    details: [
      "Lobby de quiz multijoueur en temps réel avec synchronisation des participants et classement interactif.",
      "Génération automatique de quiz personnalisés par IA (Gemini API) en téléversant de simples référentiels PDF.",
      "Quiz Quotidien de révision avec calendrier de complétion et statistiques de réussite sur le tableau de bord.",
      "Paramétrage des niveaux de difficulté et distribution aléatoire (non biaisée) des questions.",
    ],
  },
  {
    id: "snv-gemini",
    title: "Scénarios de Secourisme Virtuel (SNV)",
    description:
      "Simulation interactive de cas cliniques pour s'entraîner à la prise de décision face à une victime.",
    date: "2026-07-05",
    status: "completed",
    category: "feature",
    details: [
      "Génération intelligente de cas cliniques (victimes, antécédents, bilans) via l'IA Gemini en se basant sur les recommandations officielles.",
      "Interface d'entraînement guidée pour dérouler les bilans secouristes étape par étape.",
    ],
  },
  {
    id: "glasgow-simulator",
    title: "Simulateur du Score de Glasgow",
    description:
      "Outil d'apprentissage interactif pour évaluer l'état de conscience d'une victime.",
    date: "2026-07-02",
    status: "completed",
    category: "feature",
    details: [
      "Calculateur dynamique interactif du score (Y-V-M) avec validation instantanée.",
      "Tableaux mnémotechniques et grilles de référence intégrés pour la traumatologie.",
    ],
  },
  {
    id: "security-anonymization",
    title: "Sécurité, Multi-tenant & RGPD",
    description:
      "Renforcement global de la sécurité du stockage des données et de l'isolation des organismes.",
    date: "2026-06-28",
    status: "completed",
    category: "improvement",
    details: [
      "Chiffrement de bout en bout (AES-256-GCM) des informations sensibles (signatures, émargements) directement dans la base de données.",
      "Système d'archivage légal et purge automatisée (anonymisation) des données stagiaires après la période de conservation réglementaire.",
      "Système d'invitations sécurisées par email pour les membres d'un organisme avec validation de rôle (RBAC).",
    ],
  },
  {
    id: "siret-integration",
    title: "Recherche SIRET Automatique & Qualiopi",
    description: "Simplification de l'inscription des organismes de formation.",
    date: "2026-06-15",
    status: "completed",
    category: "improvement",
    details: [
      "Remplissage automatique des formulaires grâce à l'API SIRET (Raison sociale, adresse, etc.).",
      "Ajout des champs administratifs requis pour le suivi qualité Qualiopi.",
      "Support du téléversement sécurisé de logos pour la personnalisation des documents générés.",
    ],
  },
];
