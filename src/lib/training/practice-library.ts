export type PracticeLibraryLevel = "PSC" | "PSE1" | "PSE2";

export type PracticeCategory =
  | "Hémorragie"
  | "Obstruction des VA"
  | "Malaise"
  | "Perte de connaissance"
  | "Arrêt cardiaque"
  | "Traumatisme"
  | "Plaie / Brûlure"
  | "Relevage / Brancardage";

export type PracticeEnvironment =
  | "Domicile"
  | "Voie publique"
  | "Entreprise"
  | "Sport"
  | "École"
  | "Poste de secours";

export interface PracticeLibraryIdea {
  id: string;
  levels: readonly PracticeLibraryLevel[];
  category: PracticeCategory;
  environment: PracticeEnvironment;
  /** Titre court pour la colonne du tableau */
  title: string;
  /** Libellé réglementaire imprimé dans la zone THÈME des fiches PDF */
  theme: string;
  /** Scénario détaillé : contexte, consignes victime/témoin, matériel */
  description: string;
  /** Attendus pédagogiques par section (clé = sectionId) */
  expectedCriteria: Record<string, string>;
  /** Techniques PSE1/PSE2 ciblées par ce cas concret */
  targetTechniqueIds: readonly string[];
}

export const PRACTICE_CATEGORIES: readonly PracticeCategory[] = [
  "Hémorragie",
  "Obstruction des VA",
  "Malaise",
  "Perte de connaissance",
  "Arrêt cardiaque",
  "Traumatisme",
  "Plaie / Brûlure",
  "Relevage / Brancardage",
];

export const PRACTICE_ENVIRONMENTS: readonly PracticeEnvironment[] = [
  "Domicile",
  "Voie publique",
  "Entreprise",
  "Sport",
  "École",
  "Poste de secours",
];

export const PRACTICE_SCENARIO_LIBRARY: readonly PracticeLibraryIdea[] = [
  // ── PSC ─────────────────────────────────────────────────────────────────
  {
    id: "psc-hemorragie-cuisine",
    levels: ["PSC"],
    category: "Hémorragie",
    environment: "Domicile",
    title: "Coupure couteau cuisine",
    theme: "Hémorragie externe — accident domestique",
    description:
      "En préparant le repas, la victime se coupe profondément l'avant-bras avec un couteau de cuisine resté sur le plan de travail. Le saignement est abondant et imbibe rapidement un torchon. Un proche est présent dans la pièce.",
    expectedCriteria: {
      protection: "Écarter le couteau, se protéger la main (gants ou sac).",
      secourir:
        "Allonger la victime, compression manuelle directe immédiate puis relais par pansement compressif si besoin.",
      alerter: "Faire alerter le 15 / 112 par le témoin avec bilan précis.",
      surveillance: "Surveiller conscience/pâleur, couvrir et rassurer.",
      prevention: "Ranger les objets tranchants, utiliser une planche stable.",
    },
    targetTechniqueIds: [],
  },
  {
    id: "psc-ova-restaurant",
    levels: ["PSC"],
    category: "Obstruction des VA",
    environment: "Entreprise",
    title: "Étouffement cantine",
    theme: "Obstruction aiguë des voies aériennes — adulte",
    description:
      "Lors du déjeuner en salle de pause, un collègue porte brusquement les mains à la gorge, ne peut plus parler, ne tousse plus et garde la bouche ouverte. Des chaises encombrent l'allée.",
    expectedCriteria: {
      protection: "Dégager brièvement l'espace autour de la victime.",
      secourir:
        "Identifier l'obstruction totale, 1 à 5 claques dans le dos puis 1 à 5 compressions abdominales jusqu'à désobstruction.",
      alerter:
        "Demander un avis médical après désobstruction (ou 15 si aggravation).",
      surveillance: "Installer au calme, parler et surveiller la respiration.",
      prevention:
        "Couper les aliments en petits morceaux, manger assis calmement.",
    },
    targetTechniqueIds: [],
  },
  {
    id: "psc-malaise-bureau",
    levels: ["PSC"],
    category: "Malaise",
    environment: "Entreprise",
    title: "Douleur thoracique bureau",
    theme: "Malaise — douleur thoracique",
    description:
      "Un collègue de 55 ans se sent mal devant son ordinateur : sensation d'oppression dans la poitrine irradiant dans le bras gauche, sueurs et essoufflement. Il a un traitement prescrit dans sa sacoche.",
    expectedCriteria: {
      protection: "Assurer un environnement calme et dégagé.",
      secourir:
        "Mettre au repos (position assise ou allongée), questionner (plaintes, durée, antécédents, traitement), aider à la prise du traitement si demandé.",
      alerter: "Appeler immédiatement le 15 et passer la victime si demandé.",
      surveillance: "Surveiller conscience/respiration, rassurer, couvrir.",
      prevention:
        "Suivi médical régulier et reconnaissance précoce des signes.",
    },
    targetTechniqueIds: [],
  },
  {
    id: "psc-pls-couloir",
    levels: ["PSC"],
    category: "Perte de connaissance",
    environment: "École",
    title: "Perte de connaissance",
    theme: "Perte de connaissance — victime qui respire",
    description:
      "Un étudiant est retrouvé allongé sur le dos dans un couloir calme après un malaise. Il ne répond pas aux questions ni aux ordres simples, mais sa poitrine se soulève régulièrement.",
    expectedCriteria: {
      protection:
        "Vérifier l'absence de danger électrique ou de chute d'objet.",
      secourir:
        "Apprécier conscience, libérer les voies aériennes, vérifier la respiration sur 10 s, mettre en PLS.",
      alerter: "Alerter ou faire alerter les secours (15 / 112).",
      surveillance: "Contrôler la respiration en continu, couvrir la victime.",
      prevention: "S'hydrater, s'asseoir dès les premiers signes de malaise.",
    },
    targetTechniqueIds: [],
  },
  {
    id: "psc-acr-gymnase",
    levels: ["PSC"],
    category: "Arrêt cardiaque",
    environment: "Sport",
    title: "Arrêt cardiaque gymnase",
    theme: "Arrêt cardiaque adulte avec DAE",
    description:
      "En fin de match de badminton, un joueur s'effondre brutalement sur le terrain. Il est inconscient et ne respire pas (ou gasps). Un DAE est disponible à l'entrée du gymnase avec un témoin.",
    expectedCriteria: {
      protection: "Arrêter le jeu sur les terrains voisins.",
      secourir:
        "Identifier absence de conscience + respiration, débuter RCP 30:2 immédiatement, poser et suivre les consignes du DAE.",
      alerter: "Faire alerter le 15 et réclamer le DAE immédiatement.",
      surveillance:
        "Poursuivre RCP sans interruption jusqu'au relais des secours.",
      prevention:
        "Connaître l'emplacement des DAE et consulter avant reprise sportive.",
    },
    targetTechniqueIds: [],
  },
  {
    id: "psc-brulure-domicile",
    levels: ["PSC"],
    category: "Plaie / Brûlure",
    environment: "Domicile",
    title: "Brûlure eau bouillante",
    theme: "Brûlure thermique — arrosage eau tempérée",
    description:
      "En renversant une casserole d'eau bouillante, la victime se brûle l'avant-bras et le dos de la main. La peau est rouge et douloureuse avec une cloque naissante. La plaque de cuisson est encore allumée.",
    expectedCriteria: {
      protection: "Éteindre la plaque et éloigner la casserole chaude.",
      secourir:
        "Refroidir immédiatement à l'eau tempérée à faible pression (10 à 20 min), retirer bagues/montre si non collées, ne pas percer la cloque.",
      alerter:
        "Prendre avis médical (15) si brûlure étendue ou localisation à risque.",
      surveillance: "Protéger la zone, éviter l'hypothermie et rassurer.",
      prevention: "Tourner les queues de casseroles vers l'intérieur.",
    },
    targetTechniqueIds: [],
  },
  {
    id: "psc-traumatisme-escalier",
    levels: ["PSC"],
    category: "Traumatisme",
    environment: "Domicile",
    title: "Chute dans l'escalier",
    theme: "Traumatisme du dos / membre suite à chute",
    description:
      "La victime a glissé sur les dernières marches de l'escalier. Elle est consciente, allongée au sol et se plaint d'une vive douleur dans le bas du dos et au poignet droit.",
    expectedCriteria: {
      protection:
        "Signaler l'obstacle dans l'escalier et sécuriser le passage.",
      secourir:
        "Conseiller de ne pas bouger, stabiliser la tête si douleur cervicale, ne pas mobiliser le membre douloureux.",
      alerter: "Alerter le 15 / 18 en précisant le mécanisme de chute.",
      surveillance: "Couvrir la victime, surveiller douleur et conscience.",
      prevention:
        "Éclairer l'escalier, utiliser la rampe, dégager les marches.",
    },
    targetTechniqueIds: [],
  },
  {
    id: "psc-plaie-grave-jardin",
    levels: ["PSC"],
    category: "Plaie / Brûlure",
    environment: "Domicile",
    title: "Plaie grave avec corps étranger",
    theme: "Plaie grave — corps étranger non retiré",
    description:
      "En taillant une haie, la victime chute sur un tuteur métallique qui reste planté dans la cuisse. Elle est consciente, très anxieuse et saigne modérément autour de l'objet.",
    expectedCriteria: {
      protection: "Éloigner le taille-haie et couper l'alimentation.",
      secourir:
        "Identifier la plaie grave, ne jamais retirer le corps étranger, installer en position allongée d'attente.",
      alerter: "Appeler le 15 et suivre les consignes.",
      surveillance: "Surveiller saignement/pâleur, couvrir et rassurer.",
      prevention:
        "Protéger les tuteurs avec des embouts visibles, porter des EPI.",
    },
    targetTechniqueIds: [],
  },

  // ── PSE1 ────────────────────────────────────────────────────────────────
  {
    id: "pse1-hemorragie-atelier",
    levels: ["PSE1"],
    category: "Hémorragie",
    environment: "Entreprise",
    title: "Hémorragie grave atelier",
    theme: "Hémorragie externe avec pose de garrot / pansement compressif",
    description:
      "Dans un atelier mécanique, un ouvrier s'est sectionné l'artère radiale sur une tôle coupante. La compression manuelle initiale est insuffisante ou le secouriste doit se libérer. Un collègue est sous le choc.",
    expectedCriteria: {
      protection_securite:
        "Port de gants, sécurisation de la tôle, gestion du témoin.",
      bilan_vital: "Identification immédiate de l'hémorragie artérielle.",
      gestes_secours:
        "Compression manuelle, pansement compressif ou garrot avec heure notée, O2 par inhalation si détresse.",
      bilan_complementaire: "Constantes (SpO2, FC, PA), interrogatoire.",
      alerte_transmission:
        "Transmission bilan structuré + heure de pose du garrot.",
      surveillance_attitude:
        "Surveillance choc hémorragique, couverture, écoute active.",
    },
    targetTechniqueIds: [
      "pse1.hygiene.epi_infectieux",
      "pse1.bilans.recherche_detresse",
      "pse1.urgences.compression_manuelle",
      "pse1.urgences.pansement_compressif",
      "pse1.urgences.garrot",
      "pse1.urgences.o2_inhalation",
      "pse1.urgences.bouteille_o2",
      "pse1.bilans.saturation_oxygene",
      "pse1.bilans.pression_arterielle",
      "pse1.attitude.ecoute_active",
    ],
  },
  {
    id: "pse1-acr-poste",
    levels: ["PSE1"],
    category: "Arrêt cardiaque",
    environment: "Poste de secours",
    title: "ACR en équipe avec BAVU & DAE",
    theme: "Arrêt cardiaque en équipe — RCP, BAVU, O2 et DAE",
    description:
      "Lors d'une manifestation sportive, un spectateur de 62 ans s'effondre devant le poste de secours. Inconscient, ne respire pas. Équipe PSE1 complète avec sac d'intervention, DAE, BAVU, O2 et aspirateur.",
    expectedCriteria: {
      protection_securite:
        "Gants, périmètre de sécurité et gestion de la foule.",
      bilan_vital:
        "LVA non traumatisée, contrôle respiration 10 s, diagnostic ACR.",
      gestes_secours:
        "Compressions thoraciques, ventilation BAVU + O2 par insufflation, canule oropharyngée si besoin, pose DAE.",
      bilan_complementaire: "Recueil d'informations auprès de l'entourage.",
      alerte_transmission: "Demande immédiate de renfort médicalisé (SMUR).",
      surveillance_attitude:
        "Relais toutes les 2 minutes, coordination efficace.",
    },
    targetTechniqueIds: [
      "pse1.hygiene.epi_infectieux",
      "pse1.bilans.recherche_detresse",
      "pse1.urgences.lva_non_trauma",
      "pse1.urgences.compressions_thoraciques",
      "pse1.urgences.ventilation_bavu",
      "pse1.urgences.o2_insufflation",
      "pse1.urgences.bouteille_o2",
      "pse1.urgences.dae",
      "pse1.urgences.canule_oropharyngee",
      "pse1.urgences.aspiration_mucosites",
    ],
  },
  {
    id: "pse1-trauma-scooter",
    levels: ["PSE1"],
    category: "Traumatisme",
    environment: "Voie publique",
    title: "Chute scooter avec casque",
    theme: "Traumatisme rachis et membre — retrait de casque et attelle",
    description:
      "Un conducteur de scooter a glissé sur la chaussée humide. Il est allongé sur le ventre ou le côté, conscient, porte un casque intégral et se plaint de douleurs cervicales et à la jambe droite.",
    expectedCriteria: {
      protection_securite:
        "Balisage de la voie publique, coupure contact scooter, EPI.",
      bilan_vital:
        "Maintien tête immédiat, retournement si besoin, bilan vital.",
      gestes_secours:
        "Retrait de casque à 2 secouristes, maintien tête en position neutre, collier cervical, immobilisation membre par attelle à dépression.",
      bilan_complementaire:
        "Examen tête-pieds, constantes, sensibilité/motricité.",
      alerte_transmission: "Bilan complet à la régulation médicale.",
      surveillance_attitude:
        "Surveillance neurologique, protection thermique, réassurance.",
    },
    targetTechniqueIds: [
      "pse1.bilans.recherche_detresse",
      "pse1.bilans.retournement_deux",
      "pse1.bilans.interrogatoire",
      "pse1.bilans.gestes_complementaires",
      "pse1.traumatismes.maintien_tete",
      "pse1.traumatismes.retrait_casque",
      "pse1.traumatismes.collier_cervical",
      "pse1.traumatismes.attelle_depression",
    ],
  },
  {
    id: "pse1-malaise-diabete",
    levels: ["PSE1"],
    category: "Malaise",
    environment: "Poste de secours",
    title: "Malaise hypoglycémique",
    theme: "Malaise avec bilan complet et glycémie capillaire",
    description:
      "Un coureur franchit la ligne d'arrivée en titubant, couvert de sueurs froides, confus et tremblant. Il déclare être diabétique et avoir sauté son repas de midi.",
    expectedCriteria: {
      protection_securite:
        "Installation à l'abri, gants, gestion DASRI pour la lancette.",
      bilan_vital: "Évaluation conscience/respiration/circulation.",
      gestes_secours:
        "Position d'attente adaptée, mesure glycémie capillaire, resucrage / aide à la prise si conscient et capable d'avaler.",
      bilan_complementaire: "Interrogatoire complet, PA, SpO2, température.",
      alerte_transmission: "Avis médical systématique avec valeur de glycémie.",
      surveillance_attitude:
        "Réévaluation de la conscience et nouvelle glycémie.",
    },
    targetTechniqueIds: [
      "pse1.hygiene.epi_infectieux",
      "pse1.hygiene.dasri",
      "pse1.bilans.interrogatoire",
      "pse1.bilans.glycemie",
      "pse1.bilans.pression_arterielle",
      "pse1.bilans.saturation_oxygene",
      "pse1.bilans.temperature",
      "pse1.malaises.positions_attente",
      "pse1.malaises.aide_medicaments",
    ],
  },
  {
    id: "pse1-pls-trauma-epaule",
    levels: ["PSE1"],
    category: "Perte de connaissance",
    environment: "Sport",
    title: "Perte de connaissance à 2",
    theme: "Perte de connaissance — PLS à 2 secouristes et aspiration",
    description:
      "Au bord d'un terrain, un jeune adulte est retrouvé inconscient sur le dos après un malaise vagal prolongé. Il respire bruyamment avec des sécrétions buccales.",
    expectedCriteria: {
      protection_securite: "EPI, dégagement de la zone.",
      bilan_vital: "LVA, vérification ventilation, aspiration des mucosités.",
      gestes_secours: "Aspiration, PLS à deux secouristes, O2 si SpO2 basse.",
      bilan_complementaire: "Mesure SpO2, PA, glycémie si indiqué.",
      alerte_transmission: "Transmission précise au médecin régulateur.",
      surveillance_attitude:
        "Surveillance continue de la ventilation, protection thermique.",
    },
    targetTechniqueIds: [
      "pse1.bilans.recherche_detresse",
      "pse1.urgences.lva_non_trauma",
      "pse1.urgences.aspiration_mucosites",
      "pse1.urgences.pls_deux",
      "pse1.bilans.saturation_oxygene",
      "pse1.bilans.pression_arterielle",
    ],
  },
  {
    id: "pse1-trauma-epaule-froid",
    levels: ["PSE1"],
    category: "Traumatisme",
    environment: "Sport",
    title: "Chute vélo — membre supérieur",
    theme: "Traumatisme membre supérieur et plaie — écharpes, froid, pansement",
    description:
      "Un cycliste chute à faible allure : douleur vive à l'épaule gauche (attitude du traumatisé du membre supérieur) et écorchure souillée au genou.",
    expectedCriteria: {
      protection_securite:
        "Mettre la victime en sécurité hors piste, lavage/gants.",
      bilan_vital: "Écarter toute détresse vitale ou atteinte rachidienne.",
      gestes_secours:
        "Immobilisation par écharpe simple + contre-écharpe, application de froid protégé, emballage/pansement stérile sur la plaie.",
      bilan_complementaire: "Interrogatoire, examen membre, pouls distal.",
      alerte_transmission: "Bilan au médecin régulateur pour orientation.",
      surveillance_attitude:
        "Écoute, stabilisation psycho-physiologique, surveillance.",
    },
    targetTechniqueIds: [
      "pse1.hygiene.friction_mains",
      "pse1.traumatismes.echarpes",
      "pse1.traumatismes.application_froid",
      "pse1.traumatismes.emballage_sterile",
      "pse1.traumatismes.pansement",
      "pse1.traumatismes.maintien_pansement",
      "pse1.attitude.stabiliser_etat",
    ],
  },

  // ── PSE2 ────────────────────────────────────────────────────────────────
  {
    id: "pse2-chute-hauteur-mid",
    levels: ["PSE2"],
    category: "Traumatisme",
    environment: "Entreprise",
    title: "Chute d'échafaudage — MID",
    theme: "Traumatisme du rachis et bassin — contention pelvienne et MID",
    description:
      "Un artisan chute d'un échafaudage de 3 mètres sur un chantier. Conscient, se plaint de violentes douleurs lombaires et au bassin. Équipe de 4 équipiers secouristes avec brancard cuillère, MID et ceinture pelvienne.",
    expectedCriteria: {
      protection_securite: "Sécurisation chantier, maintien tête, EPI.",
      bilan_vital: "Bilan vital complet + suspicion lésion rachis/bassin.",
      gestes_secours:
        "Pose de contention pelvienne, relevage au brancard cuillère, immobilisation générale sur matelas à dépression, arrimage.",
      bilan_complementaire: "Examen neurologique périphérique et constantes.",
      alerte_transmission: "Bilan traumatologique complet + demande SMUR.",
      surveillance_attitude:
        "Coordination à 4 secouristes sous ordres du chef d'équipe.",
    },
    targetTechniqueIds: [
      "pse2.traumatismes.contention_pelvienne",
      "pse2.relevage.brancard_cuillere",
      "pse2.traumatismes.matelas_depression",
      "pse2.relevage.arrimage",
      "pse2.relevage.brancardage_quatre",
    ],
  },
  {
    id: "pse2-avp-act-extraction",
    levels: ["PSE2"],
    category: "Traumatisme",
    environment: "Voie publique",
    title: "AVP — ACT et plan dur",
    theme:
      "Extraction traumatisé assis — attelle cervico-thoracique et plan dur",
    description:
      "Suite à une collision à vitesse modérée, le conducteur est conscient, assis dans son véhicule, se plaint de cervicalgies. Le véhicule est sécurisé et accessible par les deux portières.",
    expectedCriteria: {
      protection_securite: "Calage véhicule, coupure contact, maintien tête.",
      bilan_vital: "Contrôle des fonctions vitales avant toute mobilisation.",
      gestes_secours:
        "Pose de l'attelle cervico-thoracique (ACT), sortie sur plan dur, arrimage et installation dans le vecteur.",
      bilan_complementaire:
        "Réévaluation des constantes et douleurs après extraction.",
      alerte_transmission: "Transmission bilan cinétique et état clinique.",
      surveillance_attitude:
        "Mouvements synchronisés, communication calme avec la victime.",
    },
    targetTechniqueIds: [
      "pse2.traumatismes.act",
      "pse2.traumatismes.plan_dur",
      "pse2.relevage.arrimage",
      "pse2.relevage.installation_vecteur",
    ],
  },
  {
    id: "pse2-fracture-femur-traction",
    levels: ["PSE2"],
    category: "Traumatisme",
    environment: "Sport",
    title: "Fracture fémur — attelle à traction",
    theme: "Traumatisme membre inférieur — réalignement et attelle à traction",
    description:
      "Un skieur / joueur de rugby chute lourdement et présente une déformation angulaire de la cuisse droite avec douleur intense, sans plaie ouverte. Pas d'atteinte rachidienne.",
    expectedCriteria: {
      protection_securite: "Balisage de la zone, EPI, protection thermique.",
      bilan_vital: "Bilan vital et recherche de signes de choc.",
      gestes_secours:
        "Réalignement doux du membre (sur avis/protocole), pose d'attelle à traction, relevage à 4 et brancardage.",
      bilan_complementaire:
        "Pouls pédieux, sensibilité, coloration avant et après pose.",
      alerte_transmission: "Bilan régulation avec suspicion fracture fémur.",
      surveillance_attitude: "Surveillance douleur/constantes, réassurance.",
    },
    targetTechniqueIds: [
      "pse2.traumatismes.realignement_membre",
      "pse2.traumatismes.attelle_traction",
      "pse2.relevage.relevage_quatre",
      "pse2.relevage.brancardage_quatre",
    ],
  },
  {
    id: "pse2-relevage-etage-chaise",
    levels: ["PSE2"],
    category: "Relevage / Brancardage",
    environment: "Domicile",
    title: "Évacuation escalier étroit",
    theme: "Relevage et brancardage — chaise de transport et alèse portoir",
    description:
      "Une personne âgée ayant fait un malaise sans traumatisme doit être descendue du 2e étage sans ascenseur par un escalier étroit, puis transférée sur le brancard principal.",
    expectedCriteria: {
      protection_securite:
        "Reconnaissance de l'itinéraire, postures ergonomiques.",
      bilan_vital: "Vérifier que l'état autorise la position assise.",
      gestes_secours:
        "Déplacement à la chaise de transport sécurisée, transfert à l'aide d'une alèse portoir, installation dans le vecteur.",
      bilan_complementaire:
        "Contrôle des constantes avant et après déplacement.",
      alerte_transmission: "Information régulation / accueil hospitalier.",
      surveillance_attitude:
        "Communication rassurante et ordres clairs dans les escaliers.",
    },
    targetTechniqueIds: [
      "pse2.relevage.chaise_transport",
      "pse2.relevage.alese_portoir",
      "pse2.relevage.arrimage",
      "pse2.relevage.installation_vecteur",
    ],
  },
  {
    id: "pse2-relevage-position-particuliere",
    levels: ["PSE2"],
    category: "Relevage / Brancardage",
    environment: "Poste de secours",
    title: "Relevage à 3 en zone confinée",
    theme: "Relevage en position particulière et brancardage à 3",
    description:
      "Une victime non traumatisée est retrouvée en position demi-assise dans un espace exigu (sanitaires d'un stade). L'équipe de 3 secouristes doit l'extraire en sécurité et la brancarder vers le poste.",
    expectedCriteria: {
      protection_securite:
        "Évaluation de l'accès et gestes de manutention adaptés.",
      bilan_vital: "Vérification des détresses vitales avant mobilisation.",
      gestes_secours:
        "Relevage en position particulière / à 3 secouristes, arrimage et brancardage à 3.",
      bilan_complementaire: "Constantes et confort de la victime.",
      alerte_transmission: "Compte-rendu au chef de poste.",
      surveillance_attitude:
        "Respect de l'intimité, synchronisation de l'équipe.",
    },
    targetTechniqueIds: [
      "pse2.relevage.relevage_position_particuliere",
      "pse2.relevage.relevage_trois",
      "pse2.relevage.brancardage_trois",
      "pse2.relevage.arrimage",
    ],
  },
] as const;

export function filterPracticeLibrary({
  sessionType,
  category,
  environment,
  excludeThemes = [],
  missingTechniqueIds = [],
}: {
  sessionType: string;
  category?: PracticeCategory | "ALL";
  environment?: PracticeEnvironment | "ALL";
  excludeThemes?: string[];
  missingTechniqueIds?: string[];
}): PracticeLibraryIdea[] {
  const level: PracticeLibraryLevel =
    sessionType === "PSE1" || sessionType === "PSE2" ? sessionType : "PSC";
  const excluded = new Set(
    excludeThemes.map((t) => t.trim().toLowerCase()).filter(Boolean)
  );
  const missingSet = new Set(missingTechniqueIds);

  const filtered = PRACTICE_SCENARIO_LIBRARY.filter((idea) => {
    if (!idea.levels.includes(level)) return false;
    if (category && category !== "ALL" && idea.category !== category) {
      return false;
    }
    if (
      environment &&
      environment !== "ALL" &&
      idea.environment !== environment
    ) {
      return false;
    }
    if (excluded.has(idea.theme.trim().toLowerCase())) return false;
    return true;
  });

  if (missingSet.size === 0) return filtered;

  // Trie d'abord par nombre de techniques manquantes couvertes
  return [...filtered].sort((a, b) => {
    const scoreA = a.targetTechniqueIds.filter((id) =>
      missingSet.has(id)
    ).length;
    const scoreB = b.targetTechniqueIds.filter((id) =>
      missingSet.has(id)
    ).length;
    return scoreB - scoreA;
  });
}
