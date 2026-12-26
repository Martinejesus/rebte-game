import { PowerUpSpec, PowerUpType } from '../types/game';

export const EXTRA_TIME_SECONDS = 6;
export const SCORE_MULTIPLIER_DURATION = 8;
export const RAPID_FIRE_DURATION = 7;
export const SHIELD_DURATION = 12;

export const POWERUP_SPECS: Record<PowerUpType, PowerUpSpec> = {
  extra_time: {
    type: 'extra_time',
    label: 'Reloj +6 s',
    shortLabel: '+6 s',
    description: 'Añade 6 segundos adicionales al temporizador del nivel.',
    color: '#34d399',
    colorDark: '#065f46',
    highlight: '#d1fae5',
    duration: 0,
  },
  score_multiplier: {
    type: 'score_multiplier',
    label: 'Puntos ×2',
    shortLabel: '×2 pts',
    description: 'Duplica todos los puntos obtenidos durante 8 segundos.',
    color: '#fbbf24',
    colorDark: '#92400e',
    highlight: '#fef3c7',
    duration: SCORE_MULTIPLIER_DURATION,
  },
  rapid_fire: {
    type: 'rapid_fire',
    label: 'Disparo rápido',
    shortLabel: 'Ráfaga',
    description: 'Duplica la cadencia y amplía los disparos simultáneos durante 7 segundos.',
    color: '#fb7185',
    colorDark: '#9f1239',
    highlight: '#ffe4e6',
    duration: RAPID_FIRE_DURATION,
  },
  shield: {
    type: 'shield',
    label: 'Escudo protector',
    shortLabel: 'Escudo',
    description: 'Absorbe el próximo impacto de una pelota sin perder vida (hasta 12 s).',
    color: '#38bdf8',
    colorDark: '#075985',
    highlight: '#e0f2fe',
    duration: SHIELD_DURATION,
  },
};

export const ORDERED_POWERUPS: PowerUpType[] = [
  'extra_time',
  'score_multiplier',
  'rapid_fire',
  'shield',
];
