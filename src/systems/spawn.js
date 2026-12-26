/* =========================================================================
   NIKAN RUN — Pure Data-Driven Spawn & Difficulty Curve (Zero DOM / Three.js)
   All balancing reads declaratively from config.js and guarantees solvable lanes.
   ========================================================================= */

import { LEVELS, SPAWN_PATTERNS, GAMEPLAY_BALANCE } from '../config.js';

const LETHAL_FULL_BLOCK = new Set(['tram', 'chain']);
const PASSABLE_LANE_KINDS = new Set(['open', 'low', 'high', 'ramp', 'pit', 'swing', 'crumb']);

/**
 * Validates that a generated 3-lane pattern always exposes at least one fair
 * playable route (either completely open OR jumpable/slidable/climbable).
 */
export function validatePatternSolvability(laneKinds) {
  if (!Array.isArray(laneKinds) || laneKinds.length !== 3) return false;
  const hasOpen = laneKinds.includes('open');
  const hasPassable = laneKinds.some((k) => PASSABLE_LANE_KINDS.has(k));
  const lethalWalls = laneKinds.filter((k) => LETHAL_FULL_BLOCK.has(k)).length;
  // Never spawn 3 solid tram/chain walls simultaneously; prefer open or climbable lanes
  return lethalWalls < 3 && (hasOpen || hasPassable);
}

/**
 * Continuous smooth difficulty curve across stage progress & endless distance.
 * Never produces sudden unfair spikes; enforces minimum reaction time floor.
 */
export function computeDifficultyState({
  level = LEVELS[0],
  runMode = 'stage',
  distance = 0,
  targetDistance = undefined,
  modifier = null,
}) {
  const safeDist = Math.max(0, Number.isFinite(distance) ? distance : 0);
  const safeTarget = Math.max(100, targetDistance ?? level.targetDistance ?? 220);

  let effectiveLevelId = level.id || 1;
  let baseSpeed = level.baseSpeed || 13.2;
  let maxSpeed = level.maxSpeed || 18.2;
  let diffBase = level.difficulty || 0.45;
  let progress = Math.min(1, safeDist / safeTarget);

  // Smooth opening warm-up ramp (start calm at 78% of baseSpeed, accelerate smoothly over 85m)
  const startFactor = GAMEPLAY_BALANCE.startSpeedFactor ?? 0.78;
  const rampDist = Math.max(1, GAMEPLAY_BALANCE.startRampMeters ?? 85);
  const rampU = Math.min(1, safeDist / rampDist);
  const launchMult = startFactor + (1 - startFactor) * (1 - Math.pow(1 - rampU, 2));

  if (runMode === 'endless') {
    // Smoothly escalates through chapters 1..5 and slightly beyond after ~900m
    const chapterIndex = Math.floor(safeDist / 260);
    effectiveLevelId = Math.min(10, 1 + Math.floor(safeDist / 140));
    baseSpeed = 13.8;
    maxSpeed = 27.5;
    diffBase = Math.min(1.0, 0.45 + safeDist / 1150);
    progress = Math.min(1, safeDist / 1000);
    if (modifier) {
      baseSpeed += modifier.speedAdd || 0;
      maxSpeed += modifier.speedAdd || 0;
    }
    const rawTarget = Math.min(maxSpeed, baseSpeed + safeDist * 0.0055);
    const speedTarget = rawTarget * launchMult;
    const densityMult = modifier?.densityMult || 1;
    const density = Math.max(0.35, Math.min(1.25, diffBase * densityMult));
    const minReactionGap = speedTarget * GAMEPLAY_BALANCE.minReactionSec * 2.15;
    const gapMeters = Math.max(GAMEPLAY_BALANCE.cozyGapFloor, minReactionGap, 28 - density * 7.8);
    return {
      effectiveLevelId,
      chapterTier: Math.min(5, 1 + chapterIndex),
      progress,
      difficulty: Number(density.toFixed(3)),
      density: Number(density.toFixed(3)),
      speedTarget: Number(speedTarget.toFixed(2)),
      gapMeters: Number(gapMeters.toFixed(2)),
      reactionSec: Number((gapMeters / Math.max(1, speedTarget)).toFixed(3)),
    };
  }

  if (modifier) {
    baseSpeed += modifier.speedAdd || 0;
    maxSpeed += modifier.speedAdd || 0;
  }

  // Ease-out curve inside each stage (smooth climb, no sudden cliff jump!)
  const eased = 1 - Math.pow(1 - progress, 1.35);
  const densityMult = modifier?.densityMult || 1;
  const difficulty = Math.max(0.32, Math.min(1.25, (diffBase * 0.72 + eased * 0.34) * densityMult));
  const rawTarget = Math.min(maxSpeed, baseSpeed + Math.max(0, safeDist) * 0.0055);
  const speedTarget = rawTarget * launchMult;
  const minReactionGap = speedTarget * GAMEPLAY_BALANCE.minReactionSec * 2.15;
  const gapMeters = Math.max(GAMEPLAY_BALANCE.cozyGapFloor, minReactionGap, 27 - difficulty * 6.8);

  return {
    effectiveLevelId,
    chapterTier: Math.min(5, Math.ceil(effectiveLevelId / 2)),
    progress: Number(progress.toFixed(3)),
    difficulty: Number(difficulty.toFixed(3)),
    density: Number(difficulty.toFixed(3)),
    speedTarget: Number(speedTarget.toFixed(2)),
    gapMeters: Number(gapMeters.toFixed(2)),
    reactionSec: Number((gapMeters / Math.max(1, speedTarget)).toFixed(3)),
  };
}

/**
 * Weighted level-gated pattern selector (supports daily modifier tag boosting).
 */
export function selectPattern({ effectiveLevelId = 1, modifier = null, rng = Math.random }) {
  const candidates = SPAWN_PATTERNS.filter((p) => (p.minLevel || 1) <= effectiveLevelId);
  const pool = candidates.length > 0 ? candidates : [SPAWN_PATTERNS[0]];
  const preferred = modifier?.preferPatternTags || [];

  let totalWeight = 0;
  const weights = pool.map((p) => {
    const boost = preferred.includes(p.tag) ? 2.2 : 1.0;
    const w = Math.max(1, (p.weight || 10) * boost);
    totalWeight += w;
    return w;
  });

  let roll = Math.max(0, Math.min(0.999999, rng())) * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[0];
}

/**
 * Generates a pure declarative spawn plan for the next road slice.
 * Both Three.js spawner (obstacles.js) and Vitest balance simulation consume this exact output.
 */
export function buildPatternPlan({
  z,
  level = LEVELS[0],
  runMode = 'stage',
  distance = 0,
  targetDistance = level.targetDistance,
  modifier = null,
  rng = Math.random,
}) {
  const diff = computeDifficultyState({ level, runMode, distance, targetDistance, modifier });
  const pattern = selectPattern({ effectiveLevelId: diff.effectiveLevelId, modifier, rng });

  // Randomly rotate / mirror the 3-lane arrangement while keeping solvability invariant intact
  const permIdx = Math.floor(rng() * 3);
  const laneKinds = [0, 1, 2].map((i) => pattern.lanes[(i + permIdx) % 3]);
  if (!validatePatternSolvability(laneKinds)) {
    laneKinds[1] = 'open';
  }

  // Flag a clean "hero corridor" when both outer lanes carry tram/chain obstacles around an open middle lane
  const isHeroCorridor =
    laneKinds[1] === 'open' && LETHAL_FULL_BLOCK.has(laneKinds[0]) && LETHAL_FULL_BLOCK.has(laneKinds[2]);

  const obstacles = [];
  const coins = [];
  const powerups = [];
  const allowMoving = pattern.allowMoving && (runMode === 'endless' || diff.effectiveLevelId >= 2);
  let movingAssigned = false;
  let openLane = laneKinds.indexOf('open');
  if (openLane < 0) openLane = 1;

  for (let lane = 0; lane < 3; lane++) {
    const kind = laneKinds[lane];
    if (kind === 'open') {
      if (pattern.coinLineOn === 'open' || pattern.coinLineOn === 'all_low') {
        coins.push({
          lane,
          startZ: z + (kind === 'open' ? 3 : 2),
          count: pattern.coinCount || 5,
          spacing: 2.0,
          arc: false,
          baseY: pattern.coinLineOn === 'all_low' ? 0.65 : 1.02,
        });
      }
      continue;
    }

    const obs = { kind, lane, z, oncomingSpeed: 0, heroPair: isHeroCorridor && (lane === 0 || lane === 2) };
    if (LETHAL_FULL_BLOCK.has(kind) && allowMoving && !movingAssigned && rng() > 0.56) {
      obs.oncomingSpeed = 5.2 + rng() * 3.0;
      obs.z = z - 9;
      movingAssigned = true;
    }
    obstacles.push(obs);

    if (kind === 'low' && pattern.coinArcOn === 'low' && rng() > 0.35) {
      coins.push({ lane, startZ: z, count: 5, spacing: 2.0, arc: true, baseY: 0.95 });
    } else if (kind === 'pit' && pattern.coinArcOn === 'pit') {
      coins.push({ lane, startZ: z, count: 5, spacing: 2.0, arc: true, baseY: 0.95 });
    } else if (kind === 'high' && pattern.coinLineOn === 'all_low') {
      coins.push({ lane, startZ: z + 2, count: 3, spacing: 2.1, arc: false, baseY: 0.6 });
    } else if (kind === 'ramp' && pattern.coinLineOn === 'ramp_top') {
      coins.push({ lane, startZ: z - 0.2, count: pattern.coinCount || 5, spacing: 1.65, arc: false, baseY: 3.3 });
    } else if (kind === 'crumb' && pattern.coinLineOn === 'crumb_top') {
      coins.push({ lane, startZ: z - 0.4, count: pattern.coinCount || 5, spacing: 1.9, arc: false, baseY: 2.55 });
    }
  }

  if (rng() < (pattern.powerupChance || 0.15)) {
    powerups.push({ lane: openLane, z: z - 8 });
  }

  const gapScale = Math.max(0.84, Math.min(1.18, diff.gapMeters / 22));
  const advanceZ = Math.max(GAMEPLAY_BALANCE.cozyGapFloor, Math.round((pattern.gapBase || 22) * gapScale));

  return {
    patternId: pattern.id,
    tag: pattern.tag,
    laneKinds,
    isHeroCorridor,
    difficulty: diff,
    obstacles,
    coins,
    powerups,
    advanceZ,
  };
}

/**
 * Estimates expected coins over a full stage run (for README balance tables & regression checks).
 */
export function estimateStageCoins(level, samples = 24) {
  let totalCoins = 0;
  for (let s = 0; s < samples; s++) {
    let seed = (level.id * 9973 + s * 1013 + 7) >>> 0;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    let dist = 0;
    let runCoins = 0;
    while (dist < level.targetDistance - 60) {
      const plan = buildPatternPlan({ z: -50, level, runMode: 'stage', distance: dist, rng });
      // Assume a skilled runner collects ~1 lane worth of coins per pattern (~55% of spawned)
      const maxLaneCoins = Math.max(0, ...plan.coins.map((c) => c.count));
      runCoins += maxLaneCoins;
      dist += plan.advanceZ;
    }
    totalCoins += runCoins;
  }
  return Math.round(totalCoins / samples);
}
