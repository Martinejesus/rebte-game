import React from 'react';
import { Check, Clock, Lock, Play } from 'lucide-react';
import { LEVELS, MAX_TIME_LIMIT, totalHitsForLevel } from '../data/levels';
import { PlayerProgress } from '../types/game';
import { BallPreview } from './BallPreview';

interface LevelsViewProps {
  progress: PlayerProgress;
  onSelectLevel: (levelIndex: number) => void;
}

export const LevelsView: React.FC<LevelsViewProps> = ({ progress, onSelectLevel }) => {
  const clearedCount = Object.keys(progress.levelRecords).length;

  return (
    <section className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200/10">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Niveles contrarreloj
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-400 max-w-2xl">
            Cada nivel reduce el tiempo límite y aumenta la velocidad de rebote. Supera un nivel
            para desbloquear el siguiente.
          </p>
        </div>
        <p className="text-sm text-slate-300 font-mono tabular-nums whitespace-nowrap shrink-0">
          {clearedCount} / {LEVELS.length} completados
        </p>
      </div>

      <div className="mt-7 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {LEVELS.map((level, index) => {
          const unlocked = level.id <= progress.highestUnlockedLevel;
          const record = progress.levelRecords[level.id];
          const timePct = Math.round((level.timeLimit / MAX_TIME_LIMIT) * 100);
          const totalHits = totalHitsForLevel(level);

          return (
            <article
              key={level.id}
              className={`flex flex-col justify-between p-5 rounded-xl border transition-colors ${
                unlocked
                  ? 'bg-[#0f1c2d] border-slate-200/12 hover:border-slate-200/24'
                  : 'bg-[#0b1522] border-slate-200/6 opacity-70'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono tabular-nums text-slate-400">
                    Nivel {String(level.id).padStart(2, '0')}
                  </span>
                  {record ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Completado
                    </span>
                  ) : unlocked ? (
                    <span className="text-amber-300 font-medium">Disponible</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      Bloqueado
                    </span>
                  )}
                </div>

                <h2 className="mt-2 font-display text-lg font-semibold text-white">{level.name}</h2>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed min-h-[2.25rem]">
                  {level.subtitle}
                </p>

                {/* Time limit relative bar */}
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      Tiempo límite
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-100">
                      {level.timeLimit} s
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        level.timeLimit <= 27
                          ? 'bg-rose-400'
                          : level.timeLimit <= 36
                            ? 'bg-amber-400'
                            : 'bg-emerald-400'
                      }`}
                      style={{ width: `${timePct}%` }}
                    />
                  </div>
                </div>

                {/* Initial ball spawns */}
                <div className="mt-4 pt-3.5 border-t border-slate-200/8 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-h-[30px]">
                    {level.spawns.map((s, si) => (
                      <BallPreview
                        key={`${level.id}-${si}`}
                        tier={s.tier}
                        size={s.tier === 3 ? 24 : s.tier === 2 ? 19 : s.tier === 1 ? 15 : 12}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap">
                    {totalHits} impactos · {level.speedMultiplier.toFixed(2)}×
                  </span>
                </div>

                {/* Best record metadata (unboxed text) */}
                {record && (
                  <p className="mt-3 text-[11px] text-slate-400 font-mono tabular-nums">
                    Mejor: {record.bestScore.toLocaleString('es-ES')} pts ·{' '}
                    {record.bestTimeLeft.toFixed(1)} s sobr.
                  </p>
                )}
              </div>

              <div className="mt-5">
                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectLevel(index)}
                  className={`w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                    unlocked
                      ? 'bg-slate-800 hover:bg-amber-400 text-slate-100 hover:text-[#09121d]'
                      : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                  }`}
                >
                  {unlocked ? (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      {record ? 'Repetir nivel' : 'Jugar nivel'}
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      Bloqueado
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
