export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  rewardType: 'cardStyle' | 'appTheme' | 'accentColor';
  rewardValue: string;
  target: number;
  statKey: string;
}

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first_win',
    title: 'First Victory',
    description: 'Win your first game.',
    icon: '🏆',
    rewardType: 'cardStyle',
    rewardValue: 'diamond',
    target: 1,
    statKey: 'gamesWon'
  },
  {
    id: 'action_master',
    title: 'Action Master',
    description: 'Play 50 Action cards.',
    icon: '⚡',
    rewardType: 'cardStyle',
    rewardValue: 'magma',
    target: 50,
    statKey: 'actionCardsPlayed'
  },
  {
    id: 'uno_police',
    title: 'UNO Police',
    description: 'Catch 5 players forgetting to say UNO.',
    icon: '🚓',
    rewardType: 'cardStyle',
    rewardValue: 'matrix',
    target: 5,
    statKey: 'unoCaught'
  },
  {
    id: 'jump_master',
    title: 'Ninja',
    description: 'Jump-in 10 times.',
    icon: '🥷',
    rewardType: 'cardStyle',
    rewardValue: 'rainbow',
    target: 10,
    statKey: 'jumpIns'
  }
];

export const getStats = () => {
  if (typeof window === 'undefined') return {};
  const stats = localStorage.getItem('uno_stats');
  if (stats) return JSON.parse(stats);
  return {
    gamesWon: 0,
    gamesPlayed: 0,
    actionCardsPlayed: 0,
    unoCaught: 0,
    jumpIns: 0,
    cardsDrawn: 0
  };
};

export const saveStats = (stats: any) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('uno_stats', JSON.stringify(stats));
  }
};

export const incrementStat = (key: string, amount: number = 1): { stats: any, newlyUnlocked: Achievement[] } => {
  const stats = getStats();
  const oldUnlocked = getUnlockedAchievements(stats);
  
  stats[key] = (stats[key] || 0) + amount;
  saveStats(stats);
  
  const newUnlocked = getUnlockedAchievements(stats);
  const newlyUnlocked = newUnlocked.filter(ach => !oldUnlocked.find(o => o.id === ach.id));
  
  return { stats, newlyUnlocked };
};

export const getUnlockedAchievements = (stats: any) => {
  return ACHIEVEMENTS.filter(ach => (stats[ach.statKey] || 0) >= ach.target);
};

export const getUnlockedRewards = () => {
  const stats = getStats();
  const unlocked = {
    cardStyles: [] as string[],
    appThemes: [] as string[],
    accentColors: [] as string[],
  };
  
  ACHIEVEMENTS.forEach(ach => {
    if ((stats[ach.statKey] || 0) >= ach.target) {
      if (ach.rewardType === 'cardStyle') unlocked.cardStyles.push(ach.rewardValue);
      else if (ach.rewardType === 'appTheme') unlocked.appThemes.push(ach.rewardValue);
      else if (ach.rewardType === 'accentColor') unlocked.accentColors.push(ach.rewardValue);
    }
  });
  
  return unlocked;
};
