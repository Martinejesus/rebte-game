import React from 'react';
import { Trophy, X } from 'lucide-react';
import { ACHIEVEMENT_MAP } from '../data/achievements';
import { AchievementId } from '../types/game';

interface AchievementToastProps {
  items: AchievementId[];
  onDismiss: (id: AchievementId) => void;
}

export const AchievementToast: React.FC<AchievementToastProps> = ({ items, onDismiss }) => {
  if (items.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-xs w-[calc(100vw-2rem)] pointer-events-none"
      aria-live="polite"
      aria-label="Logros desbloqueados"
    >
      {items.slice(0, 3).map((id) => {
        const def = ACHIEVEMENT_MAP[id];
        return (
          <div
            key={id}
            className="pointer-events-auto animate-toast-enter flex items-start gap-3 p-3.5 rounded-xl bg-[#122238] border border-amber-400/45 shadow-lg shadow-black/40"
          >
            <div className="w-8 h-8 rounded-lg bg-amber-400/15 text-amber-300 flex items-center justify-center shrink-0">
              <Trophy className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-amber-300">Logro desbloqueado</p>
              <p className="text-sm font-semibold text-white truncate">{def.title}</p>
              <p className="text-xs text-slate-400 leading-snug">{def.description}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(id)}
              aria-label={`Cerrar aviso de ${def.title}`}
              className="p-1 text-slate-400 hover:text-white transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
