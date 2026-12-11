import { Type, type Schema } from "@google/genai";

export const MINI_GAME_PROMPT_RULES = `Choisis le jeu le plus adapté au contenu :
  - "ORDERING" (Chrono-Procédure) pour une procédure ordonnée : "steps" = 4 à 6 étapes courtes DANS L'ORDRE CORRECT. Optionnel : "intruderText" = un geste dangereux ou inutile explicitement proscrit par le document, avec "intruderExplanation".
  - "MATCHING" (Duos Secouristes) pour des couples notion ↔ valeur (signe ↔ détresse, matériel ↔ débit, numéro ↔ service) : "pairs" = 4 à 5 paires { "left", "right" }, valeurs toutes différentes.
  - "BUCKET_SORT" (Trieur Réflexe) pour une classification : "buckets" = 2 ou 3 libellés de catégories, "cards" = 6 à 12 situations courtes { "text", "bucketIndex" (index dans buckets), "explanation" facultative }, chaque catégorie utilisée au moins une fois.
  Toujours une consigne courte "prompt" et une "explanation" générale. Textes de 80 caractères maximum.`;

export const AI_MINI_GAME_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    kind: {
      type: Type.STRING,
      enum: ["ORDERING", "MATCHING", "BUCKET_SORT"],
    },
    prompt: { type: Type.STRING },
    explanation: { type: Type.STRING },
    steps: { type: Type.ARRAY, items: { type: Type.STRING } },
    intruderText: { type: Type.STRING },
    intruderExplanation: { type: Type.STRING },
    pairs: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          left: { type: Type.STRING },
          right: { type: Type.STRING },
        },
        required: ["left", "right"],
      },
    },
    buckets: { type: Type.ARRAY, items: { type: Type.STRING } },
    cards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          text: { type: Type.STRING },
          bucketIndex: { type: Type.INTEGER },
          explanation: { type: Type.STRING },
        },
        required: ["text", "bucketIndex"],
      },
    },
  },
  required: ["kind", "prompt"],
};
