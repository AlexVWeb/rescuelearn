import { createHash, createHmac } from "crypto";
import type { IdFor } from "./mini-games";

// Clé dérivée, propre aux mini-jeux (même principe que trainee-session.ts)
function signingKey(): Buffer {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET manquant");
  return createHash("sha256").update(`rl_minigame:${secret}`).digest();
}

/**
 * Ids opaques d'un mini-jeu pour une tentative : le joueur ne peut ni en
 * déduire la solution ni les réutiliser dans une autre tentative, et le
 * serveur les recalcule à la correction sans rien stocker.
 */
export function opaqueIdFor(attemptId: string, exerciseId: string): IdFor {
  const key = signingKey();
  return (role, index, text) =>
    createHmac("sha256", key)
      .update(`${attemptId}|${exerciseId}|${role}|${index}|${text}`)
      .digest("base64url")
      .slice(0, 16);
}
