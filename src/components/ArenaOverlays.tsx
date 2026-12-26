import React from 'react';
import { ArrowRight, ChevronRight, Pause, Play, RotateCcw, Trophy } from 'lucide-react';
import { ACHIEVEMENT_MAP } from '../data/achievements';
import { LEVELS, ORDERED_TIERS, TIER_SPECS } from '../data/levels';
import { GameOverSummary, GameState, LevelSummary } from '../types/game';
import { BallPreview } from './BallPreview';

interface ArenaOverlaysProps {
  gameState: GameState;
  currentLevelIndex: number;
  bestScore: number;
  unlockedAchievementsCount: number;
  totalAchievementsCount: number;
  levelSummary: LevelSummary | null;
  gameOverSummary: GameOverSummary | null;
  onStartNewGame: () => void;
  onOpenLevels: () => void;
  onResume: () => void;
  onRetryLevel: () => void;
  onExitToMenu: () => void;
  onNextLevel: () => void;
  onOpenAchievements: () => void;
}

function formatScore(value: number): string {
  return value.toLocaleString('es-ES');
}

export const ArenaOverlays: React.FC<ArenaOverlaysProps> = ({
  gameState,
  currentLevelIndex,
  bestScore,
  unlockedAchievementsCount,
  totalAchievementsCount,
  levelSummary,
  gameOverSummary,
  onStartNewGame,
  onOpenLevels,
  onResume,
  onRetryLevel,
  onExitToMenu,
  onNextLevel,
  onOpenAchievements,
}) => {
  if (gameState === 'PLAYING') return null;

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="absolute inset-0 flex items-center justify-center p-5 sm:p-8 bg-gradient-to-t from-[#060d17]/90 via-[#081220]/76 to-[#081220]/62 backdrop-blur-[2px]">
        <div className="w-full max-w-xl text-center">
          <p className="text-xs sm:text-sm text-slate-300/90 tracking-wide mb-2">
            8 niveles contrarreloj <span aria-hidden="true">·</span> {unlockedAchievementsCount}/
            {totalAchievementsCount} logros
            {bestScore > 0 && (
              <>
                {' '}
                <span aria-hidden="true">·</span> Récord{' '}
                <span className="font-mono tabular-nums text-amber-300">
                  {formatScore(bestScore)}
                </span>
              </>
            )}
          </p>

          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-white">
            Rebote
          </h1>

          <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-md mx-auto leading-relaxed">
            Dispara a las pelotas mientras rebotan. Cada impacto las divide en dos hasta un máximo
            de tres divisiones antes de desaparecer.
          </p>

          {/* Visual 3-division progression diagram */}
          <div
            className="mt-6 sm:mt-7 flex items-center justify-center gap-2 sm:gap-3.5 py-3.5 px-4 border-y border-slate-200/12"
            aria-label="Ciclo de tres divisiones: grande, mediana, pequeña, mínima y eliminación"
          >
            {ORDERED_TIERS.map((tier, idx) => {
              const spec = TIER_SPECS[tier];
              const size = tier === 3 ? 38 : tier === 2 ? 30 : tier === 1 ? 23 : 17;
              return (
                <React.Fragment key={tier}>
                  <div className="flex flex-col items-center gap-1.5 min-w-[48px]">
                    <div className="h-10 flex items-center justify-center">
                      <BallPreview tier={tier} size={size} />
                    </div>
                    <span className="text-[11px] sm:text-xs text-slate-300 whitespace-nowrap">
                      {spec.name}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      +{spec.points}
                    </span>
                  </div>
                  {idx < ORDERED_TIERS.length - 1 && (
                    <ChevronRight
                      className="w-4 h-4 text-slate-500 shrink-0 -mt-5"
                      aria-hidden="true"
                    />
                  )}
                </React.Fragment>
              );
            })}
            <ChevronRight className="w-4 h-4 text-slate-500 shrink-0 -mt-5" aria-hidden="true" />
            <div className="flex flex-col items-center gap-1.5 min-w-[46px]">
              <div className="h-10 flex items-center justify-center text-slate-300 font-mono text-lg">
                ×
              </div>
              <span className="text-[11px] sm:text-xs text-slate-300 whitespace-nowrap">
                Desaparece
              </span>
              <span className="text-[11px] text-slate-400 whitespace-nowrap">3.ª div.</span>
            </div>
          </div>

          <div className="mt-6 sm:mt-7 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={onStartNewGame}
              className="inline-flex items-center gap-2.5 min-h-[44px] px-7 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 active:scale-[0.99] text-[#09121d] font-semibold text-sm sm:text-base transition-all duration-150 whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              Comenzar partida
            </button>
            <button
              type="button"
              onClick={onOpenLevels}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 text-sm font-medium text-slate-200 hover:text-white underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
            >
              Elegir nivel
            </button>
          </div>

          <p className="mt-5 text-xs text-slate-400">
            Ratón o toque para apuntar y disparar <span aria-hidden="true">·</span> Flechas o A/D y
            Espacio con teclado
          </p>
        </div>
      </div>
    );
  }

  if (gameState === 'PAUSED') {
    const level = LEVELS[currentLevelIndex] ?? LEVELS[0];
    return (
      <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#060d17]/82 backdrop-blur-[3px]">
        <div className="w-full max-w-sm bg-[#0f1c2d] border border-slate-200/12 rounded-xl p-7 text-center">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-slate-800 text-amber-300 mb-3">
            <Pause className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-2xl font-bold text-white">Juego en pausa</h2>
          <p className="mt-1 text-sm text-slate-400">
            Nivel {level.id} <span aria-hidden="true">·</span> {level.name}
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#09121d] font-semibold text-sm transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              Reanudar
            </button>
            <button
              type="button"
              onClick={onRetryLevel}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Reiniciar nivel
            </button>
            <button
              type="button"
              onClick={onExitToMenu}
              className="w-full min-h-[40px] px-5 py-2 text-sm text-slate-400 hover:text-slate-100 transition-colors whitespace-nowrap"
            >
              Volver al inicio
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (gameState === 'ROUND_SUMMARY' && levelSummary) {
    const nextLevel = LEVELS[currentLevelIndex + 1];
    return (
      <div className="absolute inset-0 flex items-center justify-center p-4 sm:p-6 bg-[#060d17]/84 backdrop-blur-[3px]">
        <div className="w-full max-w-md bg-[#0f1c2d] border border-slate-200/12 rounded-xl p-6 sm:p-7">
          <p className="text-xs text-emerald-400 font-medium">
            Nivel {levelSummary.levelId} completado <span aria-hidden="true">·</span>{' '}
            {levelSummary.levelName}
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
            Cancha despejada
          </h2>

          <dl className="mt-5 divide-y divide-slate-200/10 text-sm">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-400">Puntos del nivel</dt>
              <dd className="font-mono tabular-nums text-slate-100">
                +{formatScore(levelSummary.levelBaseScore)}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-400">
                Bono de tiempo ({levelSummary.timeLeft.toFixed(1)} s)
              </dt>
              <dd className="font-mono tabular-nums text-emerald-300">
                +{formatScore(levelSummary.timeBonus)}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-400">Bono sin daño</dt>
              <dd className="font-mono tabular-nums text-slate-100">
                {levelSummary.noDamageBonus > 0
                  ? `+${formatScore(levelSummary.noDamageBonus)}`
                  : '0'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-400">Precisión / racha máx.</dt>
              <dd className="font-mono tabular-nums text-slate-200">
                {levelSummary.accuracy} % <span className="text-slate-500">/</span>{' '}
                {levelSummary.maxStreak}
              </dd>
            </div>
            <div className="flex items-center justify-between pt-3 pb-1 text-base font-semibold">
              <dt className="text-white">Puntaje acumulado</dt>
              <dd className="font-mono tabular-nums text-amber-300">
                {formatScore(levelSummary.totalScoreAfterLevel)}
              </dd>
            </div>
          </dl>

          {levelSummary.newlyUnlocked.length > 0 && (
            <div className="mt-4 pt-3.5 border-t border-slate-200/10">
              <p className="text-xs text-amber-300 font-medium mb-1">
                Logros desbloqueados ({levelSummary.newlyUnlocked.length})
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                {levelSummary.newlyUnlocked.map((id) => ACHIEVEMENT_MAP[id].title).join(' · ')}
              </p>
            </div>
          )}

          {nextLevel && (
            <p className="mt-4 text-xs text-slate-400">
              Siguiente: Nivel {nextLevel.id} ({nextLevel.name}) <span aria-hidden="true">·</span>{' '}
              <span className="font-mono tabular-nums text-slate-200">{nextLevel.timeLimit} s</span>{' '}
              límite
            </p>
          )}

          <div className="mt-5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onRetryLevel}
              className="min-h-[44px] px-4 py-2 text-sm text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Repetir nivel
            </button>
            <button
              type="button"
              onClick={onNextLevel}
              className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#09121d] font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
            >
              {levelSummary.isFinalLevel ? 'Ver resultado final' : 'Siguiente nivel'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if ((gameState === 'GAME_OVER' || gameState === 'VICTORY') && gameOverSummary) {
    const isVictory = gameOverSummary.reason === 'VICTORY';
    const subtitle = isVictory
      ? 'Completaste los 8 niveles contrarreloj.'
      : gameOverSummary.reason === 'TIME_OUT'
        ? `Se agotó el tiempo en el Nivel ${gameOverSummary.levelId} (${gameOverSummary.levelName}).`
        : `Te quedaste sin vidas en el Nivel ${gameOverSummary.levelId} (${gameOverSummary.levelName}).`;

    return (
      <div className="absolute inset-0 flex items-center justify-center p-4 sm:p-6 bg-[#060d17]/86 backdrop-blur-[3px]">
        <div className="w-full max-w-md bg-[#0f1c2d] border border-slate-200/12 rounded-xl p-6 sm:p-7">
          <div className="flex items-center justify-between gap-4">
            <p
              className={`text-xs font-medium ${
                isVictory ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {isVictory
                ? 'Victoria total'
                : gameOverSummary.reason === 'TIME_OUT'
                  ? 'Tiempo agotado'
                  : 'Sin vidas'}
            </p>
            {gameOverSummary.isNewRecord && (
              <span className="text-xs font-medium text-amber-300 inline-flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                Nuevo récord
              </span>
            )}
          </div>

          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
            {isVictory ? 'Campeón de la cancha' : 'Fin de la partida'}
          </h2>
          <p className="mt-1 text-sm text-slate-400">{subtitle}</p>

          <div className="mt-5 py-4 border-y border-slate-200/10 flex items-baseline justify-between">
            <span className="text-sm text-slate-400">Puntaje final</span>
            <span className="font-mono tabular-nums text-3xl font-bold text-amber-300">
              {formatScore(gameOverSummary.finalScore)}
            </span>
          </div>

          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
            <div>
              <dt className="text-xs text-slate-400">Niveles superados</dt>
              <dd className="font-mono tabular-nums text-slate-100 mt-0.5">
                {gameOverSummary.levelsClearedInRun} / {LEVELS.length}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Precisión global</dt>
              <dd className="font-mono tabular-nums text-slate-100 mt-0.5">
                {gameOverSummary.accuracy} %
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Pelotas divididas</dt>
              <dd className="font-mono tabular-nums text-slate-100 mt-0.5">
                {gameOverSummary.totalSplitsInRun}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Racha máxima</dt>
              <dd className="font-mono tabular-nums text-slate-100 mt-0.5">
                {gameOverSummary.maxStreakInRun}
              </dd>
            </div>
          </dl>

          {gameOverSummary.newlyUnlocked.length > 0 && (
            <div className="mt-4 pt-3.5 border-t border-slate-200/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-amber-300 font-medium">
                  Logros obtenidos ({gameOverSummary.newlyUnlocked.length})
                </p>
                <p className="text-xs text-slate-300 truncate">
                  {gameOverSummary.newlyUnlocked.map((id) => ACHIEVEMENT_MAP[id].title).join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAchievements}
                className="text-xs text-slate-200 hover:text-white underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Ver logros
              </button>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
            {!isVictory && currentLevelIndex > 0 && (
              <button
                type="button"
                onClick={onRetryLevel}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                Reintentar nivel {gameOverSummary.levelId}
              </button>
            )}
            <button
              type="button"
              onClick={onStartNewGame}
              className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#09121d] font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Jugar de nuevo
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
