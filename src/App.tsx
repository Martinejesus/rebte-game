import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Heart,
  Pause,
  Play,
  Shield,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { ACHIEVEMENTS, getUnlockedCount } from './data/achievements';
import { LEVELS, MAX_LIVES } from './data/levels';
import {
  AchievementId,
  GameOverSummary,
  GameState,
  HudSnapshot,
  LevelSummary,
  PlayerProgress,
  ViewTab,
} from './types/game';
import { soundEngine } from './utils/audio';
import { clearProgress, loadProgress, saveProgress } from './utils/storage';
import { AchievementsView } from './components/AchievementsView';
import { AchievementToast } from './components/AchievementToast';
import { ArenaOverlays } from './components/ArenaOverlays';
import {
  BallHitEvent,
  GameCanvas,
  LevelClearedEvent,
  PowerUpCollectedEvent,
  RunEndedEvent,
  TouchInputState,
} from './components/GameCanvas';
import { LevelsView } from './components/LevelsView';
import { RulesView } from './components/RulesView';

const TIME_BONUS_PER_SEC = 120;
const NO_DAMAGE_BONUS = 500;

function formatTimer(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped - Math.floor(clamped)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function App() {
  const [activeTab, setActiveTab] = useState<ViewTab>('play');
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [levelIndex, setLevelIndex] = useState<number>(0);
  const [sessionToken, setSessionToken] = useState<number>(1);
  const [startingScore, setStartingScore] = useState<number>(0);
  const [startingLives, setStartingLives] = useState<number>(MAX_LIVES);
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());

  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const progressRef = useRef<PlayerProgress>(progress);
  progressRef.current = progress;

  const [hud, setHud] = useState<HudSnapshot>({
    levelId: LEVELS[0].id,
    score: 0,
    timeLeft: LEVELS[0].timeLimit,
    timeLimit: LEVELS[0].timeLimit,
    lives: MAX_LIVES,
    maxLives: MAX_LIVES,
    ballsRemaining: LEVELS[0].spawns.length,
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

  const [levelSummary, setLevelSummary] = useState<LevelSummary | null>(null);
  const [gameOverSummary, setGameOverSummary] = useState<GameOverSummary | null>(null);
  const [toasts, setToasts] = useState<AchievementId[]>([]);

  // Per-run cumulative counters (kept in ref so callbacks stay crisp and leak-free)
  const runStatsRef = useRef({
    shotsFired: 0,
    shotsHit: 0,
    splits: 0,
    popped: 0,
    maxStreak: 0,
    levelsCleared: 0,
    unlockedInLevel: [] as AchievementId[],
    unlockedInRun: [] as AchievementId[],
    levelEntryScore: 0,
    levelEntryLives: MAX_LIVES,
    currentLives: MAX_LIVES,
    bestScoreAtRunStart: 0,
  });

  const toastTimersRef = useRef<Record<string, number>>({});
  const touchInputRef = useRef<TouchInputState>({ left: false, right: false, fire: false });

  const dismissToast = useCallback((id: AchievementId) => {
    setToasts((prev) => prev.filter((item) => item !== id));
    const timer = toastTimersRef.current[id];
    if (timer) {
      window.clearTimeout(timer);
      delete toastTimersRef.current[id];
    }
  }, []);

  const queueToast = useCallback(
    (id: AchievementId) => {
      setToasts((prev) => (prev.includes(id) ? prev : [...prev, id]));
      if (toastTimersRef.current[id]) {
        window.clearTimeout(toastTimersRef.current[id]);
      }
      toastTimersRef.current[id] = window.setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast],
  );

  useEffect(() => {
    return () => {
      Object.values(toastTimersRef.current).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const commitProgress = useCallback(
    (
      updater: (prev: PlayerProgress) => {
        next: PlayerProgress;
        unlocked: AchievementId[];
      },
    ): AchievementId[] => {
      const { next, unlocked } = updater(progressRef.current);
      progressRef.current = next;
      setProgress(next);
      saveProgress(next);

      if (unlocked.length > 0) {
        soundEngine.achievement();
        unlocked.forEach((id) => {
          if (!runStatsRef.current.unlockedInLevel.includes(id)) {
            runStatsRef.current.unlockedInLevel.push(id);
          }
          if (!runStatsRef.current.unlockedInRun.includes(id)) {
            runStatsRef.current.unlockedInRun.push(id);
          }
          queueToast(id);
        });
      }
      return unlocked;
    },
    [queueToast],
  );

  const handleToggleMute = useCallback(() => {
    const nowMuted = soundEngine.toggleMute();
    setMuted(nowMuted);
  }, []);

  const startFreshRunAtLevel = useCallback((targetIndex: number) => {
    const safeIdx = Math.max(0, Math.min(LEVELS.length - 1, targetIndex));
    runStatsRef.current = {
      shotsFired: 0,
      shotsHit: 0,
      splits: 0,
      popped: 0,
      maxStreak: 0,
      levelsCleared: 0,
      unlockedInLevel: [],
      unlockedInRun: [],
      levelEntryScore: 0,
      levelEntryLives: MAX_LIVES,
      currentLives: MAX_LIVES,
      bestScoreAtRunStart: progressRef.current.bestScore,
    };
    setLevelSummary(null);
    setGameOverSummary(null);
    setLevelIndex(safeIdx);
    setStartingScore(0);
    setStartingLives(MAX_LIVES);
    setSessionToken((t) => t + 1);
    setActiveTab('play');
    setGameState('PLAYING');
  }, []);

  const handleRetryCurrentLevel = useCallback(() => {
    const entryScore = runStatsRef.current.levelEntryScore;
    const restoredLives =
      gameState === 'GAME_OVER' ? MAX_LIVES : Math.max(1, runStatsRef.current.levelEntryLives);
    runStatsRef.current.unlockedInLevel = [];
    runStatsRef.current.currentLives = restoredLives;
    setLevelSummary(null);
    setGameOverSummary(null);
    setStartingScore(entryScore);
    setStartingLives(restoredLives);
    setSessionToken((t) => t + 1);
    setActiveTab('play');
    setGameState('PLAYING');
  }, [gameState]);

  const handleNextLevel = useCallback(() => {
    if (!levelSummary) return;

    if (levelSummary.isFinalLevel) {
      const rs = runStatsRef.current;
      const accuracy = rs.shotsFired > 0 ? Math.round((rs.shotsHit / rs.shotsFired) * 100) : 100;
      const finalScore = levelSummary.totalScoreAfterLevel;
      const isNewRecord = finalScore > rs.bestScoreAtRunStart;

      setGameOverSummary({
        reason: 'VICTORY',
        levelId: levelSummary.levelId,
        levelName: levelSummary.levelName,
        finalScore,
        isNewRecord,
        accuracy,
        totalSplitsInRun: rs.splits,
        totalPoppedInRun: rs.popped,
        maxStreakInRun: rs.maxStreak,
        levelsClearedInRun: rs.levelsCleared,
        newlyUnlocked: [...rs.unlockedInRun],
      });
      setGameState('VICTORY');
      return;
    }

    const nextIdx = levelIndex + 1;
    const carryScore = levelSummary.totalScoreAfterLevel;
    const carryLives = Math.max(1, runStatsRef.current.currentLives);

    runStatsRef.current.levelEntryScore = carryScore;
    runStatsRef.current.levelEntryLives = carryLives;
    runStatsRef.current.unlockedInLevel = [];

    setLevelSummary(null);
    setLevelIndex(nextIdx);
    setStartingScore(carryScore);
    setStartingLives(carryLives);
    setSessionToken((t) => t + 1);
    setGameState('PLAYING');
  }, [levelIndex, levelSummary]);

  const handleExitToMenu = useCallback(() => {
    setLevelSummary(null);
    setGameOverSummary(null);
    setGameState('TITLE_MENU');
    setActiveTab('play');
  }, []);

  const handleSwitchTab = useCallback(
    (tab: ViewTab) => {
      if (tab !== 'play' && gameState === 'PLAYING') {
        setGameState('PAUSED');
      }
      setActiveTab(tab);
    },
    [gameState],
  );

  // Global keyboard shortcuts (P / Escape pause, M mute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'KeyM') {
        handleToggleMute();
      } else if ((e.code === 'KeyP' || e.code === 'Escape') && activeTab === 'play') {
        if (gameState === 'PLAYING') {
          e.preventDefault();
          setGameState('PAUSED');
        } else if (gameState === 'PAUSED') {
          e.preventDefault();
          setGameState('PLAYING');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, gameState, handleToggleMute]);

  const handleHudUpdate = useCallback((snapshot: HudSnapshot) => {
    runStatsRef.current.currentLives = snapshot.lives;
    setHud(snapshot);
  }, []);

  const handleBallHit = useCallback(
    (ev: BallHitEvent) => {
      commitProgress((prev) => {
        const nowIso = new Date().toISOString();
        const unlockedMap = { ...prev.unlockedAchievements };
        const unlocked: AchievementId[] = [];
        const unlock = (id: AchievementId) => {
          if (!unlockedMap[id]) {
            unlockedMap[id] = nowIso;
            unlocked.push(id);
          }
        };

        const totalSplits = prev.totalSplits + (ev.didSplit ? 1 : 0);
        const totalPopped = prev.totalPopped + (ev.didSplit ? 0 : 1);
        const bestComboStreak = Math.max(prev.bestComboStreak, ev.streak);
        const bestScore = Math.max(prev.bestScore, ev.totalScore);

        if (totalSplits >= 1) unlock('first_split');
        if (totalPopped >= 1) unlock('full_dissolve');
        if (ev.streak >= 10) unlock('sharpshooter_streak');
        if (ev.multiplier >= 5 || ev.streak >= 12) unlock('combo_max');
        if (totalSplits >= 100) unlock('demolition_100');
        if (ev.totalScore >= 15000) unlock('high_scorer');

        return {
          next: {
            ...prev,
            bestScore,
            totalSplits,
            totalPopped,
            bestComboStreak,
            unlockedAchievements: unlockedMap,
          },
          unlocked,
        };
      });
    },
    [commitProgress],
  );

  const handlePowerUpCollected = useCallback(
    (ev: PowerUpCollectedEvent) => {
      commitProgress((prev) => {
        const nowIso = new Date().toISOString();
        const unlockedMap = { ...prev.unlockedAchievements };
        const unlocked: AchievementId[] = [];
        const unlock = (id: AchievementId) => {
          if (!unlockedMap[id]) {
            unlockedMap[id] = nowIso;
            unlocked.push(id);
          }
        };

        const totalPowerUpsCollected = prev.totalPowerUpsCollected + 1;
        if (totalPowerUpsCollected >= 5) unlock('power_collector');
        if (ev.type === 'extra_time' && ev.timeLeftBefore < 8) {
          unlock('clock_saver');
        }

        return {
          next: {
            ...prev,
            totalPowerUpsCollected,
            unlockedAchievements: unlockedMap,
          },
          unlocked,
        };
      });
    },
    [commitProgress],
  );

  const handleLevelCleared = useCallback(
    (ev: LevelClearedEvent) => {
      const timeBonus = Math.round(ev.timeLeft * TIME_BONUS_PER_SEC);
      const noDamageBonus = ev.tookDamage ? 0 : NO_DAMAGE_BONUS;
      const totalScoreAfterLevel =
        runStatsRef.current.levelEntryScore + ev.levelBaseScore + timeBonus + noDamageBonus;
      const accuracy = ev.shotsFired > 0 ? Math.round((ev.shotsHit / ev.shotsFired) * 100) : 100;

      // Accumulate run stats
      const rs = runStatsRef.current;
      rs.shotsFired += ev.shotsFired;
      rs.shotsHit += ev.shotsHit;
      rs.splits += ev.splitsInLevel;
      rs.popped += ev.poppedInLevel;
      rs.maxStreak = Math.max(rs.maxStreak, ev.maxStreak);
      rs.levelsCleared += 1;

      commitProgress((prev) => {
        const nowIso = new Date().toISOString();
        const unlockedMap = { ...prev.unlockedAchievements };
        const unlocked: AchievementId[] = [];
        const unlock = (id: AchievementId) => {
          if (!unlockedMap[id]) {
            unlockedMap[id] = nowIso;
            unlocked.push(id);
          }
        };

        const existingRec = prev.levelRecords[ev.levelId];
        const levelTotal = ev.levelBaseScore + timeBonus + noDamageBonus;
        const levelRecords = {
          ...prev.levelRecords,
          [ev.levelId]: {
            bestScore: Math.max(existingRec?.bestScore ?? 0, levelTotal),
            bestTimeLeft: Math.max(existingRec?.bestTimeLeft ?? 0, ev.timeLeft),
            bestAccuracy: Math.max(existingRec?.bestAccuracy ?? 0, accuracy),
            clears: (existingRec?.clears ?? 0) + 1,
          },
        };

        const highestUnlockedLevel = Math.min(
          LEVELS.length,
          Math.max(prev.highestUnlockedLevel, ev.levelId + 1),
        );
        const bestScore = Math.max(prev.bestScore, totalScoreAfterLevel);

        if (!ev.tookDamage) unlock('untouchable');
        if (accuracy >= 85 && ev.shotsHit > 0) unlock('precision_master');
        if (ev.timeLeft >= ev.timeLimit * 0.5) unlock('speed_runner');
        if (ev.timeLeft < 5) unlock('buzzer_beater');
        if (ev.levelId >= 4) unlock('halfway_champion');
        if (totalScoreAfterLevel >= 15000) unlock('high_scorer');
        if (Object.keys(levelRecords).length >= LEVELS.length || ev.levelId === LEVELS.length) {
          unlock('court_champion');
        }

        return {
          next: {
            ...prev,
            bestScore,
            highestUnlockedLevel,
            totalLevelsCleared: prev.totalLevelsCleared + 1,
            levelRecords,
            unlockedAchievements: unlockedMap,
          },
          unlocked,
        };
      });

      const isFinalLevel = ev.levelId === LEVELS.length;
      setHud((prev) => ({ ...prev, score: totalScoreAfterLevel, ballsRemaining: 0 }));
      setLevelSummary({
        levelId: ev.levelId,
        levelName: ev.levelName,
        levelBaseScore: ev.levelBaseScore,
        timeBonus,
        noDamageBonus,
        totalScoreAfterLevel,
        timeLeft: ev.timeLeft,
        timeLimit: ev.timeLimit,
        accuracy,
        maxStreak: ev.maxStreak,
        splitsInLevel: ev.splitsInLevel,
        poppedInLevel: ev.poppedInLevel,
        tookDamage: ev.tookDamage,
        newlyUnlocked: [...runStatsRef.current.unlockedInLevel],
        isFinalLevel,
      });
      setGameState('ROUND_SUMMARY');
    },
    [commitProgress],
  );

  const handleRunEnded = useCallback(
    (ev: RunEndedEvent) => {
      const rs = runStatsRef.current;
      const totalFired = rs.shotsFired + ev.shotsFired;
      const totalHit = rs.shotsHit + ev.shotsHit;
      const accuracy = totalFired > 0 ? Math.round((totalHit / totalFired) * 100) : 0;
      const isNewRecord = ev.score > rs.bestScoreAtRunStart;

      commitProgress((prev) => ({
        next: {
          ...prev,
          bestScore: Math.max(prev.bestScore, ev.score),
        },
        unlocked: [],
      }));

      setGameOverSummary({
        reason: ev.reason,
        levelId: ev.levelId,
        levelName: ev.levelName,
        finalScore: ev.score,
        isNewRecord,
        accuracy,
        totalSplitsInRun: rs.splits + ev.splitsInLevel,
        totalPoppedInRun: rs.popped + ev.poppedInLevel,
        maxStreakInRun: Math.max(rs.maxStreak, ev.maxStreakInLevel),
        levelsClearedInRun: rs.levelsCleared,
        newlyUnlocked: [...rs.unlockedInRun],
      });
      setGameState('GAME_OVER');
    },
    [commitProgress],
  );

  const handleResetProgress = useCallback(() => {
    const fresh = clearProgress();
    progressRef.current = fresh;
    setProgress(fresh);
    setToasts([]);
  }, []);

  const currentLevel = LEVELS[levelIndex] ?? LEVELS[0];
  const unlockedCount = getUnlockedCount(progress);
  const timeRatio = hud.timeLimit > 0 ? Math.max(0, Math.min(1, hud.timeLeft / hud.timeLimit)) : 0;
  const isTimeCritical = gameState === 'PLAYING' && hud.timeLeft <= 6;
  const isTimeWarning = gameState === 'PLAYING' && hud.timeLeft > 6 && hud.timeLeft <= 12;

  // Bind touch control press/release helpers
  const bindTouch = (key: keyof TouchInputState) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      touchInputRef.current[key] = true;
    },
    onPointerUp: () => {
      touchInputRef.current[key] = false;
    },
    onPointerCancel: () => {
      touchInputRef.current[key] = false;
    },
    onPointerLeave: () => {
      touchInputRef.current[key] = false;
    },
  });

  const isMidRun = gameState === 'PLAYING' || gameState === 'PAUSED' || gameState === 'ROUND_SUMMARY';

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#09121d] text-slate-100">
      {/* Strict 3-zone top bar: [Brand wordmark] — [4 single-line nav links] — [1 primary CTA] */}
      <header className="w-full border-b border-slate-200/10 bg-[#0a1421]/95">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-14 sm:h-15 flex items-center justify-between gap-8">
          <a
            href="#jugar"
            onClick={(e) => {
              e.preventDefault();
              handleSwitchTab('play');
            }}
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Rebote
          </a>

          <nav
            aria-label="Navegación principal"
            className="hidden sm:flex items-center gap-7 text-sm font-medium"
          >
            {(
              [
                { id: 'play', label: 'Jugar' },
                { id: 'levels', label: 'Niveles' },
                { id: 'achievements', label: 'Logros' },
                { id: 'rules', label: 'Reglas' },
              ] as const
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSwitchTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-white border-amber-400'
                      : 'text-slate-400 border-transparent hover:text-slate-100 hover:border-slate-600'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => startFreshRunAtLevel(0)}
              className="min-h-[38px] px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#09121d] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              {isMidRun ? 'Nueva partida' : 'Jugar ahora'}
            </button>
          </div>
        </div>

        {/* Compact mobile single-row nav (non-sticky, well under 15% mobile height) */}
        <nav
          aria-label="Navegación móvil"
          className="sm:hidden flex items-center justify-around border-t border-slate-200/8 px-2 h-10 text-xs font-medium"
        >
          {(
            [
              { id: 'play', label: 'Jugar' },
              { id: 'levels', label: 'Niveles' },
              { id: 'achievements', label: 'Logros' },
              { id: 'rules', label: 'Reglas' },
            ] as const
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSwitchTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`h-full px-3 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'text-white border-amber-400' : 'text-slate-400 border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main viewport workspace */}
      <main className="flex-1 flex flex-col">
        {activeTab === 'play' && (
          <div className="flex-1 flex flex-col justify-center w-full px-3 sm:px-6 py-3 sm:py-4">
            <div className="w-[min(100%,calc((100dvh-178px)*16/9))] max-w-[1200px] mx-auto flex flex-col">
              {/* Unobtrusive top HUD strip sitting directly above the arena (never covering balls) */}
              <div
                className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-3.5 sm:px-5 py-2.5 rounded-t-xl bg-[#0e1a2a] border-x border-t border-slate-200/12"
                aria-label="Marcador del juego"
              >
                {/* Left cluster: Level + Score + active Combo */}
                <div className="flex items-center gap-4 sm:gap-6 min-w-0">
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-400 leading-none">Nivel</p>
                    <p className="mt-1 text-xs sm:text-sm font-semibold text-white truncate whitespace-nowrap">
                      <span className="font-mono tabular-nums">
                        {currentLevel.id}/{LEVELS.length}
                      </span>{' '}
                      <span className="text-slate-500 hidden md:inline" aria-hidden="true">
                        ·
                      </span>{' '}
                      <span className="hidden md:inline text-slate-200 font-normal">
                        {currentLevel.name}
                      </span>
                    </p>
                  </div>

                  <div className="h-7 w-px bg-slate-200/10" aria-hidden="true" />

                  <div>
                    <p className="text-[11px] text-slate-400 leading-none">
                      Puntaje
                      {hud.comboMultiplier > 1 && gameState === 'PLAYING' && (
                        <span className="ml-1.5 font-mono tabular-nums text-amber-300 font-semibold">
                          ×{hud.comboMultiplier}
                        </span>
                      )}
                    </p>
                    <p className="mt-1 font-mono tabular-nums text-sm sm:text-base font-bold text-white leading-none">
                      {hud.score.toLocaleString('es-ES')}
                    </p>
                  </div>

                  <div className="hidden sm:block h-7 w-px bg-slate-200/10" aria-hidden="true" />

                  <div className="hidden sm:block">
                    <p className="text-[11px] text-slate-400 leading-none">Pelotas</p>
                    <p className="mt-1 font-mono tabular-nums text-sm sm:text-base font-semibold text-slate-200 leading-none">
                      {gameState === 'TITLE_MENU' ? '—' : hud.ballsRemaining}
                    </p>
                  </div>
                </div>

                {/* Center countdown timer (non-hue-only state cue when critical) */}
                <div className="flex items-center gap-2.5">
                  <div className="text-right sm:text-center">
                    <p className="text-[11px] leading-none">
                      {isTimeCritical ? (
                        <span className="text-rose-400 font-semibold">Tiempo crítico</span>
                      ) : isTimeWarning ? (
                        <span className="text-amber-300 font-medium">Poco tiempo</span>
                      ) : (
                        <span className="text-slate-400">Tiempo</span>
                      )}
                    </p>
                    <p
                      className={`mt-1 font-mono tabular-nums text-base sm:text-lg font-bold leading-none ${
                        isTimeCritical
                          ? 'text-rose-400'
                          : isTimeWarning
                            ? 'text-amber-300'
                            : 'text-white'
                      }`}
                    >
                      {formatTimer(hud.timeLeft)}
                    </p>
                  </div>
                </div>

                {/* Right cluster: Lives + Pause & Audio functional affordances */}
                <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                  <div
                    className="flex items-center gap-1.5"
                    aria-label={`Vidas restantes: ${hud.lives} de ${hud.maxLives}`}
                  >
                    <div className="flex items-center gap-1">
                      {Array.from({ length: hud.maxLives }).map((_, i) => (
                        <Heart
                          key={i}
                          className={`w-4 h-4 ${
                            i < hud.lives
                              ? 'text-rose-400 fill-rose-400'
                              : 'text-slate-700 fill-transparent'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-300 ml-0.5">
                      {hud.lives}/{hud.maxLives}
                    </span>
                  </div>

                  <div className="h-7 w-px bg-slate-200/10" aria-hidden="true" />

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (gameState === 'PLAYING') setGameState('PAUSED');
                        else if (gameState === 'PAUSED') setGameState('PLAYING');
                      }}
                      disabled={gameState !== 'PLAYING' && gameState !== 'PAUSED'}
                      aria-label={gameState === 'PAUSED' ? 'Reanudar partida' : 'Pausar partida'}
                      title="Pausar (P)"
                      className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors"
                    >
                      {gameState === 'PAUSED' ? (
                        <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      ) : (
                        <Pause className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleMute}
                      aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
                      title={muted ? 'Activar sonido (M)' : 'Silenciar (M)'}
                      className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                    >
                      {muted ? (
                        <VolumeX className="w-4 h-4 text-slate-500" aria-hidden="true" />
                      ) : (
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Active temporary power-up status row (clean unboxed text, sits outside canvas) */}
              {gameState === 'PLAYING' &&
                (hud.activePowerUps.scoreMultiplierLeft > 0 ||
                  hud.activePowerUps.rapidFireLeft > 0 ||
                  hud.activePowerUps.shieldLeft > 0) && (
                  <div
                    className="flex flex-wrap items-center gap-x-5 gap-y-1 px-3.5 sm:px-5 py-1.5 bg-[#0b1523] border-x border-t border-slate-200/10 text-xs"
                    aria-live="polite"
                    aria-label="Power-ups activos"
                  >
                    <span className="text-slate-400">Activos:</span>
                    {hud.activePowerUps.scoreMultiplierLeft > 0 && (
                      <span className="inline-flex items-center gap-1.5 text-amber-300 font-medium font-mono tabular-nums">
                        <span>×2 puntos</span>
                        <span className="text-amber-200/80">
                          {hud.activePowerUps.scoreMultiplierLeft.toFixed(1)} s
                        </span>
                      </span>
                    )}
                    {hud.activePowerUps.rapidFireLeft > 0 && (
                      <span className="inline-flex items-center gap-1.5 text-rose-300 font-medium font-mono tabular-nums">
                        <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Ráfaga</span>
                        <span className="text-rose-200/80">
                          {hud.activePowerUps.rapidFireLeft.toFixed(1)} s
                        </span>
                      </span>
                    )}
                    {hud.activePowerUps.shieldLeft > 0 && (
                      <span className="inline-flex items-center gap-1.5 text-sky-300 font-medium font-mono tabular-nums">
                        <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Escudo</span>
                        <span className="text-sky-200/80">
                          {hud.activePowerUps.shieldLeft.toFixed(1)} s
                        </span>
                      </span>
                    )}
                  </div>
                )}

              {/* Embedded hairline countdown progress bar */}
              <div
                className="h-1 w-full bg-slate-900 border-x border-slate-200/12 overflow-hidden"
                role="progressbar"
                aria-label="Tiempo restante del nivel"
                aria-valuemin={0}
                aria-valuemax={Math.max(hud.timeLimit, Math.ceil(hud.timeLeft))}
                aria-valuenow={Math.round(hud.timeLeft)}
              >
                <div
                  className={`h-full origin-left transition-colors duration-200 ${
                    isTimeCritical
                      ? 'bg-rose-500'
                      : isTimeWarning
                        ? 'bg-amber-400'
                        : 'bg-emerald-400'
                  }`}
                  style={{ transform: `scaleX(${gameState === 'TITLE_MENU' ? 1 : timeRatio})` }}
                />
              </div>

              {/* 16:9 Game Canvas Container */}
              <div className="relative w-full aspect-video rounded-b-xl overflow-hidden border-x border-b border-slate-200/12 bg-[#0b1624] shadow-2xl shadow-black/45">
                <GameCanvas
                  gameState={gameState}
                  levelIndex={levelIndex}
                  sessionToken={sessionToken}
                  startingScore={startingScore}
                  startingLives={startingLives}
                  touchInputRef={touchInputRef}
                  onHudUpdate={handleHudUpdate}
                  onBallHit={handleBallHit}
                  onPowerUpCollected={handlePowerUpCollected}
                  onLevelCleared={handleLevelCleared}
                  onRunEnded={handleRunEnded}
                />

                <ArenaOverlays
                  gameState={gameState}
                  currentLevelIndex={levelIndex}
                  bestScore={progress.bestScore}
                  unlockedAchievementsCount={unlockedCount}
                  totalAchievementsCount={ACHIEVEMENTS.length}
                  levelSummary={levelSummary}
                  gameOverSummary={gameOverSummary}
                  onStartNewGame={() => startFreshRunAtLevel(0)}
                  onOpenLevels={() => handleSwitchTab('levels')}
                  onResume={() => setGameState('PLAYING')}
                  onRetryLevel={handleRetryCurrentLevel}
                  onExitToMenu={handleExitToMenu}
                  onNextLevel={handleNextLevel}
                  onOpenAchievements={() => handleSwitchTab('achievements')}
                />
              </div>

              {/* Mobile tactile controls (visible on touch/narrow screens while playing) */}
              <div className="mt-3 grid grid-cols-3 gap-2.5 md:hidden">
                <button
                  type="button"
                  {...bindTouch('left')}
                  disabled={gameState !== 'PLAYING'}
                  aria-label="Mover a la izquierda"
                  className="min-h-[48px] rounded-xl bg-[#112034] border border-slate-200/12 active:bg-slate-700 disabled:opacity-40 flex items-center justify-center gap-1.5 text-sm font-medium text-slate-100 select-none touch-none"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                  Izquierda
                </button>
                <button
                  type="button"
                  {...bindTouch('fire')}
                  disabled={gameState !== 'PLAYING'}
                  aria-label="Disparar"
                  className="min-h-[48px] rounded-xl bg-amber-400 active:bg-amber-300 disabled:opacity-40 flex items-center justify-center gap-1.5 text-sm font-semibold text-[#09121d] select-none touch-none"
                >
                  <Crosshair className="w-4 h-4" aria-hidden="true" />
                  Disparar
                </button>
                <button
                  type="button"
                  {...bindTouch('right')}
                  disabled={gameState !== 'PLAYING'}
                  aria-label="Mover a la derecha"
                  className="min-h-[48px] rounded-xl bg-[#112034] border border-slate-200/12 active:bg-slate-700 disabled:opacity-40 flex items-center justify-center gap-1.5 text-sm font-medium text-slate-100 select-none touch-none"
                >
                  Derecha
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              {/* Quiet single-line metadata & control hint bar on desktop */}
              <div className="hidden md:flex items-center justify-between gap-4 mt-2.5 px-1 text-xs text-slate-400">
                <p>
                  Ratón: apunta y haz clic <span aria-hidden="true">·</span> Teclado: ← → o A/D y
                  Espacio <span aria-hidden="true">·</span> P para pausar{' '}
                  <span aria-hidden="true">·</span> M para sonido
                </p>
                <p className="font-mono tabular-nums whitespace-nowrap shrink-0">
                  Récord {progress.bestScore.toLocaleString('es-ES')}{' '}
                  <span aria-hidden="true">·</span> Logros {unlockedCount}/{ACHIEVEMENTS.length}
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'levels' && (
          <LevelsView progress={progress} onSelectLevel={(idx) => startFreshRunAtLevel(idx)} />
        )}

        {activeTab === 'achievements' && (
          <AchievementsView progress={progress} onResetProgress={handleResetProgress} />
        )}

        {activeTab === 'rules' && (
          <RulesView
            onStartPlay={() => {
              setActiveTab('play');
              if (gameState === 'TITLE_MENU') {
                startFreshRunAtLevel(0);
              }
            }}
          />
        )}
      </main>

      <AchievementToast items={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
