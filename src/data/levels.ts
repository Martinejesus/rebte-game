import { BallTier, BallTierSpec, LevelConfig } from '../types/game';

export const ARENA_WIDTH = 1200;
export const ARENA_HEIGHT = 675;
export const FLOOR_Y = 618;
export const CEILING_Y = 20;
export const WALL_PAD = 24;
export const GRAVITY = 780;
export const MAX_LIVES = 3;

export const TIER_SPECS: Record<BallTier, BallTierSpec> = {
  3: {
    tier: 3,
    name: 'Grande',
    splitsRemaining: 3,
    radius: 46,
    bounceVy: 760,
    splitVx: 145,
    splitPopVy: 340,
    points: 100,
    fill: '#e5484d',
    fillDark: '#9f1d24',
    highlight: '#ff9ca0',
    rim: '#fda4af',
  },
  2: {
    tier: 2,
    name: 'Mediana',
    splitsRemaining: 2,
    radius: 32,
    bounceVy: 675,
    splitVx: 175,
    splitPopVy: 330,
    points: 200,
    fill: '#f59e0b',
    fillDark: '#a15a02',
    highlight: '#fde68a',
    rim: '#fcd34d',
  },
  1: {
    tier: 1,
    name: 'Pequeña',
    splitsRemaining: 1,
    radius: 21,
    bounceVy: 590,
    splitVx: 205,
    splitPopVy: 310,
    points: 350,
    fill: '#10b981',
    fillDark: '#066d4c',
    highlight: '#a7f3d0',
    rim: '#6ee7b7',
  },
  0: {
    tier: 0,
    name: 'Mínima',
    splitsRemaining: 0,
    radius: 13,
    bounceVy: 505,
    splitVx: 230,
    splitPopVy: 280,
    points: 500,
    fill: '#38bdf8',
    fillDark: '#0c6b9c',
    highlight: '#e0f2fe',
    rim: '#7dd3fc',
  },
};

export const ORDERED_TIERS: BallTier[] = [3, 2, 1, 0];

/** Combo multiplier climbs every 3 consecutive hits up to x5. */
export function getComboMultiplier(streak: number): number {
  if (streak >= 12) return 5;
  if (streak >= 9) return 4;
  if (streak >= 6) return 3;
  if (streak >= 3) return 2;
  return 1;
}

/** Total hits required to completely eliminate one ball of a given tier. */
export function hitsForBallTier(tier: BallTier): number {
  // tier 0 -> 1, tier 1 -> 3, tier 2 -> 7, tier 3 -> 15
  return Math.pow(2, tier + 1) - 1;
}

export function totalHitsForLevel(level: LevelConfig): number {
  return level.spawns.reduce((sum, s) => sum + hitsForBallTier(s.tier), 0);
}

/**
 * 8 curated levels with strictly decreasing time limits to ramp tension and difficulty.
 */
export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    name: 'Calentamiento',
    subtitle: 'Una pelota grande para dominar las tres divisiones.',
    timeLimit: 50,
    speedMultiplier: 1.0,
    spawns: [
      { tier: 3, xRatio: 0.34, yRatio: 0.25, dir: 1 },
    ],
  },
  {
    id: 2,
    name: 'Ritmo doble',
    subtitle: 'Combina un rebote alto con una pelota mediana más ágil.',
    timeLimit: 45,
    speedMultiplier: 1.05,
    spawns: [
      { tier: 3, xRatio: 0.26, yRatio: 0.24, dir: 1 },
      { tier: 2, xRatio: 0.74, yRatio: 0.32, dir: -1 },
    ],
  },
  {
    id: 3,
    name: 'Dos frentes',
    subtitle: 'Dos pelotas grandes en direcciones opuestas y menos margen.',
    timeLimit: 40,
    speedMultiplier: 1.1,
    spawns: [
      { tier: 3, xRatio: 0.22, yRatio: 0.23, dir: 1 },
      { tier: 3, xRatio: 0.78, yRatio: 0.23, dir: -1 },
    ],
  },
  {
    id: 4,
    name: 'Rebote vivo',
    subtitle: 'Mayor velocidad lateral y cuenta regresiva más exigente.',
    timeLimit: 36,
    speedMultiplier: 1.18,
    spawns: [
      { tier: 3, xRatio: 0.3, yRatio: 0.22, dir: -1 },
      { tier: 3, xRatio: 0.7, yRatio: 0.28, dir: 1 },
    ],
  },
  {
    id: 5,
    name: 'Presión alta',
    subtitle: 'Una pelota pequeña en el centro complica la apertura.',
    timeLimit: 33,
    speedMultiplier: 1.2,
    spawns: [
      { tier: 3, xRatio: 0.2, yRatio: 0.24, dir: 1 },
      { tier: 1, xRatio: 0.5, yRatio: 0.22, dir: 1 },
      { tier: 3, xRatio: 0.8, yRatio: 0.24, dir: -1 },
    ],
  },
  {
    id: 6,
    name: 'Cadencia rápida',
    subtitle: 'Treinta segundos exactos para despejar toda la cancha.',
    timeLimit: 30,
    speedMultiplier: 1.24,
    spawns: [
      { tier: 3, xRatio: 0.2, yRatio: 0.24, dir: 1 },
      { tier: 2, xRatio: 0.5, yRatio: 0.2, dir: -1 },
      { tier: 3, xRatio: 0.8, yRatio: 0.24, dir: -1 },
    ],
  },
  {
    id: 7,
    name: 'Vértigo',
    subtitle: 'Tres pelotas grandes simultáneas bajo presión constante.',
    timeLimit: 27,
    speedMultiplier: 1.28,
    spawns: [
      { tier: 3, xRatio: 0.18, yRatio: 0.24, dir: 1 },
      { tier: 3, xRatio: 0.5, yRatio: 0.19, dir: 1 },
      { tier: 3, xRatio: 0.82, yRatio: 0.24, dir: -1 },
    ],
  },
  {
    id: 8,
    name: 'Desafío final',
    subtitle: 'El reloj más corto y la cancha en su punto máximo.',
    timeLimit: 24,
    speedMultiplier: 1.34,
    spawns: [
      { tier: 3, xRatio: 0.17, yRatio: 0.22, dir: 1 },
      { tier: 3, xRatio: 0.44, yRatio: 0.18, dir: -1 },
      { tier: 3, xRatio: 0.83, yRatio: 0.22, dir: -1 },
      { tier: 1, xRatio: 0.64, yRatio: 0.3, dir: 1 },
    ],
  },
];

export const MAX_TIME_LIMIT = LEVELS[0].timeLimit;
