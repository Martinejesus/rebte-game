import { PlayerProgress } from '../types/game';

const STORAGE_KEY = 'rebote_progress_v1';

export function createInitialProgress(): PlayerProgress {
  return {
    bestScore: 0,
    highestUnlockedLevel: 1,
    totalSplits: 0,
    totalPopped: 0,
    totalLevelsCleared: 0,
    totalPowerUpsCollected: 0,
    bestComboStreak: 0,
    unlockedAchievements: {},
    levelRecords: {},
  };
}

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      highestUnlockedLevel:
        typeof parsed.highestUnlockedLevel === 'number' && parsed.highestUnlockedLevel >= 1
          ? Math.min(8, Math.floor(parsed.highestUnlockedLevel))
          : 1,
      totalSplits: typeof parsed.totalSplits === 'number' ? parsed.totalSplits : 0,
      totalPopped: typeof parsed.totalPopped === 'number' ? parsed.totalPopped : 0,
      totalLevelsCleared:
        typeof parsed.totalLevelsCleared === 'number' ? parsed.totalLevelsCleared : 0,
      totalPowerUpsCollected:
        typeof parsed.totalPowerUpsCollected === 'number' ? parsed.totalPowerUpsCollected : 0,
      bestComboStreak: typeof parsed.bestComboStreak === 'number' ? parsed.bestComboStreak : 0,
      unlockedAchievements:
        parsed.unlockedAchievements && typeof parsed.unlockedAchievements === 'object'
          ? parsed.unlockedAchievements
          : {},
      levelRecords:
        parsed.levelRecords && typeof parsed.levelRecords === 'object' ? parsed.levelRecords : {},
    };
  } catch {
    return createInitialProgress();
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function clearProgress(): PlayerProgress {
  const fresh = createInitialProgress();
  saveProgress(fresh);
  return fresh;
}
