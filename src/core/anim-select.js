/* =========================================================================
   NIKAN RUN — Pure Contextual & Varied Jump / Slide Selector (Zero DOM/3D)
   Uses situational cues (barrier/pit, gate, sneakers, airborne, speed) plus
   anti-repeat random variety when multiple clips exist for the character.
   ========================================================================= */

function pickVaried(pool, lastKey, rng) {
  if (pool.length === 0) return null;
  if (pool.length === 1) return pool[0];
  // Avoid playing the exact same clip twice in a row when multiple exist
  const fresh = pool.filter((k) => k !== lastKey);
  const candidates = fresh.length > 0 ? fresh : pool;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * candidates.length);
  return candidates[idx];
}

export function pickJumpAnim({
  available = [],
  hasLowAhead = false,
  superJump = false,
  onElevated = false,
  lastJump = '',
  rng = Math.random,
}) {
  const hasHurdle = available.includes('hurdle');
  const hasJump = available.includes('jump');
  if (!hasHurdle && !hasJump) return null;

  // Obstacle vault directly ahead -> crisp hurdle jump over barrier/pit
  if (hasLowAhead && hasHurdle) {
    if (!hasJump || rng() < 0.78) return 'hurdle';
    return 'jump';
  }
  // Big air (Super Sneakers or jumping off ramp/crumb deck) -> classic high leap
  if ((superJump || onElevated) && hasJump) {
    if (!hasHurdle || rng() < 0.78) return 'jump';
    return 'hurdle';
  }
  // Open road -> alternate / randomize cleanly across available jump clips
  return pickVaried(
    ['hurdle', 'jump'].filter((k) => available.includes(k)),
    lastJump,
    rng
  );
}

export function pickSlideAnim({
  available = [],
  wasAirborne = false,
  hasGateAhead = false,
  speed = 18,
  lastSlide = '',
  rng = Math.random,
}) {
  const hasDive = available.includes('dive');
  const hasSlide = available.includes('slide');
  const hasRoll = available.includes('slide_roll');

  // Fast-drop from mid-air -> dramatic Dive_Down_and_Land slam
  if (wasAirborne && hasDive) return 'dive';

  const groundPool = ['slide', 'slide_roll'].filter((k) => available.includes(k));
  if (groundPool.length === 0) return hasDive ? 'dive' : null;
  if (groundPool.length === 1) return groundPool[0];

  // Under overhead gate / swinging arm
  if (hasGateAhead) {
    if (speed >= 21) {
      // High-speed parkour momentum -> varied roll & low slide
      return pickVaried(groundPool, lastSlide, rng);
    }
    // Lower speed -> mostly crisp low slide, occasional roll for variety
    if (hasSlide && rng() < 0.72) return 'slide';
    return hasRoll ? 'slide_roll' : groundPool[0];
  }

  // Open road -> alternate / randomize so players see every unlocked slide style!
  return pickVaried(groundPool, lastSlide, rng);
}
