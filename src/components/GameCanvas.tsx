import React, { useEffect, useRef } from 'react';
import courtBackdropUrl from '../assets/images/court_arena_backdrop_1796540107031.jpg';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  CEILING_Y,
  FLOOR_Y,
  GRAVITY,
  LEVELS,
  MAX_LIVES,
  TIER_SPECS,
  WALL_PAD,
  getComboMultiplier,
} from '../data/levels';
import {
  EXTRA_TIME_SECONDS,
  POWERUP_SPECS,
  RAPID_FIRE_DURATION,
  SCORE_MULTIPLIER_DURATION,
  SHIELD_DURATION,
} from '../data/powerups';
import {
  Ball,
  BallTier,
  FloatingScore,
  GameState,
  HudSnapshot,
  LevelConfig,
  Particle,
  PowerUp,
  PowerUpType,
  Projectile,
} from '../types/game';
import { soundEngine } from '../utils/audio';

export interface TouchInputState {
  left: boolean;
  right: boolean;
  fire: boolean;
}

export interface BallHitEvent {
  didSplit: boolean;
  tier: BallTier;
  pointsEarned: number;
  totalScore: number;
  streak: number;
  multiplier: number;
}

export interface LevelClearedEvent {
  levelId: number;
  levelName: string;
  levelBaseScore: number;
  timeLeft: number;
  timeLimit: number;
  shotsFired: number;
  shotsHit: number;
  maxStreak: number;
  splitsInLevel: number;
  poppedInLevel: number;
  tookDamage: boolean;
}

export interface RunEndedEvent {
  reason: 'TIME_OUT' | 'NO_LIVES';
  levelId: number;
  levelName: string;
  score: number;
  shotsFired: number;
  shotsHit: number;
  splitsInLevel: number;
  poppedInLevel: number;
  maxStreakInLevel: number;
}

export interface PowerUpCollectedEvent {
  type: PowerUpType;
  timeLeftBefore: number;
  collectedBy: 'shoot' | 'touch';
}

interface GameCanvasProps {
  gameState: GameState;
  levelIndex: number;
  /** Incremented whenever a level should reset/spawn cleanly. */
  sessionToken: number;
  /** Starting score carried into the current level. */
  startingScore: number;
  /** Starting lives carried into the current level. */
  startingLives: number;
  touchInputRef: React.RefObject<TouchInputState>;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onBallHit: (event: BallHitEvent) => void;
  onPowerUpCollected: (event: PowerUpCollectedEvent) => void;
  onLevelCleared: (event: LevelClearedEvent) => void;
  onRunEnded: (event: RunEndedEvent) => void;
}

const TURRET_Y = FLOOR_Y;
const TURRET_HALF_W = 28;
const TURRET_SPEED = 560;
const FIRE_COOLDOWN = 0.135;
const MAX_PROJECTILES = 5;
const PROJECTILE_SPEED = 1260;
const PROJECTILE_RADIUS = 5.5;
const INVULN_DURATION = 1.9;
const CLEAR_DELAY = 0.45;

function closestDistSqToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    const ex = px - x1;
    const ey = py - y1;
    return ex * ex + ey * ey;
  }
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  const ex = px - cx;
  const ey = py - cy;
  return ex * ex + ey * ey;
}

function createLevelBalls(level: LevelConfig, nextId: () => number): Ball[] {
  return level.spawns.map((spawn) => {
    const spec = TIER_SPECS[spawn.tier];
    const playableW = ARENA_WIDTH - WALL_PAD * 2 - spec.radius * 2;
    const x = WALL_PAD + spec.radius + spawn.xRatio * playableW;
    const y = CEILING_Y + spec.radius + spawn.yRatio * (FLOOR_Y - CEILING_Y - spec.radius * 2);
    const vx = spawn.dir * spec.splitVx * level.speedMultiplier;
    return {
      id: nextId(),
      tier: spawn.tier,
      x,
      y,
      vx,
      vy: 0,
      radius: spec.radius,
      squash: 0,
      hitFlash: 0,
      rotation: 0,
      spin: spawn.dir * 0.9,
    };
  });
}

function createAttractBalls(): Ball[] {
  const defs: Array<{ tier: BallTier; x: number; y: number; vx: number }> = [
    { tier: 3, x: 250, y: 210, vx: 92 },
    { tier: 2, x: 930, y: 240, vx: -115 },
    { tier: 1, x: 460, y: 310, vx: -135 },
    { tier: 0, x: 760, y: 360, vx: 155 },
  ];
  return defs.map((d, i) => ({
    id: i + 1,
    tier: d.tier,
    x: d.x,
    y: d.y,
    vx: d.vx,
    vy: -120 * (i % 2 === 0 ? 1 : 0.4),
    radius: TIER_SPECS[d.tier].radius,
    squash: 0,
    hitFlash: 0,
    rotation: 0,
    spin: d.vx > 0 ? 0.65 : -0.65,
  }));
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  gameState,
  levelIndex,
  sessionToken,
  startingScore,
  startingLives,
  touchInputRef,
  onHudUpdate,
  onBallHit,
  onPowerUpCollected,
  onLevelCleared,
  onRunEnded,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const backdropImgRef = useRef<HTMLImageElement | null>(null);
  const backdropLoadedRef = useRef<boolean>(false);

  // Keep latest callbacks/props accessible inside RAF loop without rebinding canvas
  const statePropRef = useRef(gameState);
  statePropRef.current = gameState;
  const callbacksRef = useRef({
    onHudUpdate,
    onBallHit,
    onPowerUpCollected,
    onLevelCleared,
    onRunEnded,
  });
  callbacksRef.current = {
    onHudUpdate,
    onBallHit,
    onPowerUpCollected,
    onLevelCleared,
    onRunEnded,
  };

  // Mutable simulation state (zero per-frame React re-renders)
  const simRef = useRef({
    idCounter: 100,
    level: LEVELS[0],
    balls: createAttractBalls(),
    attractBalls: createAttractBalls(),
    projectiles: [] as Projectile[],
    powerUps: [] as PowerUp[],
    particles: [] as Particle[],
    floatingScores: [] as FloatingScore[],
    ambientPowerUpTimer: 6.5,
    scoreMultiplierTimer: 0,
    rapidFireTimer: 0,
    shieldTimer: 0,
    playerX: ARENA_WIDTH / 2,
    aimAngle: -Math.PI / 2, // Straight up
    pointerX: ARENA_WIDTH / 2,
    pointerY: ARENA_HEIGHT * 0.35,
    pointerActive: false,
    pointerDown: false,
    queuedPointerShot: false,
    queuedKeyShot: false,
    keyboardSteeringTimer: 0,
    recoil: 0,
    fireCooldown: 0,
    invulnTimer: 0,
    shakeTime: 0,
    shakeMagnitude: 0,
    score: 0,
    levelBaseScore: 0,
    lives: MAX_LIVES,
    timeLeft: LEVELS[0].timeLimit,
    lastWarningSecond: 6,
    comboStreak: 0,
    maxStreakInLevel: 0,
    shotsFired: 0,
    shotsHit: 0,
    splitsInLevel: 0,
    poppedInLevel: 0,
    tookDamage: false,
    clearingTimer: -1,
    finished: false,
    keys: {
      left: false,
      right: false,
      fire: false,
    },
    hudAccum: 0,
    reducedMotion: false,
  });

  // Load architectural court backdrop image once
  useEffect(() => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      backdropImgRef.current = img;
      backdropLoadedRef.current = true;
    };
    img.onerror = () => {
      backdropLoadedRef.current = false;
    };
    img.src = courtBackdropUrl;

    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq) {
      simRef.current.reducedMotion = mq.matches;
      const listener = (e: MediaQueryListEvent) => {
        simRef.current.reducedMotion = e.matches;
      };
      mq.addEventListener('change', listener);
      return () => mq.removeEventListener('change', listener);
    }
  }, []);

  // Re-initialize level entities whenever sessionToken or levelIndex changes
  useEffect(() => {
    const level = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, levelIndex))];
    const s = simRef.current;
    const nextId = () => {
      s.idCounter += 1;
      return s.idCounter;
    };

    s.level = level;
    s.balls = createLevelBalls(level, nextId);
    s.projectiles = [];
    s.powerUps = [];
    s.particles = [];
    s.floatingScores = [];
    s.ambientPowerUpTimer = 5.5 + Math.random() * 3.0;
    s.scoreMultiplierTimer = 0;
    s.rapidFireTimer = 0;
    s.shieldTimer = 0;
    s.playerX = ARENA_WIDTH / 2;
    s.aimAngle = -Math.PI / 2;
    s.recoil = 0;
    s.fireCooldown = 0;
    s.invulnTimer = 0.6; // Gentle spawn grace
    s.shakeTime = 0;
    s.shakeMagnitude = 0;
    s.score = startingScore;
    s.levelBaseScore = 0;
    s.lives = startingLives;
    s.timeLeft = level.timeLimit;
    s.lastWarningSecond = 6;
    s.comboStreak = 0;
    s.maxStreakInLevel = 0;
    s.shotsFired = 0;
    s.shotsHit = 0;
    s.splitsInLevel = 0;
    s.poppedInLevel = 0;
    s.tookDamage = false;
    s.clearingTimer = -1;
    s.finished = false;
    s.pointerDown = false;
    s.queuedPointerShot = false;
    s.queuedKeyShot = false;
    s.hudAccum = 0;

    callbacksRef.current.onHudUpdate({
      levelId: level.id,
      score: s.score,
      timeLeft: s.timeLeft,
      timeLimit: level.timeLimit,
      lives: s.lives,
      maxLives: MAX_LIVES,
      ballsRemaining: s.balls.length,
      comboStreak: 0,
      comboMultiplier: 1,
      shotsFired: 0,
      shotsHit: 0,
      activePowerUps: {
        scoreMultiplierLeft: 0,
        rapidFireLeft: 0,
        shieldLeft: 0,
      },
    });
  }, [levelIndex, sessionToken, startingScore, startingLives]);

  // Clear held keys when leaving PLAYING state so turret never sticks
  useEffect(() => {
    if (gameState !== 'PLAYING') {
      simRef.current.keys.left = false;
      simRef.current.keys.right = false;
      simRef.current.keys.fire = false;
      simRef.current.pointerDown = false;
      simRef.current.queuedPointerShot = false;
      simRef.current.queuedKeyShot = false;
    }
  }, [gameState]);

  // Keyboard listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (statePropRef.current !== 'PLAYING') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const s = simRef.current;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        s.keys.left = true;
        s.keyboardSteeringTimer = 1.4;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        s.keys.right = true;
        s.keyboardSteeringTimer = 1.4;
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        s.keys.fire = true;
        if (!e.repeat) s.queuedKeyShot = true;
        s.keyboardSteeringTimer = 1.4;
        // Aim straight up when firing via keyboard
        s.aimAngle = -Math.PI / 2;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const s = simRef.current;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        s.keys.left = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        s.keys.right = false;
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        s.keys.fire = false;
      }
    };

    const onBlur = () => {
      simRef.current.keys.left = false;
      simRef.current.keys.right = false;
      simRef.current.keys.fire = false;
      simRef.current.pointerDown = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Main animation + physics loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const syncCanvasDpr = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    syncCanvasDpr();
    const ro = new ResizeObserver(syncCanvasDpr);
    ro.observe(canvas);

    const pushHud = () => {
      const s = simRef.current;
      const comboMult = getComboMultiplier(s.comboStreak);
      const totalMult = comboMult * (s.scoreMultiplierTimer > 0 ? 2 : 1);
      callbacksRef.current.onHudUpdate({
        levelId: s.level.id,
        score: s.score,
        timeLeft: Math.max(0, s.timeLeft),
        timeLimit: s.level.timeLimit,
        lives: s.lives,
        maxLives: MAX_LIVES,
        ballsRemaining: s.balls.length,
        comboStreak: s.comboStreak,
        comboMultiplier: totalMult,
        shotsFired: s.shotsFired,
        shotsHit: s.shotsHit,
        activePowerUps: {
          scoreMultiplierLeft: Math.max(0, s.scoreMultiplierTimer),
          rapidFireLeft: Math.max(0, s.rapidFireTimer),
          shieldLeft: Math.max(0, s.shieldTimer),
        },
      });
    };

    const spawnBurst = (x: number, y: number, color: string, rim: string, count: number, ringMax: number) => {
      const s = simRef.current;
      s.particles.push({
        x,
        y,
        vx: 0,
        vy: 0,
        radius: 8,
        color: rim,
        alpha: 0.9,
        life: 0,
        maxLife: 0.28,
        isRing: true,
        ringMaxRadius: ringMax,
      });
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 110 + Math.random() * 240;
        s.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          radius: 2.5 + Math.random() * 3.8,
          color: i % 3 === 0 ? '#ffffff' : color,
          alpha: 1,
          life: 0,
          maxLife: 0.28 + Math.random() * 0.24,
        });
      }
    };

    const pickRandomPowerUpType = (): PowerUpType => {
      const s = simRef.current;
      const weights: Array<{ type: PowerUpType; w: number }> = [
        { type: 'extra_time', w: s.timeLeft <= 15 ? 38 : 26 },
        { type: 'score_multiplier', w: 28 },
        { type: 'rapid_fire', w: 26 },
        { type: 'shield', w: s.shieldTimer > 6 ? 8 : 20 },
      ];
      const total = weights.reduce((acc, item) => acc + item.w, 0);
      let roll = Math.random() * total;
      for (const item of weights) {
        roll -= item.w;
        if (roll <= 0) return item.type;
      }
      return 'score_multiplier';
    };

    const spawnPowerUpAt = (x: number, y: number) => {
      const s = simRef.current;
      if (s.powerUps.length >= 2) return;
      const radius = 21;
      const safeX = Math.max(WALL_PAD + radius + 16, Math.min(ARENA_WIDTH - WALL_PAD - radius - 16, x));
      const safeY = Math.max(CEILING_Y + radius + 12, Math.min(FLOOR_Y - radius - 36, y));
      s.idCounter += 1;
      s.powerUps.push({
        id: s.idCounter,
        type: pickRandomPowerUpType(),
        x: safeX,
        y: safeY,
        vy: 96,
        baseX: safeX,
        swayPhase: Math.random() * Math.PI * 2,
        radius,
        onFloor: false,
        life: 0,
        maxLife: 10.5,
      });
    };

    const activatePowerUp = (pu: PowerUp, via: 'shoot' | 'touch') => {
      const s = simRef.current;
      const spec = POWERUP_SPECS[pu.type];
      const timeLeftBefore = s.timeLeft;
      const bonusPts = via === 'shoot' ? 50 : 25;

      s.score += bonusPts;
      s.levelBaseScore += bonusPts;

      if (pu.type === 'extra_time') {
        s.timeLeft += EXTRA_TIME_SECONDS;
        if (s.timeLeft > 5) {
          s.lastWarningSecond = 6;
        }
      } else if (pu.type === 'score_multiplier') {
        s.scoreMultiplierTimer = SCORE_MULTIPLIER_DURATION;
      } else if (pu.type === 'rapid_fire') {
        s.rapidFireTimer = RAPID_FIRE_DURATION;
      } else if (pu.type === 'shield') {
        s.shieldTimer = SHIELD_DURATION;
      }

      spawnBurst(pu.x, pu.y, spec.color, spec.highlight, 14, 48);
      s.floatingScores.push({
        x: pu.x,
        y: pu.y - 16,
        text: spec.label,
        subtext: `+${bonusPts} pts`,
        color: spec.highlight,
        life: 0,
        maxLife: 1.0,
      });

      soundEngine.powerUp(pu.type);
      callbacksRef.current.onPowerUpCollected({
        type: pu.type,
        timeLeftBefore,
        collectedBy: via,
      });
    };

    const tryFire = (usePointerAngle: boolean) => {
      const s = simRef.current;
      const maxProj = s.rapidFireTimer > 0 ? 9 : MAX_PROJECTILES;
      const cooldown = s.rapidFireTimer > 0 ? FIRE_COOLDOWN * 0.5 : FIRE_COOLDOWN;
      if (s.fireCooldown > 0 || s.projectiles.length >= maxProj || s.clearingTimer >= 0) {
        return;
      }

      let angle = -Math.PI / 2;
      if (usePointerAngle && s.pointerActive) {
        const dx = s.pointerX - s.playerX;
        const dy = Math.min(-48, s.pointerY - (TURRET_Y - 22));
        angle = Math.atan2(dy, dx);
        // Clamp angle so darts always fire upward in a generous 136-degree cone
        const minA = -Math.PI + 0.36;
        const maxA = -0.36;
        angle = Math.max(minA, Math.min(maxA, angle));
      }

      s.aimAngle = angle;
      const muzzleDist = 30;
      const mx = s.playerX + Math.cos(angle) * muzzleDist;
      const my = TURRET_Y - 20 + Math.sin(angle) * muzzleDist;

      s.idCounter += 1;
      s.projectiles.push({
        id: s.idCounter,
        x: mx,
        y: my,
        prevX: s.playerX,
        prevY: TURRET_Y - 20,
        vx: Math.cos(angle) * PROJECTILE_SPEED,
        vy: Math.sin(angle) * PROJECTILE_SPEED,
        life: 0,
      });

      s.fireCooldown = cooldown;
      s.recoil = 1;
      s.shotsFired += 1;
      soundEngine.shoot();
      pushHud();
    };

    const stepBallsPhysics = (balls: Ball[], dt: number, playAudio: boolean, speedMult: number) => {
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        const spec = TIER_SPECS[b.tier];

        b.vy += GRAVITY * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rotation += b.spin * dt;

        if (b.squash > 0) b.squash = Math.max(0, b.squash - dt * 5.2);
        if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 6);

        // Left / right walls
        const minX = WALL_PAD + b.radius;
        const maxX = ARENA_WIDTH - WALL_PAD - b.radius;
        if (b.x < minX) {
          b.x = minX;
          b.vx = Math.abs(b.vx);
          b.spin = Math.abs(b.spin);
        } else if (b.x > maxX) {
          b.x = maxX;
          b.vx = -Math.abs(b.vx);
          b.spin = -Math.abs(b.spin);
        }

        // Ceiling
        const minY = CEILING_Y + b.radius;
        if (b.y < minY) {
          b.y = minY;
          if (b.vy < 0) b.vy = Math.abs(b.vy) * 0.72;
        }

        // Floor (fixed arcade peak bounce height per tier for fair, predictable readability)
        const maxY = FLOOR_Y - b.radius;
        if (b.y >= maxY) {
          b.y = maxY;
          b.vy = -spec.bounceVy * (0.98 + (speedMult - 1) * 0.18);
          b.squash = 0.24;
          if (playAudio) soundEngine.bounce(b.tier);
        }
      }
    };

    const updateSimulation = (dt: number) => {
      const mode = statePropRef.current;
      const s = simRef.current;

      if (mode === 'TITLE_MENU') {
        if (!s.reducedMotion) {
          stepBallsPhysics(s.attractBalls, dt * 0.72, false, 1.0);
        }
        return;
      }

      if (mode !== 'PLAYING') {
        return;
      }

      if (s.finished) return;

      // Cooldowns & active power-up timers
      if (s.fireCooldown > 0) s.fireCooldown = Math.max(0, s.fireCooldown - dt);
      if (s.recoil > 0) s.recoil = Math.max(0, s.recoil - dt * 8.5);
      if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);
      if (s.shakeTime > 0) s.shakeTime = Math.max(0, s.shakeTime - dt);
      if (s.keyboardSteeringTimer > 0) {
        s.keyboardSteeringTimer = Math.max(0, s.keyboardSteeringTimer - dt);
      }
      if (s.scoreMultiplierTimer > 0) {
        s.scoreMultiplierTimer = Math.max(0, s.scoreMultiplierTimer - dt);
      }
      if (s.rapidFireTimer > 0) {
        s.rapidFireTimer = Math.max(0, s.rapidFireTimer - dt);
      }
      if (s.shieldTimer > 0) {
        s.shieldTimer = Math.max(0, s.shieldTimer - dt);
      }

      // Level clear brief celebration tail
      if (s.clearingTimer >= 0) {
        s.clearingTimer -= dt;
        updateParticlesAndPopups(dt);
        if (s.clearingTimer <= 0) {
          s.finished = true;
          callbacksRef.current.onLevelCleared({
            levelId: s.level.id,
            levelName: s.level.name,
            levelBaseScore: s.levelBaseScore,
            timeLeft: Math.max(0, s.timeLeft),
            timeLimit: s.level.timeLimit,
            shotsFired: s.shotsFired,
            shotsHit: s.shotsHit,
            maxStreak: s.maxStreakInLevel,
            splitsInLevel: s.splitsInLevel,
            poppedInLevel: s.poppedInLevel,
            tookDamage: s.tookDamage,
          });
        }
        return;
      }

      // Countdown timer
      s.timeLeft -= dt;
      const ceilSec = Math.ceil(s.timeLeft);
      if (ceilSec <= 5 && ceilSec >= 1 && ceilSec < s.lastWarningSecond) {
        s.lastWarningSecond = ceilSec;
        soundEngine.warningTick();
      }
      if (s.timeLeft <= 0) {
        s.timeLeft = 0;
        s.finished = true;
        soundEngine.gameOver();
        pushHud();
        callbacksRef.current.onRunEnded({
          reason: 'TIME_OUT',
          levelId: s.level.id,
          levelName: s.level.name,
          score: s.score,
          shotsFired: s.shotsFired,
          shotsHit: s.shotsHit,
          splitsInLevel: s.splitsInLevel,
          poppedInLevel: s.poppedInLevel,
          maxStreakInLevel: s.maxStreakInLevel,
        });
        return;
      }

      // Turret movement (keyboard, touch buttons, or smooth pointer follow)
      const touch = touchInputRef.current;
      const moveLeft = s.keys.left || Boolean(touch?.left);
      const moveRight = s.keys.right || Boolean(touch?.right);
      const minPx = WALL_PAD + TURRET_HALF_W + 6;
      const maxPx = ARENA_WIDTH - WALL_PAD - TURRET_HALF_W - 6;

      if (moveLeft && !moveRight) {
        s.playerX -= TURRET_SPEED * dt;
        s.keyboardSteeringTimer = 1.4;
      } else if (moveRight && !moveLeft) {
        s.playerX += TURRET_SPEED * dt;
        s.keyboardSteeringTimer = 1.4;
      } else if (s.pointerActive && s.keyboardSteeringTimer <= 0) {
        // Gentle lateral tracking toward pointer X so mouse-only play feels fluid
        const targetX = Math.max(minPx, Math.min(maxPx, s.pointerX));
        const diff = targetX - s.playerX;
        const maxStep = TURRET_SPEED * 0.92 * dt;
        if (Math.abs(diff) <= maxStep) {
          s.playerX = targetX;
        } else {
          s.playerX += Math.sign(diff) * maxStep;
        }
      }
      s.playerX = Math.max(minPx, Math.min(maxPx, s.playerX));

      // Update barrel aim angle smoothly
      if (s.pointerActive && s.keyboardSteeringTimer <= 0) {
        const dx = s.pointerX - s.playerX;
        const dy = Math.min(-48, s.pointerY - (TURRET_Y - 22));
        const raw = Math.atan2(dy, dx);
        s.aimAngle = Math.max(-Math.PI + 0.36, Math.min(-0.36, raw));
      } else {
        // Settle upright during keyboard play
        s.aimAngle += (-Math.PI / 2 - s.aimAngle) * Math.min(1, dt * 16);
      }

      // Shooting (supports held auto-fire AND buffered ultra-quick taps)
      if (s.queuedPointerShot || s.pointerDown) {
        s.queuedPointerShot = false;
        tryFire(true);
      } else if (s.queuedKeyShot || s.keys.fire || touch?.fire) {
        s.queuedKeyShot = false;
        tryFire(false);
      }

      // Balls physics
      stepBallsPhysics(s.balls, dt, true, s.level.speedMultiplier);

      // Ambient random power-up spawn timer
      s.ambientPowerUpTimer -= dt;
      if (s.ambientPowerUpTimer <= 0) {
        s.ambientPowerUpTimer = 8.5 + Math.random() * 4.0;
        if (s.powerUps.length === 0) {
          const rx = WALL_PAD + 90 + Math.random() * (ARENA_WIDTH - WALL_PAD * 2 - 180);
          spawnPowerUpAt(rx, CEILING_Y + 42);
        }
      }

      // Power-ups drift & floor collection by turret
      let discreteChange = false;
      for (let i = s.powerUps.length - 1; i >= 0; i--) {
        const pu = s.powerUps[i];
        pu.life += dt;
        if (pu.life >= pu.maxLife) {
          s.powerUps.splice(i, 1);
          continue;
        }

        if (!pu.onFloor) {
          pu.swayPhase += dt * 2.8;
          pu.y += pu.vy * dt;
          pu.x = Math.max(
            WALL_PAD + pu.radius + 8,
            Math.min(ARENA_WIDTH - WALL_PAD - pu.radius - 8, pu.baseX + Math.sin(pu.swayPhase) * 20),
          );
          if (pu.y >= FLOOR_Y - pu.radius - 2) {
            pu.y = FLOOR_Y - pu.radius - 2;
            pu.onFloor = true;
          }
        }

        // Turret touch collection
        const dx = pu.x - s.playerX;
        const dy = pu.y - (TURRET_Y - 16);
        const touchR = pu.radius + TURRET_HALF_W;
        if (dx * dx + dy * dy <= touchR * touchR) {
          s.powerUps.splice(i, 1);
          activatePowerUp(pu, 'touch');
          discreteChange = true;
        }
      }

      // Update projectiles & check swept circle collisions
      for (let pi = s.projectiles.length - 1; pi >= 0; pi--) {
        const p = s.projectiles[pi];
        p.prevX = p.x;
        p.prevY = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life += dt;

        // Out of bounds -> missed shot resets combo streak
        if (
          p.y < CEILING_Y - 8 ||
          p.x < WALL_PAD - 8 ||
          p.x > ARENA_WIDTH - WALL_PAD + 8 ||
          p.life > 2.2
        ) {
          s.projectiles.splice(pi, 1);
          if (s.comboStreak > 0) {
            s.comboStreak = 0;
            discreteChange = true;
          }
          continue;
        }

        // Check projectile vs falling/resting power-ups (shooting collects without breaking streak)
        let hitPuIndex = -1;
        for (let pui = 0; pui < s.powerUps.length; pui++) {
          const pu = s.powerUps[pui];
          const hitR = pu.radius + PROJECTILE_RADIUS + 2;
          const dSq = closestDistSqToSegment(pu.x, pu.y, p.prevX, p.prevY, p.x, p.y);
          if (dSq <= hitR * hitR) {
            hitPuIndex = pui;
            break;
          }
        }
        if (hitPuIndex !== -1) {
          const collectedPu = s.powerUps[hitPuIndex];
          s.powerUps.splice(hitPuIndex, 1);
          s.projectiles.splice(pi, 1);
          s.shotsHit += 1;
          activatePowerUp(collectedPu, 'shoot');
          discreteChange = true;
          continue;
        }

        // Find earliest/closest colliding ball
        let hitBallIndex = -1;
        let closestDist = Infinity;
        for (let bi = 0; bi < s.balls.length; bi++) {
          const b = s.balls[bi];
          const hitR = b.radius + PROJECTILE_RADIUS;
          const dSq = closestDistSqToSegment(b.x, b.y, p.prevX, p.prevY, p.x, p.y);
          if (dSq <= hitR * hitR && dSq < closestDist) {
            closestDist = dSq;
            hitBallIndex = bi;
          }
        }

        if (hitBallIndex !== -1) {
          const hitBall = s.balls[hitBallIndex];
          const spec = TIER_SPECS[hitBall.tier];

          // Remove projectile & hit ball
          s.projectiles.splice(pi, 1);
          s.balls.splice(hitBallIndex, 1);

          s.shotsHit += 1;
          s.comboStreak += 1;
          if (s.comboStreak > s.maxStreakInLevel) {
            s.maxStreakInLevel = s.comboStreak;
          }

          const comboMult = getComboMultiplier(s.comboStreak);
          const bonusMult = s.scoreMultiplierTimer > 0 ? 2 : 1;
          const mult = comboMult * bonusMult;
          const earned = spec.points * mult;
          s.score += earned;
          s.levelBaseScore += earned;

          const didSplit = hitBall.tier > 0;
          if (didSplit) {
            s.splitsInLevel += 1;
            const childTier = (hitBall.tier - 1) as BallTier;
            const childSpec = TIER_SPECS[childTier];
            const sep = childSpec.radius * 0.62;
            const nearFloor = hitBall.y > FLOOR_Y - 125;
            const popVy = nearFloor
              ? -childSpec.bounceVy * 0.8
              : -Math.max(childSpec.splitPopVy, Math.min(childSpec.bounceVy * 0.72, 340));
            const horiz = childSpec.splitVx * s.level.speedMultiplier;

            const leftX = Math.max(WALL_PAD + childSpec.radius, hitBall.x - sep);
            const rightX = Math.min(ARENA_WIDTH - WALL_PAD - childSpec.radius, hitBall.x + sep);
            const safeY = Math.max(CEILING_Y + childSpec.radius + 2, hitBall.y - 4);

            s.idCounter += 1;
            const leftBall: Ball = {
              id: s.idCounter,
              tier: childTier,
              x: leftX,
              y: safeY,
              vx: -horiz,
              vy: popVy,
              radius: childSpec.radius,
              squash: 0,
              hitFlash: 0.7,
              rotation: 0,
              spin: -1.35,
            };
            s.idCounter += 1;
            const rightBall: Ball = {
              id: s.idCounter,
              tier: childTier,
              x: rightX,
              y: safeY,
              vx: horiz,
              vy: popVy,
              radius: childSpec.radius,
              squash: 0,
              hitFlash: 0.7,
              rotation: 0,
              spin: 1.35,
            };
            s.balls.push(leftBall, rightBall);

            spawnBurst(hitBall.x, hitBall.y, spec.fill, spec.rim, 12, spec.radius * 1.65);
          } else {
            s.poppedInLevel += 1;
            spawnBurst(hitBall.x, hitBall.y, spec.fill, '#ffffff', 16, spec.radius * 2.7);
          }

          // Random chance to drop a power-up from the hit ball
          if (s.balls.length > 0 && Math.random() < 0.2) {
            spawnPowerUpAt(hitBall.x, hitBall.y);
          }

          s.floatingScores.push({
            x: hitBall.x,
            y: hitBall.y - hitBall.radius * 0.35,
            text: `+${earned}`,
            subtext: mult > 1 ? `×${mult}` : didSplit ? undefined : 'Eliminada',
            color: bonusMult > 1 ? '#fde68a' : spec.highlight,
            life: 0,
            maxLife: 0.72,
          });

          if (!s.reducedMotion) {
            s.shakeTime = didSplit ? 0.08 : 0.11;
            s.shakeMagnitude = didSplit ? 2.5 : 4;
          }

          soundEngine.split(hitBall.tier, comboMult);
          callbacksRef.current.onBallHit({
            didSplit,
            tier: hitBall.tier,
            pointsEarned: earned,
            totalScore: s.score,
            streak: s.comboStreak,
            multiplier: mult,
          });

          discreteChange = true;

          // Check level completion
          if (s.balls.length === 0) {
            s.clearingTimer = CLEAR_DELAY;
            s.projectiles = [];
            s.powerUps = [];
            soundEngine.levelClear();
            pushHud();
            return;
          }
        }
      }

      // Ball vs turret player collision (shield absorbs 1 impact cleanly)
      if (s.invulnTimer <= 0) {
        const playerCenterX = s.playerX;
        const playerCenterY = TURRET_Y - 17;
        const playerHitR = 17; // Forgiving arcade core hitbox

        for (let i = 0; i < s.balls.length; i++) {
          const b = s.balls[i];
          const dx = b.x - playerCenterX;
          const dy = b.y - playerCenterY;
          const minDist = b.radius * 0.88 + playerHitR;
          if (dx * dx + dy * dy < minDist * minDist) {
            // Safely kick the ball away upward
            const spec = TIER_SPECS[b.tier];
            b.vy = -spec.bounceVy * 0.92;
            b.vx = (dx >= 0 ? 1 : -1) * Math.max(Math.abs(b.vx), spec.splitVx);
            b.y = Math.min(b.y, FLOOR_Y - b.radius - 28);

            if (s.shieldTimer > 0) {
              s.shieldTimer = 0;
              s.invulnTimer = 1.15;
              spawnBurst(playerCenterX, playerCenterY, '#38bdf8', '#e0f2fe', 16, 60);
              s.floatingScores.push({
                x: playerCenterX,
                y: playerCenterY - 28,
                text: 'Escudo roto',
                color: '#7dd3fc',
                life: 0,
                maxLife: 0.85,
              });
              if (!s.reducedMotion) {
                s.shakeTime = 0.14;
                s.shakeMagnitude = 4.5;
              }
              soundEngine.shieldBreak();
              discreteChange = true;
              break;
            }

            s.lives -= 1;
            s.tookDamage = true;
            s.comboStreak = 0;
            s.invulnTimer = INVULN_DURATION;

            spawnBurst(playerCenterX, playerCenterY, '#e5484d', '#fda4af', 18, 64);
            if (!s.reducedMotion) {
              s.shakeTime = 0.22;
              s.shakeMagnitude = 7;
            }
            soundEngine.hurt();
            discreteChange = true;

            if (s.lives <= 0) {
              s.lives = 0;
              s.finished = true;
              soundEngine.gameOver();
              pushHud();
              callbacksRef.current.onRunEnded({
                reason: 'NO_LIVES',
                levelId: s.level.id,
                levelName: s.level.name,
                score: s.score,
                shotsFired: s.shotsFired,
                shotsHit: s.shotsHit,
                splitsInLevel: s.splitsInLevel,
                poppedInLevel: s.poppedInLevel,
                maxStreakInLevel: s.maxStreakInLevel,
              });
              return;
            }
            break;
          }
        }
      }

      updateParticlesAndPopups(dt);

      // Throttled HUD updates (~20Hz) or immediate on discrete change
      s.hudAccum += dt;
      if (discreteChange || s.hudAccum >= 0.05) {
        s.hudAccum = 0;
        pushHud();
      }
    };

    const updateParticlesAndPopups = (dt: number) => {
      const s = simRef.current;
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          s.particles.splice(i, 1);
          continue;
        }
        const progress = pt.life / pt.maxLife;
        if (pt.isRing && pt.ringMaxRadius) {
          pt.radius = 8 + (pt.ringMaxRadius - 8) * (1 - Math.pow(1 - progress, 3));
          pt.alpha = (1 - progress) * 0.85;
        } else {
          pt.vy += 460 * dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.alpha = 1 - progress;
        }
      }

      for (let i = s.floatingScores.length - 1; i >= 0; i--) {
        const fs = s.floatingScores[i];
        fs.life += dt;
        fs.y -= 48 * dt;
        if (fs.life >= fs.maxLife) {
          s.floatingScores.splice(i, 1);
        }
      }
    };

    const drawBall = (b: Ball) => {
      const spec = TIER_SPECS[b.tier];
      const scaleX = 1 + b.squash * 0.42;
      const scaleY = 1 - b.squash * 0.3;

      // Soft contact shadow on court floor scaled by ball height
      const heightRatio = Math.max(0, Math.min(1, (FLOOR_Y - b.radius - b.y) / 420));
      const shadowW = b.radius * (1.05 - heightRatio * 0.45);
      const shadowAlpha = 0.38 * (1 - heightRatio * 0.65);
      ctx.save();
      ctx.fillStyle = `rgba(3, 8, 16, ${shadowAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(b.x, FLOOR_Y + 3, shadowW, Math.max(3, shadowW * 0.19), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Sphere body with squash-and-stretch anchored near floor contact
      ctx.save();
      ctx.translate(b.x, b.y + b.radius * (1 - scaleY));
      ctx.scale(scaleX, scaleY);

      const grad = ctx.createRadialGradient(
        -b.radius * 0.34,
        -b.radius * 0.36,
        b.radius * 0.1,
        0,
        0,
        b.radius * 1.05,
      );
      grad.addColorStop(0, spec.highlight);
      grad.addColorStop(0.36, spec.fill);
      grad.addColorStop(1, spec.fillDark);

      ctx.beginPath();
      ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle luminous crisp rim
      ctx.lineWidth = Math.max(1.5, b.radius * 0.055);
      ctx.strokeStyle = b.hitFlash > 0.1 ? '#ffffff' : spec.rim;
      ctx.globalAlpha = b.hitFlash > 0.1 ? 0.95 : 0.62;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Subtle matte specular sheen
      ctx.save();
      ctx.translate(-b.radius * 0.28, -b.radius * 0.36);
      ctx.rotate(-0.45);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 0, b.radius * 0.26, b.radius * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Diegetic remaining-division pips (clear horizontal alignment, readable for all color vision)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      if (b.tier === 3) {
        const pipR = 3.8;
        const gap = 12;
        for (const offset of [-gap, 0, gap]) {
          ctx.beginPath();
          ctx.arc(offset, 3, pipR, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (b.tier === 2) {
        const pipR = 3.4;
        const gap = 7;
        for (const offset of [-gap, gap]) {
          ctx.beginPath();
          ctx.arc(offset, 2.5, pipR, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (b.tier === 1) {
        ctx.beginPath();
        ctx.arc(0, 2, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Tier 0: final fragment before disappearing — hollow crisp target ring
        ctx.beginPath();
        ctx.arc(0, 0, b.radius * 0.36, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      if (b.hitFlash > 0.05) {
        ctx.beginPath();
        ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${(b.hitFlash * 0.35).toFixed(3)})`;
        ctx.fill();
      }

      ctx.restore();
    };

    const drawPowerUp = (pu: PowerUp) => {
      const spec = POWERUP_SPECS[pu.type];
      const remaining = Math.max(0, pu.maxLife - pu.life);
      const blinkOut = remaining < 2.2 && Math.floor(remaining * 10) % 2 === 0;
      const pulse = 1 + Math.sin(pu.life * 5.2) * 0.06;

      ctx.save();
      ctx.globalAlpha = blinkOut ? 0.38 : 1;

      // Soft floor shadow
      const heightRatio = Math.max(0, Math.min(1, (FLOOR_Y - pu.radius - pu.y) / 380));
      ctx.fillStyle = `rgba(2, 6, 12, ${(0.34 * (1 - heightRatio * 0.65)).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(pu.x, FLOOR_Y + 3, pu.radius * 0.85, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(pu.x, pu.y);
      ctx.scale(pulse, pulse);

      // Outer lifetime countdown ring
      const lifeRatio = remaining / pu.maxLife;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, pu.radius + 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = spec.highlight;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        pu.radius + 4,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * lifeRatio,
      );
      ctx.stroke();

      // Token body
      const grad = ctx.createRadialGradient(-6, -7, 3, 0, 0, pu.radius);
      grad.addColorStop(0, spec.highlight);
      grad.addColorStop(0.38, spec.color);
      grad.addColorStop(1, spec.colorDark);

      ctx.beginPath();
      ctx.arc(0, 0, pu.radius, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.lineWidth = 1.6;
      ctx.strokeStyle = spec.highlight;
      ctx.stroke();

      // Distinct vector symbol inside token (non-hue-only identification)
      ctx.strokeStyle = '#09121d';
      ctx.fillStyle = '#09121d';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (pu.type === 'extra_time') {
        // Clock circle + hands
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0.5, 9.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, 0.5);
        ctx.lineTo(0, -4.5);
        ctx.moveTo(0, 0.5);
        ctx.lineTo(4.2, 2.5);
        ctx.stroke();
      } else if (pu.type === 'score_multiplier') {
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('×2', 0, 1);
      } else if (pu.type === 'rapid_fire') {
        // Double upward chevrons
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-6, 5);
        ctx.lineTo(0, -1);
        ctx.lineTo(6, 5);
        ctx.moveTo(-6, -1);
        ctx.lineTo(0, -7);
        ctx.lineTo(6, -1);
        ctx.stroke();
      } else if (pu.type === 'shield') {
        // Shield crest
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -8.5);
        ctx.lineTo(7.5, -5.5);
        ctx.lineTo(7, 1.5);
        ctx.quadraticCurveTo(6.5, 7, 0, 10);
        ctx.quadraticCurveTo(-6.5, 7, -7, 1.5);
        ctx.lineTo(-7.5, -5.5);
        ctx.closePath();
        ctx.stroke();
      }

      // Crisp short tag underneath so meaning is instant
      ctx.font = '700 10px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(6, 12, 20, 0.78)';
      ctx.fillText(spec.shortLabel, 0.8, pu.radius + 9);
      ctx.fillStyle = spec.highlight;
      ctx.fillText(spec.shortLabel, 0, pu.radius + 8);

      ctx.restore();
    };

    const drawTurret = (s: typeof simRef.current) => {
      const blink = s.invulnTimer > 0 && Math.floor(s.invulnTimer * 14) % 2 === 0;
      const x = s.playerX;
      const y = TURRET_Y;

      // Subtle dashed sightline when playing
      if (statePropRef.current === 'PLAYING' && s.clearingTimer < 0) {
        ctx.save();
        ctx.strokeStyle =
          s.rapidFireTimer > 0 ? 'rgba(251, 113, 133, 0.28)' : 'rgba(248, 250, 252, 0.16)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 9]);
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(s.aimAngle) * 34, y - 20 + Math.sin(s.aimAngle) * 34);
        ctx.lineTo(x + Math.cos(s.aimAngle) * 190, y - 20 + Math.sin(s.aimAngle) * 190);
        ctx.stroke();
        ctx.restore();
      }

      // Active Score Multiplier aura along rail
      if (s.scoreMultiplierTimer > 0 && statePropRef.current === 'PLAYING') {
        ctx.save();
        ctx.fillStyle = 'rgba(251, 191, 36, 0.2)';
        ctx.beginPath();
        ctx.ellipse(x, y + 1, TURRET_HALF_W + 14, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = blink ? 0.42 : 1;

      // Protective Shield dome around turret
      if (s.shieldTimer > 0 && statePropRef.current === 'PLAYING') {
        const shieldBlink = s.shieldTimer < 2.2 && Math.floor(s.shieldTimer * 10) % 2 === 0;
        ctx.save();
        ctx.globalAlpha = shieldBlink ? 0.35 : 0.85;
        ctx.strokeStyle = '#38bdf8';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y - 14, 42, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Invulnerability ring indicator
      if (s.invulnTimer > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y - 16, 36, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Shadow under turret sled
      ctx.fillStyle = 'rgba(2, 6, 12, 0.52)';
      ctx.beginPath();
      ctx.ellipse(x, y + 4, TURRET_HALF_W + 6, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rotating barrel with recoil
      ctx.save();
      ctx.translate(x, y - 20);
      ctx.rotate(s.aimAngle + Math.PI / 2);
      const recoilOffset = s.recoil * 6;
      // Barrel sleeve
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.roundRect(-5.5, -31 + recoilOffset, 11, 27, 4);
      ctx.fill();
      // Amber firing tip accent
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(-6.5, -33 + recoilOffset, 13, 6.5, 2.5);
      ctx.fill();
      ctx.restore();

      // Turret dome
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y - 14, 15, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chassis rail sled
      const bodyGrad = ctx.createLinearGradient(x, y - 16, x, y + 2);
      bodyGrad.addColorStop(0, '#f1f5f9');
      bodyGrad.addColorStop(1, '#94a3b8');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(x - TURRET_HALF_W, y - 14, TURRET_HALF_W * 2, 14, [7, 7, 3, 3]);
      ctx.fill();

      // Center accent stripe
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(x - 8, y - 10, 16, 5, 2);
      ctx.fill();

      // Rail rollers
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(x - 18, y - 1, 4, 0, Math.PI * 2);
      ctx.arc(x + 18, y - 1, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawCourt = (s: typeof simRef.current) => {
      // Base rich architectural navy slate gradient (always present as resilient fallback)
      const bgGrad = ctx.createLinearGradient(0, 0, 0, ARENA_HEIGHT);
      bgGrad.addColorStop(0, '#0f1f33');
      bgGrad.addColorStop(0.65, '#0b1624');
      bgGrad.addColorStop(1, '#08101b');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

      // Generated architectural squash-court wall texture blended softly
      if (backdropLoadedRef.current && backdropImgRef.current) {
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.drawImage(backdropImgRef.current, 0, 0, ARENA_WIDTH, ARENA_HEIGHT);
        ctx.restore();

        // Subtle overhead radial clarity wash & edge vignette for crisp ball pop
        const vig = ctx.createRadialGradient(
          ARENA_WIDTH * 0.5,
          ARENA_HEIGHT * 0.34,
          120,
          ARENA_WIDTH * 0.5,
          ARENA_HEIGHT * 0.5,
          ARENA_WIDTH * 0.65,
        );
        vig.addColorStop(0, 'rgba(15, 31, 51, 0.08)');
        vig.addColorStop(1, 'rgba(6, 12, 20, 0.58)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
      }

      // Low-time urgency wall rim tint (paired with explicit HUD text cue)
      if (statePropRef.current === 'PLAYING' && s.timeLeft <= 5.5 && s.clearingTimer < 0) {
        const pulse = 0.5 + 0.5 * Math.sin(s.timeLeft * Math.PI * 2.5);
        ctx.save();
        ctx.strokeStyle = `rgba(229, 72, 77, ${(0.18 + pulse * 0.22).toFixed(3)})`;
        ctx.lineWidth = 6;
        ctx.strokeRect(
          WALL_PAD + 3,
          CEILING_Y + 3,
          ARENA_WIDTH - WALL_PAD * 2 - 6,
          FLOOR_Y - CEILING_Y - 6,
        );
        ctx.restore();
      }

      // Subtle architectural court reference lines (squash / handball geometry)
      ctx.save();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.065)';
      ctx.lineWidth = 1.25;

      // Inner court frame
      ctx.strokeRect(WALL_PAD, CEILING_Y, ARENA_WIDTH - WALL_PAD * 2, FLOOR_Y - CEILING_Y);

      // Horizontal service line (indicates medium bounce zone)
      const serviceY = FLOOR_Y - 255;
      ctx.beginPath();
      ctx.moveTo(WALL_PAD, serviceY);
      ctx.lineTo(ARENA_WIDTH - WALL_PAD, serviceY);
      ctx.stroke();

      // Center vertical court line & center mark
      ctx.beginPath();
      ctx.moveTo(ARENA_WIDTH / 2, CEILING_Y);
      ctx.lineTo(ARENA_WIDTH / 2, FLOOR_Y);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ARENA_WIDTH / 2, serviceY, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Court floor deck below FLOOR_Y
      const floorGrad = ctx.createLinearGradient(0, FLOOR_Y, 0, ARENA_HEIGHT);
      floorGrad.addColorStop(0, '#132133');
      floorGrad.addColorStop(1, '#09111b');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, FLOOR_Y, ARENA_WIDTH, ARENA_HEIGHT - FLOOR_Y);

      // Crisp chalk baseline rail
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.34)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(WALL_PAD, FLOOR_Y);
      ctx.lineTo(ARENA_WIDTH - WALL_PAD, FLOOR_Y);
      ctx.stroke();

      // Subtle mechanical rail groove marks
      ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
      for (let rx = WALL_PAD + 40; rx < ARENA_WIDTH - WALL_PAD - 20; rx += 80) {
        ctx.fillRect(rx - 1, FLOOR_Y + 12, 2, 8);
      }

      // Soft left/right side bumper trim
      ctx.fillStyle = 'rgba(248, 250, 252, 0.04)';
      ctx.fillRect(0, 0, WALL_PAD, FLOOR_Y);
      ctx.fillRect(ARENA_WIDTH - WALL_PAD, 0, WALL_PAD, FLOOR_Y);
    };

    const render = () => {
      const s = simRef.current;
      const scaleX = canvas.width / ARENA_WIDTH;
      const scaleY = canvas.height / ARENA_HEIGHT;

      ctx.save();
      ctx.scale(scaleX, scaleY);

      // Subtle micro screen-shake on impacts
      if (s.shakeTime > 0 && !s.reducedMotion) {
        const mag = s.shakeMagnitude * (s.shakeTime / 0.16);
        const sx = (Math.random() - 0.5) * mag * 2;
        const sy = (Math.random() - 0.5) * mag * 2;
        ctx.translate(sx, sy);
      }

      drawCourt(s);

      // Draw projectiles with crisp tapered luminous tails
      for (let i = 0; i < s.projectiles.length; i++) {
        const p = s.projectiles[i];
        const speed = Math.hypot(p.vx, p.vy) || 1;
        const tailLen = 38;
        const tx = p.x - (p.vx / speed) * tailLen;
        const ty = p.y - (p.vy / speed) * tailLen;

        const tailGrad = ctx.createLinearGradient(tx, ty, p.x, p.y);
        tailGrad.addColorStop(0, 'rgba(245, 158, 11, 0)');
        tailGrad.addColorStop(0.55, 'rgba(251, 191, 36, 0.65)');
        tailGrad.addColorStop(1, '#ffffff');

        ctx.strokeStyle = tailGrad;
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        // Dart tip core
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw balls (attract-mode on title screen, real level balls otherwise)
      const activeBalls = statePropRef.current === 'TITLE_MENU' ? s.attractBalls : s.balls;
      for (let i = 0; i < activeBalls.length; i++) {
        drawBall(activeBalls[i]);
      }

      // Draw active power-ups in the arena
      if (statePropRef.current !== 'TITLE_MENU') {
        for (let i = 0; i < s.powerUps.length; i++) {
          drawPowerUp(s.powerUps[i]);
        }
      }

      // Draw turret (shown subtly in title menu too for immediate visual affordance)
      drawTurret(s);

      // Draw crisp impact rings & burst particles
      for (let i = 0; i < s.particles.length; i++) {
        const pt = s.particles[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.alpha);
        if (pt.isRing) {
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw floating tabular score popups
      for (let i = 0; i < s.floatingScores.length; i++) {
        const fs = s.floatingScores[i];
        const alpha = 1 - Math.pow(fs.life / fs.maxLife, 1.8);
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.font = '700 18px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(6, 12, 20, 0.65)';
        ctx.fillText(fs.text, fs.x + 1, fs.y + 1.5);
        ctx.fillStyle = fs.color;
        ctx.fillText(fs.text, fs.x, fs.y);
        if (fs.subtext) {
          ctx.font = '600 11px "DM Sans", sans-serif';
          ctx.fillStyle = '#fde68a';
          ctx.fillText(fs.subtext, fs.x, fs.y - 16);
        }
        ctx.restore();
      }

      // Subtle custom crosshair when playing with mouse pointer
      if (
        statePropRef.current === 'PLAYING' &&
        s.pointerActive &&
        s.keyboardSteeringTimer <= 0 &&
        s.clearingTimer < 0
      ) {
        const cx = s.pointerX;
        const cy = Math.min(FLOOR_Y - 24, s.pointerY);
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - 15, cy);
        ctx.lineTo(cx - 6, cy);
        ctx.moveTo(cx + 6, cy);
        ctx.lineTo(cx + 15, cy);
        ctx.moveTo(cx, cy - 15);
        ctx.lineTo(cx, cy - 6);
        ctx.moveTo(cx, cy + 6);
        ctx.lineTo(cx, cy + 15);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const rawDt = (now - lastTs) / 1000;
      lastTs = now;
      const dt = Math.min(rawDt, 0.05); // Cap delta time to prevent physics spikes on tab switch

      updateSimulation(dt);
      render();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [touchInputRef]);

  // Coordinate mapping helper for mouse/touch pointers
  const updatePointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const x = ((e.clientX - rect.left) / rect.width) * ARENA_WIDTH;
    const y = ((e.clientY - rect.top) / rect.height) * ARENA_HEIGHT;
    simRef.current.pointerX = Math.max(WALL_PAD, Math.min(ARENA_WIDTH - WALL_PAD, x));
    simRef.current.pointerY = Math.max(CEILING_Y, Math.min(FLOOR_Y - 12, y));
    simRef.current.pointerActive = true;
    simRef.current.keyboardSteeringTimer = 0;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'PLAYING') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePointerPos(e);
    simRef.current.pointerDown = true;
    simRef.current.queuedPointerShot = true;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'PLAYING') return;
    updatePointerPos(e);
  };

  const handlePointerUp = () => {
    simRef.current.pointerDown = false;
  };

  const handlePointerLeave = () => {
    simRef.current.pointerDown = false;
    simRef.current.pointerActive = false;
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      aria-label="Cancha de juego Rebote"
      className={`block w-full h-full touch-none select-none ${
        gameState === 'PLAYING' ? 'cursor-crosshair' : 'cursor-default'
      }`}
    />
  );
};
