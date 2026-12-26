import React, { useState } from 'react';
import { Award, CheckCircle2, Circle, RotateCcw } from 'lucide-react';
import { ACHIEVEMENTS, getUnlockedCount } from '../data/achievements';
import { PlayerProgress } from '../types/game';

interface AchievementsViewProps {
  progress: PlayerProgress;
  onResetProgress: () => void;
}

type FilterMode = 'all' | 'unlocked' | 'locked';

function formatUnlockDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-ES', {
      day: 'numeric',
      month: 'short',
    }).format(new Date(iso));
  } catch {
    return 'Desbloqueado';
  }
}

export const AchievementsView: React.FC<AchievementsViewProps> = ({
  progress,
  onResetProgress,
}) => {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [confirmReset, setConfirmReset] = useState(false);

  const unlockedCount = getUnlockedCount(progress);
  const totalCount = ACHIEVEMENTS.length;
  const completionPct = Math.round((unlockedCount / totalCount) * 100);

  const filtered = ACHIEVEMENTS.filter((item) => {
    const isUnlocked = Boolean(progress.unlockedAchievements[item.id]);
    if (filter === 'unlocked') return isUnlocked;
    if (filter === 'locked') return !isUnlocked;
    return true;
  });

  return (
    <section className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-200/10">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Logros
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-400 max-w-xl">
            Tu progreso se guarda automáticamente en este navegador. Desbloquea los doce objetivos
            dominando precisión, velocidad y rachas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm">
          <div>
            <p className="text-xs text-slate-400">Desbloqueados</p>
            <p className="font-mono tabular-nums text-xl font-bold text-amber-300 mt-0.5">
              {unlockedCount} / {totalCount}{' '}
              <span className="text-xs font-medium text-slate-400">({completionPct} %)</span>
            </p>
          </div>
          <div className="h-9 w-px bg-slate-200/10 hidden sm:block" aria-hidden="true" />
          <div>
            <p className="text-xs text-slate-400">Divisiones totales</p>
            <p className="font-mono tabular-nums text-xl font-bold text-white mt-0.5">
              {progress.totalSplits.toLocaleString('es-ES')}
            </p>
          </div>
          <div className="h-9 w-px bg-slate-200/10 hidden sm:block" aria-hidden="true" />
          <div>
            <p className="text-xs text-slate-400">Récord</p>
            <p className="font-mono tabular-nums text-xl font-bold text-white mt-0.5">
              {progress.bestScore.toLocaleString('es-ES')}
            </p>
          </div>
        </div>
      </div>

      {/* Filter segmented bar + inline reset confirmation */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0f1c2d] border border-slate-200/10"
          role="group"
          aria-label="Filtrar logros"
        >
          {(
            [
              { id: 'all', label: `Todos (${totalCount})` },
              { id: 'unlocked', label: `Desbloqueados (${unlockedCount})` },
              { id: 'locked', label: `Pendientes (${totalCount - unlockedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-slate-700/80 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs text-slate-400 hover:text-rose-300 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reiniciar progreso
            </button>
          ) : (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-300">¿Borrar récords y logros?</span>
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
                className="min-h-[34px] px-3 py-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white font-medium transition-colors whitespace-nowrap"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[34px] px-3 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors whitespace-nowrap"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-10 py-14 text-center border border-slate-200/10 rounded-xl bg-[#0f1c2d]/60">
          <Award className="w-8 h-8 text-slate-500 mx-auto mb-3" aria-hidden="true" />
          <p className="text-sm text-slate-300">
            {filter === 'unlocked'
              ? 'Todavía no has desbloqueado ningún logro. Inicia una partida para conseguir el primero.'
              : 'Has desbloqueado todos los logros disponibles.'}
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const unlockedIso = progress.unlockedAchievements[item.id];
            const isUnlocked = Boolean(unlockedIso);
            const current = item.getProgress ? item.getProgress(progress) : undefined;
            const pct =
              item.target && current !== undefined
                ? Math.min(100, Math.round((current / item.target) * 100))
                : undefined;

            return (
              <article
                key={item.id}
                className={`p-5 rounded-xl border transition-colors ${
                  isUnlocked
                    ? 'bg-[#122238] border-amber-400/35'
                    : 'bg-[#0d1828] border-slate-200/8'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-400">
                      {item.category} <span aria-hidden="true">·</span>{' '}
                      <span className={isUnlocked ? 'text-amber-300 font-medium' : 'text-slate-500'}>
                        {isUnlocked && unlockedIso
                          ? `Desbloqueado · ${formatUnlockDate(unlockedIso)}`
                          : 'Pendiente'}
                      </span>
                    </p>
                    <h2
                      className={`mt-1.5 font-display text-base font-semibold ${
                        isUnlocked ? 'text-white' : 'text-slate-300'
                      }`}
                    >
                      {item.title}
                    </h2>
                  </div>
                  {isUnlocked ? (
                    <CheckCircle2
                      className="w-5 h-5 text-amber-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="w-5 h-5 text-slate-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">{item.description}</p>

                {item.target !== undefined && current !== undefined && pct !== undefined && (
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-400 mb-1.5">
                      <span>Progreso</span>
                      <span className={isUnlocked ? 'text-amber-300' : 'text-slate-300'}>
                        {current.toLocaleString('es-ES')} / {item.target.toLocaleString('es-ES')}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isUnlocked ? 'bg-amber-400' : 'bg-slate-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
