import { AchievementDef, AchievementId, PlayerProgress } from '../types/game';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_split',
    title: 'Primer impacto',
    description: 'Divide una pelota por primera vez.',
    category: 'Combate',
    target: 1,
    getProgress: (p) => Math.min(1, p.totalSplits),
  },
  {
    id: 'full_dissolve',
    title: 'Desintegración',
    description: 'Elimina una pelota mínima tras sus 3 divisiones.',
    category: 'Combate',
    target: 1,
    getProgress: (p) => Math.min(1, p.totalPopped),
  },
  {
    id: 'sharpshooter_streak',
    title: 'Francotirador',
    description: 'Encadena 10 impactos consecutivos sin fallar.',
    category: 'Combate',
    target: 10,
    getProgress: (p) => Math.min(10, p.bestComboStreak),
  },
  {
    id: 'combo_max',
    title: 'Racha máxima',
    description: 'Alcanza el multiplicador ×5 (12 impactos seguidos).',
    category: 'Combate',
    target: 12,
    getProgress: (p) => Math.min(12, p.bestComboStreak),
  },
  {
    id: 'precision_master',
    title: 'Puntería fina',
    description: 'Completa un nivel con al menos 85 % de precisión.',
    category: 'Combate',
  },
  {
    id: 'untouchable',
    title: 'Intocable',
    description: 'Supera un nivel completo sin perder ninguna vida.',
    category: 'Combate',
  },
  {
    id: 'speed_runner',
    title: 'Velocista',
    description: 'Supera un nivel conservando al menos el 50 % del tiempo.',
    category: 'Tiempo',
  },
  {
    id: 'buzzer_beater',
    title: 'Sobre la bocina',
    description: 'Completa un nivel con menos de 5 segundos restantes.',
    category: 'Tiempo',
  },
  {
    id: 'demolition_100',
    title: 'Demolición',
    description: 'Acumula 100 divisiones de pelotas en total.',
    category: 'Progreso',
    target: 100,
    getProgress: (p) => Math.min(100, p.totalSplits),
  },
  {
    id: 'high_scorer',
    title: 'Alta puntuación',
    description: 'Supera los 15 000 puntos en una sola partida.',
    category: 'Progreso',
    target: 15000,
    getProgress: (p) => Math.min(15000, p.bestScore),
  },
  {
    id: 'halfway_champion',
    title: 'Mitad del camino',
    description: 'Completa el Nivel 4 (Rebote vivo).',
    category: 'Progreso',
    target: 4,
    getProgress: (p) => {
      const cleared = Object.keys(p.levelRecords).filter((k) => Number(k) <= 4).length;
      return Math.min(4, cleared);
    },
  },
  {
    id: 'court_champion',
    title: 'Campeón de la cancha',
    description: 'Supera los 8 niveles del juego.',
    category: 'Progreso',
    target: 8,
    getProgress: (p) => Math.min(8, Object.keys(p.levelRecords).length),
  },
  {
    id: 'power_collector',
    title: 'Cazador de bonos',
    description: 'Recoge 5 objetos power-up en total.',
    category: 'Progreso',
    target: 5,
    getProgress: (p) => Math.min(5, p.totalPowerUpsCollected),
  },
  {
    id: 'clock_saver',
    title: 'Contra el reloj',
    description: 'Recoge un reloj de tiempo extra con menos de 8 segundos.',
    category: 'Tiempo',
  },
];

export const ACHIEVEMENT_MAP: Record<AchievementId, AchievementDef> = ACHIEVEMENTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AchievementId, AchievementDef>,
);

export function getUnlockedCount(progress: PlayerProgress): number {
  return Object.keys(progress.unlockedAchievements).length;
}
