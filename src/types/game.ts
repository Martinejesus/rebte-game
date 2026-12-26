export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER'
  | 'VICTORY';

export type ViewTab = 'play' | 'levels' | 'achievements' | 'rules';

/**
 * Ball division tier:
 * 3 = Grande (3 divisions remaining -> splits into two tier 2)
 * 2 = Mediana (2 divisions remaining -> splits into two tier 1)
 * 1 = Pequeña (1 division remaining -> splits into two tier 0)
 * 0 = Mínima (0 divisions remaining -> disappears on hit)
 */
export type BallTier = 0 | 1 | 2 | 3;

export interface BallTierSpec {
  tier: BallTier;
  name: string;
  splitsRemaining: number;
  radius: number;
  /** Upward velocity applied right when bouncing off the court floor (px/s). */
  bounceVy: number;
  /** Horizontal speed when spawned from a split (px/s). */
  splitVx: number;
  /** Upward pop velocity applied to children right after a split (px/s). */
  splitPopVy: number;
  /** Base score awarded when hitting this ball. */
  points: number;
  fill: string;
  fillDark: string;
  highlight: string;
  rim: string;
}

export interface BallSpawn {
  tier: BallTier;
  /** Normalized x position inside the arena (0.12 to 0.88). */
  xRatio: number;
  /** Normalized y position inside the arena (0.15 to 0.45). */
  yRatio: number;
  /** Initial horizontal direction (-1 left, 1 right). */
  dir: -1 | 1;
}

export interface LevelConfig {
  id: number;
  name: string;
  subtitle: string;
  timeLimit: number;
  speedMultiplier: number;
  spawns: BallSpawn[];
}

export interface Ball {
  id: number;
  tier: BallTier;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  squash: number; // > 0 right after floor bounce for tactile squash & stretch
  hitFlash: number;
  rotation: number;
  spin: number;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  prevX: number;
  prevY: number;
  life: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  isRing?: boolean;
  ringMaxRadius?: number;
}

export interface FloatingScore {
  x: number;
  y: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
}

export type PowerUpType = 'extra_time' | 'score_multiplier' | 'rapid_fire' | 'shield';

export interface PowerUpSpec {
  type: PowerUpType;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  colorDark: string;
  highlight: string;
  duration: number; // 0 for instant effects like extra_time
}

export interface PowerUp {
  id: number;
  type: PowerUpType;
  x: number;
  y: number;
  vy: number;
  baseX: number;
  swayPhase: number;
  radius: number;
  onFloor: boolean;
  life: number;
  maxLife: number;
}

export interface ActivePowerUpsHud {
  scoreMultiplierLeft: number; // seconds remaining (0 = inactive)
  rapidFireLeft: number; // seconds remaining (0 = inactive)
  shieldLeft: number; // seconds remaining (0 = inactive)
}

export type AchievementId =
  | 'first_split'
  | 'full_dissolve'
  | 'sharpshooter_streak'
  | 'combo_max'
  | 'buzzer_beater'
  | 'speed_runner'
  | 'untouchable'
  | 'precision_master'
  | 'halfway_champion'
  | 'demolition_100'
  | 'high_scorer'
  | 'court_champion'
  | 'power_collector'
  | 'clock_saver';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  category: 'Combate' | 'Tiempo' | 'Progreso';
  target?: number;
  getProgress?: (progress: PlayerProgress) => number;
}

export interface LevelRecord {
  bestScore: number;
  bestTimeLeft: number;
  bestAccuracy: number;
  clears: number;
}

export interface PlayerProgress {
  bestScore: number;
  highestUnlockedLevel: number;
  totalSplits: number;
  totalPopped: number;
  totalLevelsCleared: number;
  totalPowerUpsCollected: number;
  bestComboStreak: number;
  unlockedAchievements: Partial<Record<AchievementId, string>>;
  levelRecords: Record<number, LevelRecord>;
}

export interface HudSnapshot {
  levelId: number;
  score: number;
  timeLeft: number;
  timeLimit: number;
  lives: number;
  maxLives: number;
  ballsRemaining: number;
  comboStreak: number;
  comboMultiplier: number;
  shotsFired: number;
  shotsHit: number;
  activePowerUps: ActivePowerUpsHud;
}

export interface LevelSummary {
  levelId: number;
  levelName: string;
  levelBaseScore: number;
  timeBonus: number;
  noDamageBonus: number;
  totalScoreAfterLevel: number;
  timeLeft: number;
  timeLimit: number;
  accuracy: number;
  maxStreak: number;
  splitsInLevel: number;
  poppedInLevel: number;
  tookDamage: boolean;
  newlyUnlocked: AchievementId[];
  isFinalLevel: boolean;
}

export interface GameOverSummary {
  reason: 'TIME_OUT' | 'NO_LIVES' | 'VICTORY';
  levelId: number;
  levelName: string;
  finalScore: number;
  isNewRecord: boolean;
  accuracy: number;
  totalSplitsInRun: number;
  totalPoppedInRun: number;
  maxStreakInRun: number;
  levelsClearedInRun: number;
  newlyUnlocked: AchievementId[];
}
