export type PseLevel = "PSE1" | "PSE2";

export interface PracticeSubItem {
  id: string;
  label: string;
}

export interface PracticeSectionDefinition {
  id: string;
  title: string;
  shortTitle: string;
  items: readonly PracticeSubItem[];
  /** Indique un critère pré-rempli automatiquement depuis l'émargement. */
  autoFromEmargement?: boolean;
}

export interface PseTechniqueItem {
  id: string;
  label: string;
  category: string;
}

export interface PseTechniqueSection {
  id: string;
  title: string;
  techniques: readonly PseTechniqueItem[];
}

export const PRACTICE_EVALUATION_STATUS = {
  BROUILLON: "brouillon",
  VALIDE: "valide",
  A_REVOIR: "a_revoir",
} as const;

export type PracticeEvaluationStatus =
  (typeof PRACTICE_EVALUATION_STATUS)[keyof typeof PRACTICE_EVALUATION_STATUS];

export const PRACTICE_EVALUATION_STATUS_LABELS: Record<
  PracticeEvaluationStatus,
  string
> = {
  brouillon: "Brouillon",
  valide: "Validée",
  a_revoir: "À revoir",
};

export const PRACTICE_ROLE = {
  SAUVETEUR: "sauveteur",
  CHEF_EQUIPE: "chef_equipe",
  EQUIPIER: "equipier",
  VICTIME: "victime",
} as const;

export type PracticeRole = (typeof PRACTICE_ROLE)[keyof typeof PRACTICE_ROLE];

export const PRACTICE_ROLE_LABELS: Record<PracticeRole, string> = {
  sauveteur: "Sauveteur",
  chef_equipe: "Chef d'équipe",
  equipier: "Équipier",
  victime: "Victime",
};

export const PRACTICE_SOURCE = {
  MANUAL: "manual",
  LIBRARY: "library",
  AI: "ai",
} as const;

export type PracticeSource =
  (typeof PRACTICE_SOURCE)[keyof typeof PRACTICE_SOURCE];

/**
 * 6 blocs réglementaires de la Fiche d'évaluation formative PSC.
 * Source unique partagée entre l'interface formateur, Zod et le générateur PDF.
 */
export const PSC_EVALUATION_SECTIONS: readonly PracticeSectionDefinition[] = [
  {
    id: "presence",
    title: "Le candidat est présent tout au long de la formation",
    shortTitle: "Présence",
    items: [],
    autoFromEmargement: true,
  },
  {
    id: "protection",
    title: "Protection adaptée",
    shortTitle: "Protection",
    items: [
      { id: "identifie_danger", label: "- Identifie le danger" },
      { id: "action_efficace", label: "- Action de protection efficace" },
    ],
  },
  {
    id: "secourir",
    title: "Secourir",
    shortTitle: "Secourir",
    items: [
      { id: "identifie_signes", label: "- Identifie les signes" },
      {
        id: "gestes_conformes",
        label: "- Gestes conformes aux recommandations PSC 1",
      },
      {
        id: "cat_conforme",
        label: "- CAT conforme aux recommandations PSC 1",
      },
    ],
  },
  {
    id: "alerter",
    title: "Alerter ou faire Alerter",
    shortTitle: "Alerter",
    items: [
      { id: "transmet_infos", label: "- Transmet les informations" },
      {
        id: "repond_questions",
        label: "- Répond aux questions posées par les services de secours",
      },
      { id: "applique_consignes", label: "- Applique les consignes données" },
    ],
  },
  {
    id: "surveillance",
    title: "Surveillance",
    shortTitle: "Surveillance",
    items: [
      {
        id: "adaptee_etat",
        label:
          "- Adaptée à l'état de la victime et jusqu'à l'arrivée des secours",
      },
      {
        id: "proteger_meteo",
        label: "- Protéger de la chaleur, du froid ou des intempéries",
      },
    ],
  },
  {
    id: "prevention",
    title: "Prévention",
    shortTitle: "Prévention",
    items: [
      { id: "identifie_danger_prev", label: "- Identifie le danger" },
      {
        id: "propose_action",
        label: "- Propose une action de prévention adaptée",
      },
    ],
  },
] as const;

/**
 * Étapes d'évaluation d'un cas concret en équipe (PSE1 / PSE2).
 */
export const PSE_EVALUATION_SECTIONS: readonly PracticeSectionDefinition[] = [
  {
    id: "protection_securite",
    title: "Protection et sécurité",
    shortTitle: "Protection",
    items: [
      {
        id: "securisation_zone",
        label: "- Sécurise la zone et identifie les dangers persistants",
      },
      {
        id: "epi_hygiene",
        label: "- Met en œuvre les EPI et règles d'hygiène / asepsie",
      },
    ],
  },
  {
    id: "bilan_vital",
    title: "Bilan circonstanciel et d'urgence vitale",
    shortTitle: "Bilan vital",
    items: [
      {
        id: "bilan_circonstanciel",
        label: "- Évalue les circonstances et le nombre de victimes",
      },
      {
        id: "recherche_detresse",
        label: "- Recherche immédiatement une détresse vitale",
      },
    ],
  },
  {
    id: "gestes_secours",
    title: "Gestes d'urgence et mise en œuvre des techniques",
    shortTitle: "Gestes & techniques",
    items: [
      {
        id: "gestes_adaptes",
        label: "- Réalise les gestes d'urgence adaptés et prioritaires",
      },
      {
        id: "materiel_conforme",
        label: "- Utilise le matériel conformément aux recommandations PSE",
      },
    ],
  },
  {
    id: "bilan_complementaire",
    title: "Bilan complémentaire",
    shortTitle: "Bilan compl.",
    items: [
      {
        id: "interrogatoire",
        label: "- Conduit l'interrogatoire et la recherche d'antécédents",
      },
      {
        id: "examen_constantes",
        label: "- Réalise l'examen et la mesure des constantes utiles",
      },
    ],
  },
  {
    id: "alerte_transmission",
    title: "Alerte et transmission du bilan",
    shortTitle: "Transmission",
    items: [
      {
        id: "bilan_structure",
        label: "- Transmet un bilan structuré, clair et complet",
      },
      {
        id: "consignes_medicales",
        label: "- Applique les consignes de la régulation médicale",
      },
    ],
  },
  {
    id: "surveillance_attitude",
    title: "Surveillance, attitude et travail en équipe",
    shortTitle: "Surveillance & équipe",
    items: [
      {
        id: "surveillance_continue",
        label: "- Assure une surveillance continue et réévalue la victime",
      },
      {
        id: "communication_equipe",
        label: "- Adopte une attitude rassurante et coordonne l'équipe",
      },
    ],
  },
] as const;

function makeTechniques(
  prefix: string,
  category: string,
  entries: readonly [string, string][]
): PseTechniqueItem[] {
  return entries.map(([slug, label]) => ({
    id: `${prefix}.${slug}`,
    label,
    category,
  }));
}

/**
 * Techniques PSE1 — colonne gauche (groupes de tableaux conformes au référentiel FISE PSE1).
 */
export const PSE1_LEFT_GROUPS: readonly (readonly PseTechniqueSection[])[] = [
  [
    {
      id: "pse1_attitude",
      title: "Attitude et comportement :",
      techniques: makeTechniques("pse1.attitude", "Attitude et comportement", [
        ["impact_psychologique", "Évaluation de l'impact psychologique"],
        [
          "stabiliser_etat",
          "Stabiliser l'état psycho-physiologique d'une victime",
        ],
        ["ecoute_active", "L'écoute active"],
        ["respiration_controlee", "La respiration contrôlée"],
        [
          "focalisation_defocalisation",
          "La focalisation / défocalisation attentionnelle",
        ],
      ]),
    },
    {
      id: "pse1_bilans",
      title: "Bilans :",
      techniques: makeTechniques("pse1.bilans", "Bilans", [
        ["retournement_deux", "Retournement à deux secouristes"],
        ["retournement_urgence_un", "Retournement d'urgence à un secouriste"],
        ["gestes_complementaires", "Gestes complémentaires d'examen"],
        ["interrogatoire", "Interrogatoire de la victime"],
        ["glycemie", "Mesure de la glycémie capillaire"],
        ["pression_arterielle", "Mesure de la pression artérielle"],
        ["saturation_oxygene", "Mesure de la saturation pulsée en oxygène"],
        ["temperature", "Mesure de la température"],
        ["recherche_detresse", "Recherche d'une détresse vitale"],
        ["reperage_snv", "Repérage en cas de nombreuses victimes"],
      ]),
    },
  ],
  [
    {
      id: "pse1_protection",
      title: "Protection et sécurité :",
      techniques: makeTechniques("pse1.protection", "Protection et sécurité", [
        ["degagement_urgence", "Dégagement d'urgence"],
      ]),
    },
  ],
  [
    {
      id: "pse1_hygiene",
      title: "Hygiène et asepsie :",
      techniques: makeTechniques("pse1.hygiene", "Hygiène et asepsie", [
        [
          "epi_infectieux",
          "Équipement en moyens de protection contre les agents infectieux",
        ],
        ["friction_mains", "Friction des mains"],
        ["lavage_mains", "Lavage des mains"],
        ["gants_steriles", "Mise en place de gants stériles"],
        [
          "desinfection_vehicule",
          "Nettoyage et désinfection d'un véhicule ou d'un local",
        ],
        ["desinfection_materiel", "Nettoyage et désinfection du matériel"],
        ["retrait_gants", "Retrait de gants à usage unique"],
        [
          "detergents_desinfectants",
          "Utilisation des détergents et désinfectants",
        ],
        ["dasri", "Utilisation des emballages à élimination de déchets"],
      ]),
    },
  ],
  [
    {
      id: "pse1_malaises",
      title: "Malaises et affection spécifiques :",
      techniques: makeTechniques(
        "pse1.malaises",
        "Malaises et affections spécifiques",
        [
          ["positions_attente", "Positions d'attente et de transport"],
          ["aide_medicaments", "Aide à la prise de médicaments"],
          ["manoeuvres_physiques", "Manœuvres physiques"],
        ]
      ),
    },
  ],
] as const;

/**
 * Techniques PSE1 — colonne droite (conforme au référentiel FISE PSE1).
 */
export const PSE1_RIGHT_SECTIONS: readonly PseTechniqueSection[] = [
  {
    id: "pse1_urgences_vitales",
    title: "Urgences vitales :",
    techniques: makeTechniques("pse1.urgences", "Urgences vitales", [
      ["o2_insufflation", "Administration d'oxygène par insufflation"],
      ["aspiration_mucosites", "Aspiration de mucosités"],
      ["compression_manuelle", "Compression manuelle"],
      ["compressions_thoraciques", "Compressions thoraciques"],
      ["claques_dos", "Désobstruction par la méthode des claques dans le dos"],
      [
        "compressions_abdominales",
        "Désobstruction par la méthode des compressions abdominales",
      ],
      [
        "compressions_thoraciques_desob",
        "Désobstruction par la méthode des compressions thoraciques",
      ],
      ["garrot", "Garrot"],
      ["lva_assise", "Libération des voies aériennes chez une victime assise"],
      [
        "lva_non_trauma",
        "Libération des voies aériennes chez une victime non traumatisée",
      ],
      [
        "lva_trauma",
        "Libération des voies aériennes chez une victime traumatisée",
      ],
      ["canule_oropharyngee", "Mise en place d'une canule oropharyngée"],
      ["pansement_compressif", "Pansement compressif"],
      ["pansement_hemostatique", "Pansement imbibé de substance hémostatique"],
      ["dae", "Utilisation d'un défibrillateur automatisé externe"],
      ["ventilation_orale", "Ventilation artificielle par une méthode orale"],
      [
        "ventilation_bavu",
        "Ventilation artificielle par un insufflateur manuel",
      ],
      ["pls_deux", "Position latérale de sécurité à deux secouristes"],
      ["pls_un", "Position latérale de sécurité à un secouriste"],
      ["o2_inhalation", "Administration d'oxygène par inhalation"],
      ["bouteille_o2", "Utilisation d'une bouteille d'oxygène"],
    ]),
  },
  {
    id: "pse1_traumatismes",
    title: "Traumatismes :",
    techniques: makeTechniques("pse1.traumatismes", "Traumatismes", [
      [
        "attelle_depression",
        "Immobilisation d'un membre au moyen d'une attelle à dépression",
      ],
      [
        "attelle_modulable",
        "Immobilisation d'un membre au moyen d'une attelle modulable",
      ],
      ["echarpes", "Immobilisation d'un membre supérieur au moyen d'écharpes"],
      ["maintien_tete", "Maintien de la tête en position neutre"],
      ["collier_cervical", "Pose d'un collier cervical (allongé et assis)"],
      ["retrait_casque", "Retrait d'un casque de protection"],
      ["application_froid", "Application de froid"],
      ["emballage_sterile", "Emballage au moyen d'un pansement stérile"],
      ["maintien_pansement", "Maintien d'un pansement"],
      ["pansement", "Pansement"],
      [
        "lot_membre_sectionne",
        "Utilisation d'un lot membre arraché ou sectionné",
      ],
    ]),
  },
  {
    id: "pse1_relevage",
    title: "Relevage et brancardage :",
    techniques: makeTechniques("pse1.relevage", "Relevage et brancardage", [
      ["preparation_portage", "Préparation d'un dispositif de portage"],
    ]),
  },
] as const;

/**
 * Techniques PSE2 (conformes au référentiel FISE PSE2).
 */
export const PSE2_SECTIONS: readonly PseTechniqueSection[] = [
  {
    id: "pse2_traumatismes",
    title: "Traumatismes",
    techniques: makeTechniques("pse2.traumatismes", "Traumatismes", [
      ["contention_pelvienne", "Contention pelvienne"],
      [
        "attelle_traction",
        "Immobilisation d'un membre inférieur au moyen d'une attelle à traction",
      ],
      ["plan_dur", "Immobilisation générale sur un plan dur"],
      [
        "matelas_depression",
        "Immobilisation générale sur un matelas à dépression",
      ],
      ["act", "Pose de l'attelle cervico-thoracique"],
      ["realignement_membre", "Réalignement de membre"],
    ]),
  },
  {
    id: "pse2_relevage",
    title: "Relevage et brancardage :",
    techniques: makeTechniques("pse2.relevage", "Relevage et brancardage", [
      ["aide_marche", "Aide à la marche"],
      ["arrimage", "Arrimage de la victime"],
      ["brancardage_quatre", "Brancardage à quatre secouristes"],
      ["brancardage_trois", "Brancardage à trois secouristes"],
      [
        "chaise_transport",
        "Déplacement d'une victime à l'aide d'une chaise de transport",
      ],
      ["deplacement_non_valide", "Déplacement d'une victime non valide"],
      [
        "installation_vecteur",
        "Installation d'une victime dans un vecteur de transport",
      ],
      ["brancard_cuillere", "Relevage à l'aide d'un brancard cuillère"],
      ["relevage_quatre", "Relevage à quatre secouristes"],
      ["relevage_trois", "Relevage à trois secouristes"],
      [
        "relevage_position_particuliere",
        "Relevage d'une victime en position particulière",
      ],
      ["alese_portoir", "Transfert d'une victime à l'aide d'une alèse portoir"],
    ]),
  },
] as const;

export const PSE1_ALL_SECTIONS: readonly PseTechniqueSection[] = [
  ...PSE1_LEFT_GROUPS.flat(),
  ...PSE1_RIGHT_SECTIONS,
];

export const PSE1_TECHNIQUES: readonly PseTechniqueItem[] =
  PSE1_ALL_SECTIONS.flatMap((section) => section.techniques);

export const PSE2_TECHNIQUES: readonly PseTechniqueItem[] =
  PSE2_SECTIONS.flatMap((section) => section.techniques);

export function isPseSessionType(type: string): type is PseLevel {
  return type === "PSE1" || type === "PSE2";
}

export function getPracticeSectionsForSessionType(
  sessionType: string
): readonly PracticeSectionDefinition[] {
  return isPseSessionType(sessionType)
    ? PSE_EVALUATION_SECTIONS
    : PSC_EVALUATION_SECTIONS;
}

export function getTechniqueSectionsForPseLevel(
  level: PseLevel
): readonly PseTechniqueSection[] {
  return level === "PSE1" ? PSE1_ALL_SECTIONS : PSE2_SECTIONS;
}

export function getTechniquesForPseLevel(
  level: PseLevel
): readonly PseTechniqueItem[] {
  return level === "PSE1" ? PSE1_TECHNIQUES : PSE2_TECHNIQUES;
}

export function getValidTechniqueIdsForSessionType(
  sessionType: string
): Set<string> {
  if (!isPseSessionType(sessionType)) return new Set();
  return new Set(getTechniquesForPseLevel(sessionType).map((t) => t.id));
}

export function getValidSectionIdsForSessionType(
  sessionType: string
): Set<string> {
  return new Set(
    getPracticeSectionsForSessionType(sessionType).map((s) => s.id)
  );
}

export function getAvailableRolesForSessionType(
  sessionType: string
): readonly PracticeRole[] {
  if (isPseSessionType(sessionType)) {
    return [
      PRACTICE_ROLE.CHEF_EQUIPE,
      PRACTICE_ROLE.EQUIPIER,
      PRACTICE_ROLE.VICTIME,
    ];
  }
  return [PRACTICE_ROLE.SAUVETEUR, PRACTICE_ROLE.VICTIME];
}
