import confetti from "canvas-confetti";

export const JUST_COMPLETED_NODE_STORAGE_KEY = "rl_just_completed_node";

export function markNodeJustCompleted(nodeId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(JUST_COMPLETED_NODE_STORAGE_KEY, nodeId);
  } catch {
    // Stockage indisponible (mode privé strict)
  }
}

export function consumeJustCompletedNode(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const nodeId = window.sessionStorage.getItem(
      JUST_COMPLETED_NODE_STORAGE_KEY
    );
    if (nodeId) {
      window.sessionStorage.removeItem(JUST_COMPLETED_NODE_STORAGE_KEY);
    }
    return nodeId;
  } catch {
    return null;
  }
}

export function triggerPathConfetti(reducedMotion: boolean): void {
  if (reducedMotion || typeof window === "undefined") return;
  try {
    void confetti({
      particleCount: 65,
      spread: 70,
      origin: { y: 0.62 },
      colors: ["#3B82F6", "#10B981", "#F59E0B", "#F43F5E", "#6366F1"],
      disableForReducedMotion: true,
    });
  } catch {
    // Canvas indisponible (ex. environnement de test)
  }
}
