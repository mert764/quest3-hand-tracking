// Shared, unitless gesture engine. Each hand supplies fingertip distances normalized by palm size.
export const PINCH = Object.freeze({ press: 0.34, release: 0.48 });

export function createGestureEngine() {
  const previous = new Map();
  return {
    update(hands) {
      const present = new Set(hands.map(hand => hand.id));
      for (const id of previous.keys()) if (!present.has(id)) previous.delete(id);
      const interpreted = hands.map(hand => {
        const old = previous.get(hand.id) || { walk: false, right: false, left: false };
        const pinch = (key, distance) => old[key] ? distance < PINCH.release : distance < PINCH.press;
        const current = {
          walk: pinch('walk', hand.indexDistance),
          right: pinch('right', hand.pinkyDistance),
          left: pinch('left', hand.ringDistance)
        };
        previous.set(hand.id, current);
        return { ...hand, gesture: current };
      });

      // Turns take priority over walking, and the first matching tracked hand wins.
      // If both turn gestures (or opposite hands) conflict, stop instead of guessing.
      const turns = interpreted.flatMap(hand => [
        hand.gesture.right && { hand, name: 'right', direction: 1 },
        hand.gesture.left && { hand, name: 'left', direction: -1 }
      ].filter(Boolean));
      const hasConflict = turns.some((turn, i) => turns.slice(i + 1).some(other => turn.direction !== other.direction));
      if (hasConflict) return { action: 'idle', activeHand: '—', speed: 0, turnSpeed: 0, hands: interpreted };
      if (turns.length) {
        const turn = turns[0];
        return { action: turn.name, activeHand: turn.hand.label, speed: 0, turnSpeed: turn.direction * 0.85, hands: interpreted };
      }
      const walkers = interpreted.filter(hand => hand.gesture.walk);
      if (walkers.length) return { action: 'walk', activeHand: walkers.map(h => h.label).join(' + '), speed: 1.15, turnSpeed: 0, hands: interpreted };
      return { action: 'idle', activeHand: interpreted.length ? interpreted.map(h => h.label).join(' + ') : '—', speed: 0, turnSpeed: 0, hands: interpreted };
    },
    reset() { previous.clear(); }
  };
}

// Adapt raw 3D landmark points from either WebXR joints or MediaPipe to common normalized data.
export function normalizeHand({ id, label, points }) {
  const p = points;
  if (!p?.wrist || !p?.indexMcp || !p?.middleMcp || !p?.thumbTip || !p?.indexTip || !p?.ringTip || !p?.pinkyTip) return null;
  const palm = distance(p.wrist, p.middleMcp) * 0.65 + distance(p.indexMcp, p.pinkyMcp || p.middleMcp) * 0.35;
  if (!Number.isFinite(palm) || palm < 1e-5) return null;
  return {
    id, label,
    indexDistance: distance(p.thumbTip, p.indexTip) / palm,
    ringDistance: distance(p.thumbTip, p.ringTip) / palm,
    pinkyDistance: distance(p.thumbTip, p.pinkyTip) / palm
  };
}

function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }
