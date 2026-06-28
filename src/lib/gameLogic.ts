import { Card, Color, Value, Player, GameSettings, GameState } from '../types';

const COLORS: Color[] = ['red', 'yellow', 'green', 'blue'];
const VALUES: Value[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', 'draw2'];

export const shuffle = <T>(array: T[]): T[] => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

export const createDeck = (): Card[] => {
  const deck: Card[] = [];
  let idCounter = 0;

  COLORS.forEach(c => deck.push({ id: `card_${idCounter++}`, color: c, value: '0' }));

  COLORS.forEach(c => {
    VALUES.forEach(v => {
      deck.push({ id: `card_${idCounter++}`, color: c, value: v });
      deck.push({ id: `card_${idCounter++}`, color: c, value: v });
    });
  });

  for (let i = 0; i < 4; i++) {
    deck.push({ id: `card_${idCounter++}`, color: 'wild', value: 'wild' });
    deck.push({ id: `card_${idCounter++}`, color: 'wild', value: 'wildDraw4' });
  }

  return shuffle(deck);
};

export const canPlayCard = (card: Card, topCard: Card, currentColor: Color, drawAccumulator: number, settings: GameSettings, hand: Card[] = []): boolean => {
  if (drawAccumulator > 0) {
    if (settings.stacking) {
      if (topCard.value === 'draw2' && card.value === 'draw2') return true;
      if (topCard.value === 'wildDraw4' && card.value === 'wildDraw4') return true;
      return false; // Must stack or draw
    }
    return false; // Can't play if there's an accumulator and no stacking
  }

  if (card.value === 'wildDraw4') {
    if (settings.strictPlusFour) {
      // Must not have matching color to play +4
      const hasMatchingColor = hand.some(c => c.color === currentColor);
      if (hasMatchingColor) return false;
    }
    return true;
  }

  if (card.color === 'wild') return true;
  if (card.color === currentColor) return true;
  if (card.value === topCard.value) return true;

  return false;
};

export const getAIPlay = (hand: Card[], topCard: Card, currentColor: Color, drawAccumulator: number, settings: GameSettings, isTutorial: boolean = false): Card | null => {
  const playableCards = hand.filter(c => canPlayCard(c, topCard, currentColor, drawAccumulator, settings, hand));
  if (playableCards.length === 0) return null;

  if (!isTutorial) {
    // AI MISTAKES / BEATABILITY
    if (settings.aiDifficulty === 'easy') {
      if (Math.random() < 0.4 && drawAccumulator === 0) return null;
      return playableCards[Math.floor(Math.random() * playableCards.length)];
    } else if (settings.aiDifficulty === 'normal') {
      if (Math.random() < 0.15 && drawAccumulator === 0) return null;
      if (Math.random() < 0.3) return playableCards[Math.floor(Math.random() * playableCards.length)];
    } else if (settings.aiDifficulty === 'hard') {
      if (Math.random() < 0.05 && drawAccumulator === 0) return null;
    } else if (settings.aiDifficulty === 'expert') {
       // Never misses intentionally, prefers colors over wilds
    } else if (settings.aiDifficulty === 'master') {
       // Never misses intentionally, perfect play (simulated by just always saving wilds perfectly)
    }
  }

  // Prefer color/number matches over wilds to save wilds for later
  const nonWilds = playableCards.filter(c => c.color !== 'wild');
  if (nonWilds.length > 0) {
    // For master/expert, maybe pick the color we have the most of
    if (!isTutorial && (settings.aiDifficulty === 'master' || settings.aiDifficulty === 'expert')) {
       // Count colors in hand
       const colorCounts: Record<string, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
       hand.forEach(c => { if (c.color !== 'wild') colorCounts[c.color]++; });
       
       // Sort non-wild playable cards by how many of that color we have
       nonWilds.sort((a, b) => colorCounts[b.color] - colorCounts[a.color]);
       return nonWilds[0];
    }
    return nonWilds[Math.floor(Math.random() * nonWilds.length)];
  }

  return playableCards[0];
};

export const getMostCommonColor = (hand: Card[]): Color => {
  const counts: Record<string, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
  hand.forEach(c => {
    if (c.color !== 'wild') counts[c.color]++;
  });
  let max = -1;
  let bestColor: Color = 'red';
  for (const [color, count] of Object.entries(counts)) {
    if (count > max) {
      max = count;
      bestColor = color as Color;
    }
  }
  return bestColor;
};

export const createInitialState = (settings: GameSettings, keepScores: boolean = false, existingPlayers: Player[] = []): GameState => {
  let deck = createDeck();
  const AI_AVATARS = ['🤖', '🦊', '🐼', '🐯', '🦄', '🐙', '👾', '🤡'];
  const players: Player[] = keepScores ? existingPlayers.map(p => ({ ...p, hand: [], unoDeclared: false })) : [
    { id: settings.localPlayerId, name: settings.playerName || 'You', avatar: settings.playerAvatar || '😎', hand: [], isAI: false, unoDeclared: false, score: 0 }
  ];

  if (!keepScores) {
    for (let i = 1; i <= settings.numberOfOpponents; i++) {
      players.push({ id: `player_${i}`, name: `Bot ${i}`, avatar: AI_AVATARS[i % AI_AVATARS.length], hand: [], isAI: true, unoDeclared: false, score: 0 });
    }
  }

  // Deal cards
  for (let i = 0; i < settings.initialCards; i++) {
    for (let p = 0; p < players.length; p++) {
      players[p].hand.push(deck.pop()!);
    }
  }

  // Initial discard card (must not be wild for simplicity, or we auto-choose)
  let initialCard = deck.pop()!;
  while (initialCard.color === 'wild' || initialCard.value === 'draw2' || initialCard.value === 'skip' || initialCard.value === 'reverse') {
    deck.unshift(initialCard); // put at bottom
    initialCard = deck.pop()!;
  }
  
  // Random first player
  const firstPlayerIndex = Math.floor(Math.random() * players.length);

  return {
    status: settings.multiplayerEnabled ? 'lobby' : 'playing',
    players,
    currentPlayerIndex: firstPlayerIndex,
    direction: 1,
    drawPile: deck,
    discardPile: [initialCard],
    currentColor: initialCard.color,
    winner: null,
    drawAccumulator: 0,
    hasDrawnThisTurn: false,
    settings,
    message: `Game started! ${players[firstPlayerIndex].name}'s turn.`,
    log: [{ id: 'sys_1', playerName: 'System', message: `Game started! First card is ${initialCard.color} ${initialCard.value}`, isSystem: true }],
    turnStartTime: Date.now(),
    unoVulnerablePlayerId: null,
    round: keepScores ? (existingPlayers.length > 0 ? (existingPlayers[0] as any)._tmpRound || 1 : 1) : 1
  };
};
