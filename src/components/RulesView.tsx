import React from 'react';
import { ChevronRight, Clock, Play, Shield, Sparkles, Zap } from 'lucide-react';
import { ORDERED_TIERS, TIER_SPECS } from '../data/levels';
import { ORDERED_POWERUPS, POWERUP_SPECS } from '../data/powerups';
import { BallPreview } from './BallPreview';

interface RulesViewProps {
  onStartPlay: () => void;
}

export const RulesView: React.FC<RulesViewProps> = ({ onStartPlay }) => {
  return (
    <section className="w-full max-w-5xl mx-auto px-5 sm:px-8 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200/10">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Cómo jugar
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-400 max-w-2xl">
            Despeja todas las pelotas de la cancha antes de que el reloj llegue a cero y evita que
            toquen tu lanzador.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartPlay}
          className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#09121d] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Play className="w-4 h-4 fill-current" aria-hidden="true" />
          Ir a la cancha
        </button>
      </div>

      {/* Section 1: 3-division rule */}
      <div className="mt-8">
        <h2 className="font-display text-xl font-semibold text-white">
          01. Regla de las tres divisiones
        </h2>
        <p className="mt-1.5 text-sm text-slate-400 max-w-2xl leading-relaxed">
          Cada pelota muestra puntos blancos en su interior indicando cuántas divisiones le quedan.
          Una pelota grande se divide 3 veces en total (generando hasta 8 fragmentos mínimos) antes
          de desaparecer por completo.
        </p>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {ORDERED_TIERS.map((tier) => {
            const spec = TIER_SPECS[tier];
            const size = tier === 3 ? 52 : tier === 2 ? 40 : tier === 1 ? 30 : 22;
            const actionLabel =
              tier === 3
                ? '1.ª división → 2 medianas'
                : tier === 2
                  ? '2.ª división → 2 pequeñas'
                  : tier === 1
                    ? '3.ª división → 2 mínimas'
                    : 'Impacto final → desaparece';

            return (
              <div
                key={tier}
                className="p-5 rounded-xl bg-[#0f1c2d] border border-slate-200/10 flex flex-col items-start justify-between"
              >
                <div className="w-full h-14 flex items-center justify-between">
                  <BallPreview tier={tier} size={size} />
                  <span className="font-mono tabular-nums text-base font-bold text-amber-300">
                    +{spec.points}
                  </span>
                </div>
                <div className="mt-4">
                  <h3 className="font-display text-base font-semibold text-white">{spec.name}</h3>
                  <p className="mt-1 text-xs text-slate-400">{actionLabel}</p>
                  <p className="mt-2 text-xs font-mono tabular-nums text-slate-500">
                    {spec.splitsRemaining}{' '}
                    {spec.splitsRemaining === 1 ? 'división restante' : 'divisiones restantes'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 2: Controls & Combos */}
      <div className="mt-10 pt-8 border-t border-slate-200/10 grid grid-cols-1 md:grid-cols-2 gap-10">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">02. Controles</h2>
          <dl className="mt-4 divide-y divide-slate-200/10 text-sm">
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-300">Ratón / Trackpad</dt>
              <dd className="text-slate-400 text-right">Apunta y haz clic (o mantén) para disparar</dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-300">Mover con teclado</dt>
              <dd className="font-mono text-xs text-slate-200">← → o A / D</dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-300">Disparar recto</dt>
              <dd className="font-mono text-xs text-slate-200">Espacio · ↑ · W</dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-300">Pausar / Silenciar</dt>
              <dd className="font-mono text-xs text-slate-200">P o Esc · M</dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-300">Pantalla táctil</dt>
              <dd className="text-slate-400 text-right">Toca la cancha o usa los botones inferiores</dd>
            </div>
          </dl>
        </div>

        <div>
          <h2 className="font-display text-xl font-semibold text-white">
            03. Multiplicador y bonificaciones
          </h2>
          <p className="mt-2 text-sm text-slate-400 leading-relaxed">
            Encadena impactos sin que ningún disparo salga de la cancha para multiplicar tus puntos.
            Fallar un tiro o recibir un golpe reinicia la racha.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-200 py-3 border-y border-slate-200/10">
            <span>0–2: ×1</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            <span>3+: ×2</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            <span>6+: ×3</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            <span>9+: ×4</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            <span className="text-amber-300 font-bold">12+: ×5</span>
          </div>

          <dl className="mt-3 space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-slate-400">Bono de tiempo al superar nivel</dt>
              <dd className="font-mono tabular-nums text-emerald-300">+120 pts / s</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-400">Bono de nivel sin perder vidas</dt>
              <dd className="font-mono tabular-nums text-slate-100">+500 pts</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-400">Vidas por partida</dt>
              <dd className="font-mono tabular-nums text-slate-100">3 vidas</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Section 4: Random Power-Ups */}
      <div className="mt-10 pt-8 border-t border-slate-200/10">
        <h2 className="font-display text-xl font-semibold text-white">04. Objetos power-up</h2>
        <p className="mt-1.5 text-sm text-slate-400 max-w-2xl leading-relaxed">
          Durante la partida aparecen objetos aleatorios al dividir pelotas o descender desde lo alto
          de la cancha. Recógelos tocándolos con el lanzador o disparándoles en el aire.
        </p>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ORDERED_POWERUPS.map((type) => {
            const spec = POWERUP_SPECS[type];
            const Icon =
              type === 'extra_time'
                ? Clock
                : type === 'score_multiplier'
                  ? Sparkles
                  : type === 'rapid_fire'
                    ? Zap
                    : Shield;
            const iconBgClass =
              type === 'extra_time'
                ? 'bg-emerald-400/15 text-emerald-300'
                : type === 'score_multiplier'
                  ? 'bg-amber-400/15 text-amber-300'
                  : type === 'rapid_fire'
                    ? 'bg-rose-400/15 text-rose-300'
                    : 'bg-sky-400/15 text-sky-300';
            const durationClass =
              type === 'extra_time'
                ? 'text-emerald-300'
                : type === 'score_multiplier'
                  ? 'text-amber-300'
                  : type === 'rapid_fire'
                    ? 'text-rose-300'
                    : 'text-sky-300';

            return (
              <div
                key={type}
                className="p-5 rounded-xl bg-[#0f1c2d] border border-slate-200/10 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center ${iconBgClass}`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <span
                      className={`font-mono tabular-nums text-xs font-semibold ${durationClass}`}
                    >
                      {spec.duration > 0 ? `${spec.duration} s` : 'Instantáneo'}
                    </span>
                  </div>
                  <h3 className="mt-3.5 font-display text-base font-semibold text-white">
                    {spec.label}
                  </h3>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">{spec.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
