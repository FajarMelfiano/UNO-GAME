export type Color = 'red' | 'yellow' | 'green' | 'blue' | 'wild';
export type Value = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wildDraw4';

export interface Card {
  id: string;
  color: Color;
  value: Value;
}

export interface Player {
  id: string;
  name: string;
  avatar?: string;
  hand: Card[];
  isAI: boolean;
  unoDeclared: boolean;
  score: number;
}

export interface GameSettings {
  stacking: boolean;
  drawUntilPlayable: boolean;
  jumpIn: boolean;
  sevenZero: boolean;
  strictPlusFour: boolean;
  manualUno: boolean;
  turnTimeLimit: number;
  targetScore: number;
  aiDifficulty: 'easy' | 'normal' | 'hard' | 'expert' | 'master';
  initialCards: number;
  numberOfOpponents: number;
  aiSpeed: number;
  tableColor: string;
  cardStyle: string;
  tutorialMode: boolean;
  punishments: string[];
  punishmentRounds: number;
  playerName: string;
  playerAvatar: string;
  appTheme: string;
  accentColor: string;
  roomId: string; // Empty means local, otherwise multiplayer
  isHost: boolean;
  multiplayerEnabled: boolean;
  localPlayerId: string;
}

export interface LogEntry {
  id: string;
  playerName: string;
  message: string;
  isSystem?: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  text: string;
  timestamp: number;
}

export interface GameState {
  status: 'settings' | 'lobby' | 'playing' | 'gameOver' | 'roundOver';
  players: Player[];
  currentPlayerIndex: number;
  direction: 1 | -1;
  drawPile: Card[];
  discardPile: Card[];
  currentColor: Color;
  winner: string | null;
  drawAccumulator: number;
  hasDrawnThisTurn: boolean;
  settings: GameSettings;
  message: string;
  log: LogEntry[];
  turnStartTime: number;
  unoVulnerablePlayerId: string | null;
  warningPopup?: string | null;
  selectedPunishment?: string;
  round: number;
  version?: number;
}
