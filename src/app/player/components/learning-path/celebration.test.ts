// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";

const confettiMock = vi.fn();
vi.mock("canvas-confetti", () => ({
  default: (...args: unknown[]) => confettiMock(...args),
}));

import {
  JUST_COMPLETED_NODE_STORAGE_KEY,
  consumeJustCompletedNode,
  markNodeJustCompleted,
  triggerPathConfetti,
} from "./celebration";

describe("celebration helpers", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    confettiMock.mockReset();
  });

  it("stores and consumes the just-completed node id once", () => {
    expect(consumeJustCompletedNode()).toBeNull();

    markNodeJustCompleted("node-42");
    expect(window.sessionStorage.getItem(JUST_COMPLETED_NODE_STORAGE_KEY)).toBe(
      "node-42"
    );

    expect(consumeJustCompletedNode()).toBe("node-42");
    expect(consumeJustCompletedNode()).toBeNull();
  });

  it("fires confetti only when reducedMotion is false", () => {
    triggerPathConfetti(true);
    expect(confettiMock).not.toHaveBeenCalled();

    triggerPathConfetti(false);
    expect(confettiMock).toHaveBeenCalledOnce();
  });
});
