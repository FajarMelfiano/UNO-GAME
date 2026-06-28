import React, { useState, useEffect, useRef } from 'react';
import { GameState, Card, Color, Player, ChatMessage } from '../types';
import { createInitialState, canPlayCard, getAIPlay, getMostCommonColor, shuffle } from '../lib/gameLogic';
import { Hand } from './Hand';
import { UnoCard } from './UnoCard';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import { RefreshCw, Play, Settings, Menu, MessageSquare, LogOut, UserPlus, HelpCircle, ChevronRight, X, Trophy, Globe, Wifi, Users, ChevronLeft } from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { getAccentClasses, ACCENT_COLORS } from '../lib/colors';
import { incrementStat, getUnlockedRewards } from '../lib/achievements';

type BoomEvent = {
  id: string;
  title: string;
  message: string;
  highlightCard?: Card;
  playerAvatar?: string;
  playerName?: string;
  type?: 'fullscreen' | 'toast';
};

interface GameBoardProps {
  initialSettings: GameState['settings'];
  onEndGame: () => void;
}

export const GameBoard: React.FC<GameBoardProps> = ({ initialSettings, onEndGame }) => {
  const [gameState, setGameStateLocal] = useState<GameState>(() => createInitialState(initialSettings));
  const gameStateRef = useRef<GameState>(gameState);
  const socketRef = useRef<Socket | null>(null);
  const isActionLockedRef = useRef(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);
  
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  
  // Real-time synchronization wrapper
  const setGameState = (newState: GameState | ((prevState: GameState) => GameState)) => {
    setGameStateLocal(prevState => {
      const computedState = typeof newState === 'function' ? newState(prevState) : newState;
      // Increment logical version of game state to detect/resolve concurrent updates
      computedState.version = (prevState.version || 0) + 1;
      
      gameStateRef.current = computedState;
      
      if (initialSettings.multiplayerEnabled && socketRef.current && (initialSettings.roomId || computedState.settings.roomId)) {
        socketRef.current.emit("update_game_state", { roomId: initialSettings.roomId || computedState.settings.roomId, gameState: computedState });
      }
      return computedState;
    });
  };

  useEffect(() => {
    if (initialSettings.multiplayerEnabled) {
      // Connect to Socket.IO server
      const socket = io();
      socketRef.current = socket;

      let room = initialSettings.roomId;
      if (initialSettings.isHost && !room) {
         room = Math.random().toString(36).substring(2, 8).toUpperCase();
         // Update settings with new room id locally and emit to server
         setGameStateLocal(prev => {
           const newState = { ...prev, settings: { ...prev.settings, roomId: room } };
           socket.emit("update_game_state", { roomId: room, gameState: newState });
           gameStateRef.current = newState;
           return newState;
         });
      }
      
      socket.emit("join_room", room);
      
      if (!initialSettings.isHost) {
          socket.emit("request_sync", room);
          socket.emit("player_join", { 
             roomId: room, 
             player: { 
                 id: initialSettings.localPlayerId, 
                 name: initialSettings.playerName || 'Guest', 
                 avatar: initialSettings.playerAvatar || '😎', 
                 hand: [], 
                 isAI: false, 
                 unoDeclared: false, 
                 score: 0 
             } 
          });
      }

      socket.on("player_join", (player: Player) => {
         if (initialSettings.isHost) {
             setGameState(prev => {
                if (prev.players.find(p => p.id === player.id)) return prev;
                
                const aiIndex = prev.players.findIndex(p => p.isAI);
                if (aiIndex !== -1) {
                    const newPlayers = [...prev.players];
                    newPlayers[aiIndex] = {
                        ...newPlayers[aiIndex],
                        id: player.id,
                        name: player.name,
                        avatar: player.avatar,
                        isAI: false
                    };
                    return { ...prev, players: newPlayers };
                }
                
                return { ...prev, players: [...prev.players, player] };
             });
         }
      });

      socket.on("game_state_update", (serverState: GameState) => {
        setGameStateLocal(prevState => {
          const incomingVersion = serverState.version || 0;
          const currentVersion = prevState.version || 0;
          
          if (incomingVersion < currentVersion) {
            console.log("Rejecting stale game state update:", incomingVersion, "vs current local version:", currentVersion);
            return prevState;
          }
          
          if (incomingVersion === currentVersion) {
            // Tie-breaker: Host always wins! If we are the host, reject incoming client update.
            if (initialSettings.isHost) {
              console.log("Tie-breaker: host rejects client update for version:", currentVersion);
              return prevState;
            }
          }
          
          gameStateRef.current = serverState;
          return serverState;
        });
      });

      socket.on("chat_message", (message: ChatMessage) => {
         setChats(prev => [...prev, message]);
      });

      socket.on("player_leave", (player: Player) => {
         const newChat: ChatMessage = {
             id: Math.random().toString(36),
             senderId: 'system',
             senderName: 'System',
             text: `${player.name} disconnected.`,
             timestamp: Date.now()
         };
         setChats(c => [...c, newChat]);
         
         setGameStateLocal(prev => {
             let updatedState;
             if (prev.status === 'lobby') {
                 updatedState = { ...prev, players: prev.players.filter(p => p.id !== player.id) };
             } else {
                 updatedState = {
                     ...prev,
                     players: prev.players.map(p => p.id === player.id ? { ...p, isAI: true, name: `${p.name} (Bot)` } : p)
                 };
             }
             gameStateRef.current = updatedState;
             return updatedState;
         });
      });

      return () => {
        socket.disconnect();
      };
    }
  }, [initialSettings.multiplayerEnabled, initialSettings.isHost, initialSettings.roomId]);
  const [colorPickerVisible, setColorPickerVisible] = useState(false);
  const [pendingWildCard, setPendingWildCard] = useState<Card | null>(null);
  const [boomEvent, setBoomEvent] = useState<BoomEvent | null>(null);

  const checkAchievements = (statKey: string) => {
    const res = incrementStat(statKey);
    if (res.newlyUnlocked.length > 0) {
      setTimeout(() => {
        setBoomEvent({ 
          id: Math.random().toString(), 
          title: "ACHIEVEMENT UNLOCKED!", 
          message: `${res.newlyUnlocked[0].title}: ${res.newlyUnlocked[0].description}`,
          playerAvatar: '🏆',
          playerName: 'System'
        });
      }, 1000);
    }
  };

  useEffect(() => {
    if (boomEvent) {
      const timer = setTimeout(() => {
        setBoomEvent(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [boomEvent]);

  const [chats, setChats] = useState<ChatMessage[]>(() => {
    try {
      const roomKey = initialSettings.roomId || gameState.settings.roomId || 'local';
      const saved = localStorage.getItem(`uno_chats_${roomKey}`);
      if (saved) return JSON.parse(saved);
    } catch(e) {}
    return [];
  });
  
  useEffect(() => {
    const roomKey = initialSettings.roomId || gameState.settings.roomId || 'local';
    localStorage.setItem(`uno_chats_${roomKey}`, JSON.stringify(chats.slice(-100))); // Keep last 100
  }, [chats, initialSettings.roomId, gameState.settings.roomId]);

  // Reset chats when starting a new game (transition to 'playing' or when starting fresh)
  const prevStatusRef = useRef<string>(gameState.status);

  useEffect(() => {
    if (gameState.status === 'playing' && (prevStatusRef.current === 'lobby' || prevStatusRef.current === 'gameOver' || prevStatusRef.current === 'roundOver')) {
      setChats([]);
      const roomKey = initialSettings.roomId || gameState.settings.roomId || 'local';
      localStorage.removeItem(`uno_chats_${roomKey}`);
    } else if (gameState.status === 'lobby' && (prevStatusRef.current === 'gameOver' || prevStatusRef.current === 'roundOver')) {
      setChats([]);
      const roomKey = initialSettings.roomId || gameState.settings.roomId || 'local';
      localStorage.removeItem(`uno_chats_${roomKey}`);
    }
    prevStatusRef.current = gameState.status;
  }, [gameState.status, initialSettings.roomId, gameState.settings.roomId]);

  const [chatInput, setChatInput] = useState('');
  const [floatingChats, setFloatingChats] = useState<(ChatMessage & { top: number })[]>([]);

  useEffect(() => {
    if (chats.length > 0) {
      // Don't animate old loaded chats on initial render unless it's a new message
      const latestChat = chats[chats.length - 1];
      
      // Skip if this chat was created more than 2 seconds ago (likely from localStorage)
      if (Date.now() - latestChat.timestamp > 2000) return;

      const floatingId = latestChat.id + '_' + Math.random().toString(36).substring(2, 9);
      const newFloatingChat = {
        ...latestChat,
        id: floatingId,
        top: 20 + Math.random() * 60 // Random percentage top (20% to 80%)
      };
      
      setFloatingChats(prev => [...prev, newFloatingChat]);
      
      setTimeout(() => {
        setFloatingChats(prev => prev.filter(c => c.id !== floatingId));
      }, 7000); 
    }
  }, [chats]);
  
  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const newChat: ChatMessage = {
      id: Math.random().toString(36).substring(2, 9),
      senderId: initialSettings.localPlayerId, // Local user
      senderName: gameState.players.find(p => p.id === initialSettings.localPlayerId)?.name || 'You',
      senderAvatar: gameState.players.find(p => p.id === initialSettings.localPlayerId)?.avatar || initialSettings.playerAvatar || '😎',
      text: chatInput.trim(),
      timestamp: Date.now()
    };
    setChats(prev => [...prev, newChat]);
    if (initialSettings.multiplayerEnabled && socketRef.current) {
      socketRef.current.emit("chat_message", { roomId: initialSettings.roomId || gameState.settings.roomId, message: newChat });
    }
    setChatInput('');
  };

  const [leftSidebarOpen, setLeftSidebarOpen] = useState(typeof window !== 'undefined' && window.innerWidth >= 1024);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(typeof window !== 'undefined' && window.innerWidth >= 1024);
  const [sidebarTab, setSidebarTab] = useState<'chat' | 'log'>('chat');
  const [gameOverChatOpen, setGameOverChatOpen] = useState(false);
  const [lobbyChatOpen, setLobbyChatOpen] = useState(true);

  const getAccentColor = () => getAccentClasses(gameState.settings.accentColor);
  const getAccentText = () => getAccentColor().split(' ')[0];
  const getAccentBorder = () => getAccentColor().split(' ')[1];
  const getAccentBg = () => getAccentColor().split(' ')[2];
  const getAccentRing = () => getAccentColor().split(' ')[3];

  const topCard = gameState.discardPile[gameState.discardPile.length - 1];
  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const isCurrentPlayerLocalUser = currentPlayer.id === initialSettings.localPlayerId;
  const isCurrentPlayerAI = currentPlayer.isAI;

  // Tutorial Logic
  let hintCardId: string | undefined = undefined;
  let tutorialMessage: string | null = null;
  let tutorialPointerType: 'hand' | 'draw' | 'pass' | 'color' = 'hand';
  if (gameState.settings.tutorialMode && isCurrentPlayerLocalUser && gameState.status === 'playing') {
    // If not color picking
    if (!colorPickerVisible) {
      const hintCard = getAIPlay(currentPlayer.hand, topCard, gameState.currentColor, gameState.drawAccumulator, gameState.settings, true);
      if (hintCard) {
        hintCardId = hintCard.id;
        tutorialPointerType = 'hand';
        if (hintCard.color === 'wild') {
          tutorialMessage = "Play your Wild card and choose the best color for your hand!";
        } else {
          tutorialMessage = `Play the ${hintCard.color} ${hintCard.value} to match!`;
        }
      } else {
        if (gameState.hasDrawnThisTurn) {
           tutorialPointerType = 'pass';
           tutorialMessage = "You still don't have a matching card. Tap 'Pass Turn' to continue.";
        } else {
           tutorialPointerType = 'draw';
           tutorialMessage = "You don't have a matching card. Tap the Draw Pile to draw!";
        }
      }
    } else {
      tutorialPointerType = 'color';
      tutorialMessage = "Choose the color that matches the most cards in your hand.";
    }
  }

  const addLog = (state: GameState, playerName: string, message: string, isSystem = false) => {
    state.log = [
      ...state.log,
      { id: Date.now().toString() + Math.random(), playerName, message, isSystem }
    ];
  };

  const nextTurn = (state: GameState, skip: boolean = false) => {
    let nextIdx = (state.currentPlayerIndex + state.direction) % state.players.length;
    if (nextIdx < 0) nextIdx += state.players.length;
    
    if (skip) {
      nextIdx = (nextIdx + state.direction) % state.players.length;
      if (nextIdx < 0) nextIdx += state.players.length;
    }

    let newState = {
      ...state,
      currentPlayerIndex: nextIdx,
      hasDrawnThisTurn: false,
      turnStartTime: Date.now()
    };

    if (newState.settings.manualUno) {
      const nextPlayer = newState.players[nextIdx];
      if (nextPlayer.hand.length === 1 && !nextPlayer.unoDeclared) {
        newState.message = `${nextPlayer.name} forgot to say UNO! Auto-penalty +2`;
        addLog(newState, 'System', `${nextPlayer.name} forgot to say UNO! +2 Cards.`, true);
        newState = drawCard(newState, 2);
        newState.unoVulnerablePlayerId = null;
      }
    }

    return newState;
  };

  const drawCard = (state: GameState, count: number = 1): GameState => {
    let newState = { ...state };
    let newDrawPile = [...newState.drawPile];
    let newDiscardPile = [...newState.discardPile];
    let newHand = [...newState.players[newState.currentPlayerIndex].hand];

    for (let i = 0; i < count; i++) {
      if (newDrawPile.length === 0) {
        const top = newDiscardPile.pop()!;
        newDrawPile = shuffle(newDiscardPile);
        newDiscardPile = [top];
        if (newDrawPile.length === 0) break;
      }
      newHand.push(newDrawPile.pop()!);
    }

    newState.drawPile = newDrawPile;
    newState.discardPile = newDiscardPile;
    
    const players = [...newState.players];
    players[newState.currentPlayerIndex] = { ...players[newState.currentPlayerIndex], hand: newHand };
    newState.players = players;
    
    return newState;
  };

  const handlePlayCard = (card: Card, chosenColor?: Color, playerId?: string) => {
    if (colorPickerVisible && !chosenColor) return;

    if (!chosenColor && card.color !== 'wild') {
      if (isActionLockedRef.current) return;
      isActionLockedRef.current = true;
      setTimeout(() => {
        isActionLockedRef.current = false;
      }, 400);
    }

    const currentGState = gameStateRef.current;
    const actualPlayerId = playerId || currentGState.players[currentGState.currentPlayerIndex].id;
    const actualPlayerIndex = currentGState.players.findIndex(p => p.id === actualPlayerId);
    const actualPlayer = currentGState.players[actualPlayerIndex];

    const isJumpIn = actualPlayerIndex !== currentGState.currentPlayerIndex;

    if (card.color === 'wild' && !chosenColor) {
      setPendingWildCard(card);
      setColorPickerVisible(true);
      return;
    }

    let newState = { ...currentGState };
    
    if (isJumpIn) {
      newState.currentPlayerIndex = actualPlayerIndex;
      newState.message = `${actualPlayer.name} Jumped In!`;
      addLog(newState, 'System', `${actualPlayer.name} JUMPED IN!`, true);
      if (actualPlayerId === initialSettings.localPlayerId) {
        checkAchievements('jumpIns');
      }
    }
    
    const playerHand = [...actualPlayer.hand];
    const cardIndex = playerHand.findIndex(c => c.id === card.id);
    playerHand.splice(cardIndex, 1);
    
    const players = [...newState.players];
    players[actualPlayerIndex] = { ...players[actualPlayerIndex], hand: playerHand };
    newState.players = players;

    newState.discardPile = [...newState.discardPile, card];
    newState.currentColor = chosenColor || card.color;
    
    if (playerHand.length === 0) {
      // Calculate round score
      let roundScore = 0;
      newState.players.forEach((p, i) => {
        if (i !== actualPlayerIndex) {
          p.hand.forEach(c => {
            if (c.value === 'draw2' || c.value === 'skip' || c.value === 'reverse') roundScore += 20;
            else if (c.value === 'wild' || c.value === 'wildDraw4') roundScore += 50;
            else roundScore += parseInt(c.value);
          });
        }
      });
      
      newState.players[actualPlayerIndex].score += roundScore;
      addLog(newState, 'System', `${actualPlayer.name} won the round and gained ${roundScore} points!`, true);

      const maxRounds = newState.settings.punishmentRounds || 1;
      const isTournament = newState.settings.targetScore > 0;
      
      let isGameOver = false;
      if (isTournament) {
        if (newState.players[actualPlayerIndex].score >= newState.settings.targetScore) {
          isGameOver = true;
        }
      } else {
        if (newState.round >= maxRounds) {
          isGameOver = true;
        }
      }

      if (actualPlayerId === initialSettings.localPlayerId) {
        if (isGameOver) {
           checkAchievements('gamesWon');
        }
      }

      if (!isGameOver) {
        newState.status = 'roundOver';
        newState.winner = actualPlayer.name;
        newState.message = `${actualPlayer.name} wins round ${newState.round}!`;
      } else {
        newState.status = 'gameOver';
        newState.winner = actualPlayer.name;
        if (newState.settings.punishments && newState.settings.punishments.length > 0) {
           const randomPunishment = newState.settings.punishments[Math.floor(Math.random() * newState.settings.punishments.length)];
           newState.selectedPunishment = randomPunishment;
        }
        
        if (isTournament) {
          newState.message = `${actualPlayer.name} wins the tournament with ${newState.players[actualPlayerIndex].score} points!`;
          addLog(newState, 'System', `${actualPlayer.name} won the tournament!`, true);
        } else {
          newState.message = `${actualPlayer.name} wins the game!`;
          addLog(newState, 'System', `${actualPlayer.name} won the game!`, true);
        }
      }
      setGameState(newState);
      return;
    }

    // Manual UNO vulnerability check
    if (newState.settings.manualUno && playerHand.length === 1) {
      // If AI, they immediately declare UNO (or maybe random chance, but let's say they always do for now)
      if (actualPlayer.isAI) {
        newState.players[actualPlayerIndex].unoDeclared = true;
        addLog(newState, actualPlayer.name, `declared UNO!`);
        setBoomEvent({ id: Math.random().toString(), title: "UNO!", message: `${actualPlayer.name} has ONE card left!`, playerAvatar: actualPlayer.avatar, playerName: actualPlayer.name, type: 'toast' });
      } else {
        newState.unoVulnerablePlayerId = actualPlayer.id;
      }
    } else if (!newState.settings.manualUno && playerHand.length === 1) {
      setBoomEvent({ id: Math.random().toString(), title: "UNO!", message: `${actualPlayer.name} has ONE card left!`, playerAvatar: actualPlayer.avatar, playerName: actualPlayer.name, type: 'toast' });
    } else {
      newState.players[actualPlayerIndex].unoDeclared = false; // Reset if they got more cards
      if (newState.unoVulnerablePlayerId === actualPlayer.id && playerHand.length !== 1) {
        newState.unoVulnerablePlayerId = null;
      }
    }

    const cardName = card.color === 'wild' ? (chosenColor ? `Wild (${chosenColor})` : 'Wild') : `${card.color} ${card.value}`;
    addLog(newState, actualPlayer.name, `played ${cardName}`);

    if (actualPlayerId === initialSettings.localPlayerId && ['reverse', 'skip', 'draw2', 'wildDraw4'].includes(card.value)) {
      checkAchievements('actionCardsPlayed');
    }

    let skip = false;
    if (card.value === 'reverse') {
      newState.direction = (newState.direction * -1) as 1 | -1;
      newState.message = 'Direction Reversed!';
      addLog(newState, 'System', 'Direction reversed!', true);
      if (newState.players.length === 2) skip = true;
      setBoomEvent({ id: Math.random().toString(), title: "REVERSE!", message: "The direction changed!", highlightCard: card, playerAvatar: actualPlayer.avatar, playerName: actualPlayer.name, type: 'toast' });
    } else if (card.value === 'skip') {
      skip = true;
      newState.message = 'Skipped!';
      addLog(newState, 'System', 'Next player skipped!', true);
      setBoomEvent({ id: Math.random().toString(), title: "SKIPPED!", message: "Sorry not sorry!", highlightCard: card, playerAvatar: actualPlayer.avatar, playerName: actualPlayer.name, type: 'toast' });
    } else if (card.value === 'draw2') {
      newState.drawAccumulator += 2;
      newState.message = `+${newState.drawAccumulator} building up!`;
      addLog(newState, 'System', `+2 penalty active! Total: +${newState.drawAccumulator}`, true);
      setBoomEvent({ id: Math.random().toString(), title: "DRAW TWO!", message: `Incoming +${newState.drawAccumulator}`, highlightCard: card, playerAvatar: actualPlayer.avatar, playerName: actualPlayer.name, type: 'toast' });
      if (!newState.settings.stacking) {
        // Victim is the next player
        let victimIdx = (newState.currentPlayerIndex + newState.direction) % newState.players.length;
        if (victimIdx < 0) victimIdx += newState.players.length;
        
        // Temporarily set current player to victim so drawCard draws for them
        const originalIdx = newState.currentPlayerIndex;
        newState.currentPlayerIndex = victimIdx;
        newState = drawCard(newState, newState.drawAccumulator);
        addLog(newState, 'System', `${newState.players[victimIdx].name} drew ${newState.drawAccumulator} cards`, true);
        newState.currentPlayerIndex = originalIdx; // Restore
        
        newState.drawAccumulator = 0;
        newState.message = `Drew cards and skipped.`;
        skip = true;
      }
    } else if (card.value === 'wildDraw4') {
      newState.drawAccumulator += 4;
      newState.message = `+${newState.drawAccumulator} building up! (${newState.currentColor})`;
      addLog(newState, 'System', `+4 penalty active! Total: +${newState.drawAccumulator}`, true);
      setBoomEvent({ id: Math.random().toString(), title: "DRAW FOUR!", message: `Incoming +${newState.drawAccumulator}`, highlightCard: card, playerAvatar: actualPlayer.avatar, playerName: actualPlayer.name, type: 'toast' });
      if (!newState.settings.stacking) {
        let victimIdx = (newState.currentPlayerIndex + newState.direction) % newState.players.length;
        if (victimIdx < 0) victimIdx += newState.players.length;
        
        const originalIdx = newState.currentPlayerIndex;
        newState.currentPlayerIndex = victimIdx;
        newState = drawCard(newState, newState.drawAccumulator);
        addLog(newState, 'System', `${newState.players[victimIdx].name} drew ${newState.drawAccumulator} cards`, true);
        newState.currentPlayerIndex = originalIdx;
        
        newState.drawAccumulator = 0;
        newState.message = `Drew cards and skipped.`;
        skip = true;
      }
    } else if (newState.settings.sevenZero && card.value === '0') {
      // 0 passes hands in direction of play
      const newPlayers = [...newState.players];
      const hands = newPlayers.map(p => [...p.hand]);
      
      for (let i = 0; i < newPlayers.length; i++) {
        let nextI = (i + newState.direction) % newPlayers.length;
        if (nextI < 0) nextI += newPlayers.length;
        newPlayers[nextI].hand = hands[i];
      }
      newState.players = newPlayers;
      addLog(newState, 'System', 'All hands passed! (0 played)', true);
      newState.message = 'Hands rotated!';
    } else if (newState.settings.sevenZero && card.value === '7') {
      // For now, swap with next player to simplify, or random AI if user
      let targetIdx = (newState.currentPlayerIndex + newState.direction) % newState.players.length;
      if (targetIdx < 0) targetIdx += newState.players.length;
      
      const newPlayers = [...newState.players];
      const tempHand = [...newPlayers[newState.currentPlayerIndex].hand];
      newPlayers[newState.currentPlayerIndex].hand = [...newPlayers[targetIdx].hand];
      newPlayers[targetIdx].hand = tempHand;
      newState.players = newPlayers;
      
      addLog(newState, 'System', `Hand swapped with ${newPlayers[targetIdx].name}! (7 played)`, true);
      newState.message = 'Hands swapped!';
    } else {
      if (!isJumpIn) newState.message = `${actualPlayer.name} played a card.`;
    }

    setGameState(nextTurn(newState, skip));
  };

  const handleDrawTurn = () => {
    if (isActionLockedRef.current) return;
    isActionLockedRef.current = true;
    setTimeout(() => {
      isActionLockedRef.current = false;
    }, 400);

    const currentGState = gameStateRef.current;
    let newState = { ...currentGState };
    const currPlayer = currentGState.players[currentGState.currentPlayerIndex];
    const tCard = currentGState.discardPile[currentGState.discardPile.length - 1];
    
    if (newState.drawAccumulator > 0) {
      newState = drawCard(newState, newState.drawAccumulator);
      newState.message = `${currPlayer.name} drew ${newState.drawAccumulator} cards.`;
      addLog(newState, currPlayer.name, `drew ${newState.drawAccumulator} penalty cards`);
      newState.drawAccumulator = 0;
      setGameState(nextTurn(newState));
      return;
    }

    if (newState.settings.drawUntilPlayable) {
      let drawnCards = 0;
      let state = newState;
      let lastDrawn: Card | null = null;
      
      do {
         state = drawCard(state, 1);
         const hand = state.players[state.currentPlayerIndex].hand;
         lastDrawn = hand[hand.length - 1];
         drawnCards++;
      } while (!canPlayCard(lastDrawn, tCard, state.currentColor, state.drawAccumulator, state.settings, state.players[state.currentPlayerIndex].hand) && state.drawPile.length > 0);
      
      state.message = `${currPlayer.name} drew ${drawnCards} card(s).`;
      addLog(state, currPlayer.name, `drew ${drawnCards} card(s) to find a match`);
      state.hasDrawnThisTurn = true;
      setGameState(state);
    } else {
      newState = drawCard(newState, 1);
      newState.hasDrawnThisTurn = true;
      const hand = newState.players[newState.currentPlayerIndex].hand;
      const justDrawn = hand[hand.length - 1];
      
      addLog(newState, currPlayer.name, `drew 1 card`);
      
      if (canPlayCard(justDrawn, tCard, newState.currentColor, newState.drawAccumulator, newState.settings, hand)) {
         if (currPlayer.id === initialSettings.localPlayerId) {
           newState.message = `You drew a playable card!`;
         } else {
           newState.message = `${currPlayer.name} drew a playable card.`;
         }
         setGameState(newState);
      } else {
         newState.message = `${currPlayer.name} drew and passed.`;
         addLog(newState, currPlayer.name, `passed turn`);
         setGameState(nextTurn(newState));
      }
    }
  };

  const handlePass = () => {
    const currentGState = gameStateRef.current;
    if (currentGState.hasDrawnThisTurn) {
      if (isActionLockedRef.current) return;
      isActionLockedRef.current = true;
      setTimeout(() => {
        isActionLockedRef.current = false;
      }, 400);

      let newState = { ...currentGState };
      const currPlayer = currentGState.players[currentGState.currentPlayerIndex];
      addLog(newState, currPlayer.name, `passed turn`);
      setGameState(nextTurn(newState));
    }
  };

  const handleDeclareUno = () => {
    const currentGState = gameStateRef.current;
    let newState = { ...currentGState };
    const playerIndex = newState.players.findIndex(p => p.id === initialSettings.localPlayerId);
    const player = newState.players[playerIndex];
    newState.players[playerIndex].unoDeclared = true;
    newState.unoVulnerablePlayerId = null;
    newState.message = "You declared UNO!";
    addLog(newState, 'You', 'declared UNO!');
    setBoomEvent({ id: Math.random().toString(), title: "UNO!", message: "You have one card left!", playerAvatar: player.avatar, playerName: "You", type: 'toast' });
    setGameState(newState);
  };

  const handleCatchUno = () => {
    const currentGState = gameStateRef.current;
    let newState = { ...currentGState };
    if (newState.unoVulnerablePlayerId) {
      checkAchievements('unoCaught');
      const vulnerablePlayerIndex = newState.players.findIndex(p => p.id === newState.unoVulnerablePlayerId);
      const vulnerablePlayer = newState.players[vulnerablePlayerIndex];
      
      newState.message = `Caught ${vulnerablePlayer.name}! +2 Cards.`;
      addLog(newState, 'System', `${vulnerablePlayer.name} was caught without saying UNO! +2 Cards.`, true);
      
      setBoomEvent({ id: Math.random().toString(), title: "CAUGHT!", message: `${vulnerablePlayer.name} forgot to say UNO! +2`, playerAvatar: vulnerablePlayer.avatar, playerName: vulnerablePlayer.name, type: 'toast' });

      // Draw 2 cards for them
      const originalIdx = newState.currentPlayerIndex;
      newState.currentPlayerIndex = vulnerablePlayerIndex;
      newState = drawCard(newState, 2);
      newState.currentPlayerIndex = originalIdx;
      
      newState.unoVulnerablePlayerId = null;
      setGameState(newState);
    }
  };

  useEffect(() => {
    if (gameState.status !== 'playing' || !isCurrentPlayerLocalUser || gameState.settings.turnTimeLimit === 0 || colorPickerVisible) return;

    const timeout = setTimeout(() => {
      const currentGState = gameStateRef.current;
      let newState = { ...currentGState };
      addLog(newState, 'System', `You took too long! Auto-drawing/passing...`, true);
      
      if (newState.drawAccumulator > 0) {
         newState = drawCard(newState, newState.drawAccumulator);
         newState.drawAccumulator = 0;
         setGameState(nextTurn(newState));
      } else if (!newState.hasDrawnThisTurn) {
         newState = drawCard(newState, 1);
         newState.hasDrawnThisTurn = true;
         setGameState(nextTurn(newState));
      } else {
         setGameState(nextTurn(newState));
      }
    }, gameState.settings.turnTimeLimit * 1000);

    return () => clearTimeout(timeout);
  }, [gameState.currentPlayerIndex, gameState.hasDrawnThisTurn, isCurrentPlayerLocalUser, gameState.settings.turnTimeLimit, colorPickerVisible]);

  useEffect(() => {
    if (gameState.status !== 'playing' || !isCurrentPlayerAI || boomEvent) return;
    if (initialSettings.multiplayerEnabled && !initialSettings.isHost) return;

    const aiPlay = () => {
      if (gameState.drawAccumulator > 0 && !gameState.settings.stacking) {
         handleDrawTurn();
         return;
      }
      const cardToPlay = getAIPlay(currentPlayer.hand, topCard, gameState.currentColor, gameState.drawAccumulator, gameState.settings);
      if (cardToPlay) {
        if (cardToPlay.color === 'wild') {
           const bestColor = getMostCommonColor(currentPlayer.hand);
           handlePlayCard(cardToPlay, bestColor);
        } else {
           handlePlayCard(cardToPlay);
        }
      } else {
         if (!gameState.hasDrawnThisTurn) {
            handleDrawTurn();
         } else {
            const currentGState = gameStateRef.current;
            let newState = { ...currentGState };
            addLog(newState, currentPlayer.name, `passed turn`);
            setGameState(nextTurn(newState));
         }
      }
    };

    const timer = setTimeout(aiPlay, gameState.settings.aiSpeed);
    return () => clearTimeout(timer);
  }, [gameState.currentPlayerIndex, gameState.hasDrawnThisTurn, gameState.drawAccumulator, isCurrentPlayerAI, gameState.discardPile.length, initialSettings.multiplayerEnabled, initialSettings.isHost, boomEvent]);

  useEffect(() => {
    if (gameState.status !== 'playing' || !gameState.unoVulnerablePlayerId) return;
    if (initialSettings.multiplayerEnabled && !initialSettings.isHost) return;

    const timeout = setTimeout(() => {
      setGameState(prev => {
        if (prev.unoVulnerablePlayerId) {
          const vulnerablePlayerIndex = prev.players.findIndex(p => p.id === prev.unoVulnerablePlayerId);
          if (vulnerablePlayerIndex === -1) return prev;
          const vulnerablePlayer = prev.players[vulnerablePlayerIndex];
          if (vulnerablePlayer.isAI) return prev; // AI catching another AI or User

          let newState = { ...prev };
          newState.message = `Caught by AI! +2 Cards.`;
          
          if (vulnerablePlayer.id === initialSettings.localPlayerId) {
             newState.warningPopup = `You forgot to say UNO! +2 Cards penalty.`;
          }
          
          addLog(newState, 'System', `${vulnerablePlayer.name} was caught without saying UNO! +2 Cards.`, true);
          
          const originalIdx = newState.currentPlayerIndex;
          newState.currentPlayerIndex = vulnerablePlayerIndex;
          newState = drawCard(newState, 2);
          newState.currentPlayerIndex = originalIdx;
          
          newState.unoVulnerablePlayerId = null;
          
          return newState;
        }
        return prev;
      });
    }, Math.random() * 2000 + 2000); // 2-4 seconds to catch

    return () => clearTimeout(timeout);
  }, [gameState.unoVulnerablePlayerId, gameState.status]);

  if (gameState.status === 'lobby') {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col lg:flex-row items-center justify-center p-4 lg:p-8 gap-6 font-sans text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-indigo-900/40 via-slate-900 to-slate-900" />
        
        {/* Left Side: Lobby Details */}
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="relative bg-slate-800/80 border border-white/10 rounded-3xl p-6 sm:p-8 max-w-md w-full backdrop-blur-xl shadow-2xl text-center z-10 shrink-0"
        >
          <div className="w-16 h-16 bg-indigo-600/20 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-indigo-500/30 shadow-lg">
            <Users className="w-8 h-8 text-indigo-400" />
          </div>
          
          <h2 className="text-2xl font-black tracking-tight mb-1">Lobby</h2>
          <p className="text-slate-400 font-medium mb-6 text-sm">Waiting for players to join...</p>

          <div className="bg-slate-950/50 p-4 rounded-2xl border border-white/5 mb-6">
             <div className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mb-1">Room Code</div>
             <div className={`text-4xl font-mono font-black ${getAccentText()} tracking-widest`}>{initialSettings.roomId || gameState.settings.roomId}</div>
             <div className="text-xs text-slate-400 mt-2">Share this code with your friends</div>
          </div>
          
          <div className="mb-6 bg-slate-950/50 rounded-2xl border border-white/5 overflow-hidden">
             <div className="bg-slate-900/80 px-4 py-2.5 border-b border-white/5 flex justify-between items-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Players ({gameState.players.length})</span>
                {initialSettings.isHost && gameState.players.length < 10 && (
                  <button 
                    onClick={() => {
                      setGameState(prev => {
                        const AI_AVATARS = ['🤖', '🦊', '🐼', '🐯', '🦄', '🐙', '👾', '🤡'];
                        const botCount = prev.players.filter(p => p.isAI).length;
                        const newBot: Player = {
                          id: `player_${Math.random().toString(36).substring(2, 8)}`,
                          name: `Bot ${botCount + 1}`,
                          avatar: AI_AVATARS[botCount % AI_AVATARS.length],
                          hand: [],
                          isAI: true,
                          unoDeclared: false,
                          score: 0
                        };
                        return { ...prev, players: [...prev.players, newBot] };
                      });
                    }}
                    className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                  >
                    + ADD BOT
                  </button>
                )}
             </div>
             <div className="max-h-36 overflow-y-auto custom-scrollbar p-1.5">
                {gameState.players.map((p, idx) => (
                   <div key={p.id} className="flex items-center justify-between p-1.5 rounded-xl hover:bg-white/5 transition-colors group">
                      <div className="flex items-center gap-2.5">
                         <div className="w-7 h-7 rounded-lg bg-slate-800 border border-white/10 flex items-center justify-center text-base shadow-inner overflow-hidden font-emoji">
                            {p.avatar.length > 10 ? <img src={p.avatar} alt={p.name} className="w-full h-full object-cover" /> : p.avatar}
                         </div>
                         <div className="font-bold text-xs text-slate-200">
                            {p.name} {idx === 0 && <span className={`text-[8px] ml-1.5 ${getAccentText()} ${getAccentBg()}/10 px-1.5 py-0.5 rounded-full`}>(HOST)</span>}
                         </div>
                      </div>
                      {initialSettings.isHost && p.isAI && (
                         <button 
                           onClick={() => {
                             setGameState(prev => ({
                               ...prev,
                               players: prev.players.filter(player => player.id !== p.id)
                             }));
                           }}
                           className="opacity-0 group-hover:opacity-100 text-rose-400 hover:text-rose-300 transition-opacity p-1.5"
                         >
                           <X className="w-3.5 h-3.5" />
                         </button>
                      )}
                   </div>
                ))}
             </div>
          </div>

          <div className="flex flex-col gap-3">
             {initialSettings.isHost ? (
               <button 
                 onClick={() => {
                   const currentGState = gameStateRef.current;
                   let newState = createInitialState(currentGState.settings, true, currentGState.players);
                   newState.status = 'playing';
                   addLog(newState, 'System', 'Host started the game!', true);
                   setGameState(newState);
                 }}
                 className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white font-black py-3.5 px-6 rounded-2xl transition-transform active:scale-[0.98] shadow-lg shadow-emerald-500/20 text-sm tracking-wider uppercase"
               >
                 START GAME
               </button>
             ) : (
               <div className="bg-slate-700/50 py-3.5 px-6 rounded-2xl font-bold text-slate-300 text-sm">
                 Waiting for host to start...
               </div>
             )}
             <button 
               onClick={onEndGame}
               className="w-full bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-300 font-bold py-2.5 px-6 rounded-2xl transition-colors text-sm"
             >
               LEAVE LOBBY
             </button>
          </div>
        </motion.div>

        {/* Right Side / Floating Lobby Chat - floating continuously until game starts */}
        <AnimatePresence>
          {lobbyChatOpen && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="relative bg-slate-800/95 border border-white/10 rounded-3xl p-5 max-w-md w-full backdrop-blur-xl shadow-2xl flex flex-col h-[420px] lg:h-[480px] z-10 shrink-0"
            >
              <div className="flex justify-between items-center mb-3 shrink-0">
                <h3 className="text-xs font-black text-slate-300 uppercase tracking-widest flex items-center gap-2">
                  <MessageSquare className={`w-4 h-4 ${getAccentText()}`} /> Lobby Chat
                </h3>
                {/* Close/Hide Button for Lobby Chat to make it beautifully floating & collapsible */}
                <button 
                  onClick={() => setLobbyChatOpen(false)} 
                  className="text-xs text-slate-400 hover:text-white px-2.5 py-1 bg-slate-700/40 rounded-lg hover:bg-slate-700 transition-colors"
                >
                  Hide
                </button>
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto pr-2 flex flex-col-reverse scrollbar-thin scrollbar-thumb-slate-700 mb-3 min-h-0">
                {chats.length === 0 ? (
                  <div className="my-auto text-center text-slate-500 text-xs py-10">
                    <MessageSquare className="w-8 h-8 mx-auto mb-2 text-slate-600 opacity-60" />
                    <span>No messages yet. Say hello to other players!</span>
                  </div>
                ) : (
                  [...chats].reverse().map(chat => (
                    <div key={chat.id} className={`flex gap-2 max-w-[90%] ${chat.senderId === initialSettings.localPlayerId ? 'self-end flex-row-reverse' : 'self-start'}`}>
                      <div className="w-6 h-6 rounded-full bg-slate-700 border border-white/10 flex-shrink-0 flex items-center justify-center overflow-hidden">
                        {chat.senderAvatar ? (
                          chat.senderAvatar.length > 10 ? (
                            <img src={chat.senderAvatar} alt="Avatar" className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-[11px] font-emoji">{chat.senderAvatar}</span>
                          )
                        ) : (
                          <span className="text-[11px]">😎</span>
                        )}
                      </div>
                      <div className={`text-[11px] p-2 rounded-xl border ${chat.senderId === initialSettings.localPlayerId ? 'bg-indigo-600/10 border-indigo-500/20 rounded-tr-none' : 'bg-slate-900/60 border-white/5 rounded-tl-none'} flex flex-col gap-0.5 shadow-inner flex-1 min-w-0`}>
                        <div className="flex justify-between items-center gap-2">
                          <span className={`font-extrabold truncate ${chat.senderId === initialSettings.localPlayerId ? getAccentText() : 'text-blue-400'}`}>
                            {chat.senderName}
                          </span>
                          <span className="text-[8px] text-slate-500 shrink-0 font-medium">
                            {new Date(chat.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-slate-200 font-medium break-all whitespace-pre-wrap">{chat.text}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSendChat} className="shrink-0 flex flex-col gap-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Type a message to other players..."
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    className="flex-1 bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                  />
                  <button type="submit" className={`${getAccentBg()} hover:opacity-90 text-white px-3 py-2 rounded-xl transition-all font-bold text-xs flex items-center justify-center`}>
                    Send
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {!lobbyChatOpen && (
            <motion.button
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              onClick={() => setLobbyChatOpen(true)}
              className="fixed bottom-6 right-6 bg-indigo-600 hover:bg-indigo-500 text-white p-4 rounded-full shadow-2xl hover:scale-110 active:scale-95 transition-all flex items-center justify-center z-50 border border-white/10 animate-bounce"
            >
              <MessageSquare className="w-6 h-6" />
              {chats.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[9px] font-black w-5 h-5 rounded-full flex items-center justify-center border-2 border-slate-900">
                  {chats.length}
                </span>
              )}
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    );
  }

  const getTableBgColor = () => {
    const color = gameState.settings.tableColor || 'emerald-600';
    if (color.includes('red')) return '#450a0a';
    if (color.includes('orange')) return '#431407';
    if (color.includes('amber')) return '#451a03';
    if (color.includes('yellow')) return '#422006';
    if (color.includes('lime')) return '#1a2e05';
    if (color.includes('green')) return '#052e16';
    if (color.includes('emerald')) return '#022c22';
    if (color.includes('teal')) return '#042f2e';
    if (color.includes('cyan')) return '#083344';
    if (color.includes('sky')) return '#0c4a6e';
    if (color.includes('blue')) return '#1e3a8a';
    if (color.includes('indigo')) return '#312e81';
    if (color.includes('violet')) return '#2e1065';
    if (color.includes('purple')) return '#3b0764';
    if (color.includes('fuchsia')) return '#4a044e';
    if (color.includes('pink')) return '#500724';
    if (color.includes('slate')) return '#0f172a';
    return '#022c22';
  };

  const otherPlayers = gameState.players.filter(p => p.id !== initialSettings.localPlayerId);
  const userPlayer = gameState.players.find(p => p.id === initialSettings.localPlayerId) || gameState.players.find(p => !p.isAI) || gameState.players[0];

  return (
    <MotionConfig reducedMotion={isMobile ? "always" : "user"}>
      <div className="flex h-screen bg-slate-900 overflow-hidden font-sans text-white select-none w-full relative">
        {/* Left Sidebar (Drawer) */}
      <AnimatePresence>
        {leftSidebarOpen && (
          <>
            {/* Backdrop for absolute sidebar on mobile/tablet */}
            <div className="lg:hidden fixed inset-0 bg-black/50 z-40 backdrop-blur-xs" onClick={() => setLeftSidebarOpen(false)} />
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 256, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className="flex-shrink-0 bg-slate-800/95 lg:bg-slate-800/30 border-r border-white/5 flex flex-col z-50 h-full backdrop-blur-xl absolute lg:relative overflow-hidden shadow-2xl"
            >
              <div className="w-64 p-4 flex flex-col gap-5 h-full overflow-y-auto overflow-x-hidden">
                {/* User Profile Section */}
                <div className="bg-slate-900/40 border border-white/5 rounded-2xl p-4 flex items-center gap-3 shadow-inner shrink-0">
                  <div className="w-12 h-12 rounded-xl bg-slate-800 border border-white/10 flex-shrink-0 flex items-center justify-center overflow-hidden relative shadow-md">
                    {initialSettings.playerAvatar && initialSettings.playerAvatar.length > 10 ? (
                      <img src={initialSettings.playerAvatar} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-2xl font-emoji">{initialSettings.playerAvatar || '😎'}</span>
                    )}
                    <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-slate-800 shadow" title="Online" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[9px] font-black uppercase text-slate-400 tracking-widest">My Profile</div>
                    <div className="text-sm font-extrabold text-white truncate">{initialSettings.playerName || 'You'}</div>
                    <div className="text-[9px] text-emerald-400 font-bold flex items-center gap-1 mt-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse inline-block" /> Ready
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Customization</h3>
                    <button onClick={() => setLeftSidebarOpen(false)} className="text-slate-500 hover:text-white lg:hidden p-2 text-sm font-bold">✕</button>
                  </div>
                <div className="space-y-3">
                  <div className="p-3 bg-slate-700/40 rounded-xl border border-white/5">
                    <span className="text-xs block text-slate-400 mb-2 font-bold uppercase">App Theme</span>
                    <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
                      {['slate', 'cosmic', 'nature', 'cyberpunk', 'midnight', 'sunset', 'ocean', 'royal'].map(theme => (
                        <button
                          key={theme}
                          onClick={() => setGameState(s => ({ ...s, settings: { ...s.settings, appTheme: theme as any } }))}
                          className={`text-[9px] font-bold uppercase py-1 px-2 rounded border ${gameState.settings.appTheme === theme ? `${getAccentBg()} text-white ${getAccentBorder()}` : 'bg-slate-800 text-slate-400 border-white/5 hover:border-white/20'}`}
                        >
                          {theme}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="p-3 bg-slate-700/40 rounded-xl border border-white/5">
                    <span className="text-xs block text-slate-400 mb-2">Table Color</span>
                    <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar">
                      {ACCENT_COLORS.map(color => (
                        <div 
                          key={color}
                          onClick={() => setGameState(s => ({ ...s, settings: { ...s.settings, tableColor: color } }))}
                          className={`w-6 h-6 shrink-0 rounded-full cursor-pointer ${getAccentClasses(color).split(' ')[2]} ${gameState.settings.tableColor === color ? `ring-2 ring-offset-2 ring-offset-slate-900 ${getAccentClasses(color).split(' ')[3]}` : 'border-2 border-transparent'}`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="p-3 bg-slate-700/40 rounded-xl border border-white/5">
                    <span className="text-xs block text-slate-400 mb-2 font-bold uppercase">Accent Color</span>
                    <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar">
                      {ACCENT_COLORS.map(color => (
                        <div 
                          key={color}
                          onClick={() => setGameState(s => ({ ...s, settings: { ...s.settings, accentColor: color } }))}
                          className={`w-5 h-5 shrink-0 rounded-full cursor-pointer ${getAccentClasses(color).split(' ')[2]} ${gameState.settings.accentColor === color ? `ring-2 ring-offset-2 ring-offset-slate-800 ${getAccentClasses(color).split(' ')[3]}` : 'border border-white/20'}`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="p-3 bg-slate-700/40 rounded-xl border border-white/5">
                    <span className="text-xs block text-slate-400 mb-2 font-bold uppercase">Card Style</span>
                    <div className="flex items-center justify-between gap-4 py-4">
                      <button onClick={() => {
                        const CARD_STYLES = ['classic', 'modern', 'minimal', 'retro', 'glass', 'neon', 'outline', 'brutalist', '3d', 'gradient', 'pastel', 'dark', 'wood', 'space', 'holographic', 'pixel', 'cyberpunk', 'paper', 'goth', 'gold', ...getUnlockedRewards().cardStyles];
                        const idx = CARD_STYLES.indexOf(gameState.settings.cardStyle);
                        const prev = (idx - 1 + CARD_STYLES.length) % CARD_STYLES.length;
                        setGameState(s => ({ ...s, settings: { ...s.settings, cardStyle: CARD_STYLES[prev] } }));
                      }} className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-white transition-colors">
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <div className="flex-1 flex justify-center perspective-1000">
                        <UnoCard
                          card={{ id: 'preview', color: 'red', value: 'draw2' }}
                          cardStyle={gameState.settings.cardStyle}
                          disabled={true}
                          className="pointer-events-none transform scale-75 sm:scale-100"
                        />
                      </div>
                      <button onClick={() => {
                        const CARD_STYLES = ['classic', 'modern', 'minimal', 'retro', 'glass', 'neon', 'outline', 'brutalist', '3d', 'gradient', 'pastel', 'dark', 'wood', 'space', 'holographic', 'pixel', 'cyberpunk', 'paper', 'goth', 'gold', ...getUnlockedRewards().cardStyles];
                        const idx = CARD_STYLES.indexOf(gameState.settings.cardStyle);
                        const next = (idx + 1) % CARD_STYLES.length;
                        setGameState(s => ({ ...s, settings: { ...s.settings, cardStyle: CARD_STYLES[next] } }));
                      }} className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-white transition-colors">
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">Active Rules</h3>
                <div className="space-y-2">
                  <div className={`flex justify-between items-center px-3 py-2 bg-slate-700/20 rounded-lg text-sm ${!gameState.settings.stacking && 'opacity-50'}`}>
                    <span>Stack +2 / +4</span>
                    <div className={`w-10 h-5 rounded-full relative ${gameState.settings.stacking ? 'bg-emerald-500' : 'bg-slate-600'}`}>
                      <div className={`w-3 h-3 bg-white rounded-full absolute top-1 ${gameState.settings.stacking ? 'right-1' : 'left-1'}`}></div>
                    </div>
                  </div>
                  <div className={`flex justify-between items-center px-3 py-2 bg-slate-700/20 rounded-lg text-sm ${!gameState.settings.drawUntilPlayable && 'opacity-50'}`}>
                    <span>Draw Until Play</span>
                    <div className={`w-10 h-5 rounded-full relative ${gameState.settings.drawUntilPlayable ? 'bg-emerald-500' : 'bg-slate-600'}`}>
                      <div className={`w-3 h-3 bg-white rounded-full absolute top-1 ${gameState.settings.drawUntilPlayable ? 'right-1' : 'left-1'}`}></div>
                    </div>
                  </div>
                  <div className={`flex justify-between items-center px-3 py-2 bg-slate-700/20 rounded-lg text-sm ${!gameState.settings.jumpIn && 'opacity-50'}`}>
                    <span>Jump-In</span>
                    <div className={`w-10 h-5 rounded-full relative ${gameState.settings.jumpIn ? 'bg-emerald-500' : 'bg-slate-600'}`}>
                      <div className={`w-3 h-3 bg-white rounded-full absolute top-1 ${gameState.settings.jumpIn ? 'right-1' : 'left-1'}`}></div>
                    </div>
                  </div>
                  <div className={`flex justify-between items-center px-3 py-2 bg-slate-700/20 rounded-lg text-sm ${!gameState.settings.sevenZero && 'opacity-50'}`}>
                    <span>7-0 Swap</span>
                    <div className={`w-10 h-5 rounded-full relative ${gameState.settings.sevenZero ? 'bg-emerald-500' : 'bg-slate-600'}`}>
                      <div className={`w-3 h-3 bg-white rounded-full absolute top-1 ${gameState.settings.sevenZero ? 'right-1' : 'left-1'}`}></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Game Area */}
      <div className="flex-1 flex flex-col relative h-full min-w-0">
        {/* Dynamic Abstract Background based on current color */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div 
            className="absolute inset-0 transition-colors duration-1000"
            style={{ 
              background: `radial-gradient(ellipse at center, ${getTableBgColor()} 0%, ${
                gameState.settings.appTheme === 'cosmic' ? '#0b041a' :
                gameState.settings.appTheme === 'nature' ? '#022c22' :
                gameState.settings.appTheme === 'cyberpunk' ? '#2a041f' :
                gameState.settings.appTheme === 'midnight' ? '#000000' :
                gameState.settings.appTheme === 'sunset' ? '#1e0b04' :
                gameState.settings.appTheme === 'ocean' ? '#04172a' :
                gameState.settings.appTheme === 'royal' ? '#18042a' :
                '#0f172a' // slate
              } 100%)` 
            }}
          />
          <motion.div 
            animate={{ 
              backgroundColor: gameState.currentColor === 'red' ? '#881337' : gameState.currentColor === 'yellow' ? '#78350f' : gameState.currentColor === 'green' ? '#064e3b' : gameState.currentColor === 'blue' ? '#1e3a8a' : '#1e293b' 
            }}
            transition={{ duration: 1.5 }}
            className={`absolute inset-0 ${gameState.settings.appTheme === 'cyberpunk' ? 'opacity-60' : 'opacity-40'} mix-blend-overlay hidden sm:block`}
          />
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4IiBoZWlnaHQ9IjgiPjxyZWN0IHdpZHRoPSI4IiBoZWlnaHQ9IjgiIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSIvPjwvc3ZnPg==')] opacity-30" />
          
          <motion.div 
            animate={{ 
              background: gameState.currentColor === 'red' ? 'radial-gradient(circle at 50% 50%, #f43f5e 0%, transparent 60%)' : gameState.currentColor === 'yellow' ? 'radial-gradient(circle at 50% 50%, #fbbf24 0%, transparent 60%)' : gameState.currentColor === 'green' ? 'radial-gradient(circle at 50% 50%, #10b981 0%, transparent 60%)' : gameState.currentColor === 'blue' ? 'radial-gradient(circle at 50% 50%, #3b82f6 0%, transparent 60%)' : 'radial-gradient(circle at 50% 50%, #64748b 0%, transparent 60%)' 
            }}
            transition={{ duration: 1 }}
            className={`absolute -top-1/2 -left-1/2 w-[200%] h-[200%] ${gameState.settings.appTheme === 'cosmic' ? 'opacity-40' : 'opacity-20'} blur-3xl pointer-events-none hidden sm:block`}
          />
        </div>

        {/* Header */}
        <header className="h-16 flex items-center justify-between px-4 sm:px-6 z-20 relative bg-slate-900/40 backdrop-blur-md border-b border-white/10">
          <div className="flex items-center gap-3">
            {!leftSidebarOpen && (
              <button onClick={() => setLeftSidebarOpen(true)} className="p-2 hover:bg-white/10 rounded-xl transition-colors">
                <Menu className="w-5 h-5 text-slate-200" />
              </button>
            )}
            <div className="w-10 h-10 bg-gradient-to-br from-rose-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-rose-500/20 border border-white/20">
               <span className="font-black text-xl text-white tracking-tighter">U</span>
            </div>
            <div className="hidden sm:block">
               <h1 className="text-lg font-black tracking-tight text-white leading-none">UNO <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-rose-400 italic">PRO</span></h1>
               {gameState.settings.multiplayerEnabled ? (
                 <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1 mt-0.5">
                    <Globe className="w-3 h-3" /> ROOM: {gameState.settings.roomId}
                 </div>
               ) : (
                 <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1 mt-0.5">
                    <Users className="w-3 h-3" /> LOCAL VS AI
                 </div>
               )}
            </div>
          </div>
          
          <div className="flex gap-2 sm:gap-3 items-center">
             <div className="bg-black/40 px-3 py-1.5 rounded-xl border border-white/10 flex items-center gap-2 shadow-inner">
               <span className="text-slate-400 text-[10px] sm:text-xs font-bold uppercase hidden sm:inline">Flow</span>
               <motion.div
                 animate={{ rotate: gameState.direction === 1 ? 360 : -360 }}
                 transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
               >
                 <RefreshCw className={`w-4 h-4 ${gameState.direction === 1 ? 'text-emerald-400' : 'text-amber-400'}`} />
               </motion.div>
             </div>
             
             {!rightSidebarOpen && (
              <button onClick={() => setRightSidebarOpen(true)} className="p-2 hover:bg-white/10 rounded-xl transition-colors relative">
                <MessageSquare className="w-5 h-5 text-slate-200" />
                <span className={`absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full border border-slate-900 ${!isMobile ? 'animate-pulse' : ''}`}></span>
              </button>
             )}
             
             <button onClick={onEndGame} className="p-2 hover:bg-rose-500/20 hover:text-rose-400 rounded-xl transition-colors sm:block relative z-50 text-slate-300">
               <LogOut className="w-5 h-5" />
             </button>
          </div>
        </header>

        {/* Floating Chats (Danmaku) */}
        {gameState.status !== 'gameOver' && gameState.status !== 'roundOver' && (
          <div className="absolute inset-0 pointer-events-none z-40 overflow-hidden">
            <AnimatePresence>
              {floatingChats.map(chat => (
                <motion.div 
                  key={chat.id}
                  initial={{ left: '100%', x: 0, opacity: 1 }}
                  animate={{ left: '-50%', x: '-100%', opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 7, ease: "linear" }}
                  className="absolute whitespace-nowrap z-50 pointer-events-none"
                  style={{ top: `${chat.top}%` }}
                >
                   <div className={`bg-slate-900/80 backdrop-blur-md border border-${getAccentBorder().split('-')[1]}-500/50 text-white px-5 py-3 rounded-full shadow-2xl flex items-center gap-3 text-lg sm:text-2xl`}>
                      <span className={`font-black ${getAccentText()}`}>{chat.senderName}:</span>
                      <span className="text-white font-emoji font-bold">{chat.text}</span>
                   </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}

        {/* Play Canvas */}
        <main className="flex-1 relative flex flex-col items-center min-h-0 overflow-hidden">
          
          {/* FLOATING USER PROFILE CARD (TOP-LEFT, BELOW UNO PRO) */}
          <div className="absolute top-4 left-4 z-20 flex items-center gap-2 sm:gap-3 bg-slate-900/85 backdrop-blur-md border border-white/10 rounded-xl sm:rounded-2xl p-2 sm:p-3 shadow-2xl">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-slate-800 border border-white/10 flex-shrink-0 flex items-center justify-center overflow-hidden relative shadow-md">
              {initialSettings.playerAvatar && initialSettings.playerAvatar.length > 10 ? (
                <img src={initialSettings.playerAvatar} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <span className="text-lg sm:text-xl font-emoji">{initialSettings.playerAvatar || '😎'}</span>
              )}
              <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-slate-800 shadow" />
            </div>
            <div className="min-w-[60px] sm:min-w-[80px]">
              <div className="text-[7px] sm:text-[8px] font-black uppercase text-slate-400 tracking-widest leading-none">Your Profile</div>
              <div className="text-[10px] sm:text-xs font-extrabold text-white truncate max-w-[80px] sm:max-w-[100px] mt-0.5">{initialSettings.playerName || 'You'}</div>
              <div className="text-[8px] sm:text-[9px] font-bold flex items-center gap-1 mt-0.5">
                {isCurrentPlayerLocalUser ? (
                  <span className="text-emerald-400 animate-pulse flex items-center gap-1 leading-none">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" /> YOUR TURN
                  </span>
                ) : (
                  <span className="text-slate-400 flex items-center gap-1 leading-none">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-500 inline-block" /> PLAYING
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* FLOATING ACTIVE EFFECTS CARD PANEL (RIGHT CENTER) */}
          <div className="absolute right-1.5 xs:right-2 sm:right-4 top-[35%] sm:top-1/2 sm:-translate-y-1/2 z-20 flex flex-col items-end gap-1.5 sm:gap-2 pointer-events-none scale-[0.6] xs:scale-[0.7] sm:scale-[0.85] md:scale-100 origin-right transition-all duration-300">
            {/* Play Flow Card */}
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-slate-900/85 backdrop-blur-md border border-white/10 rounded-xl p-2 sm:p-2.5 shadow-2xl flex items-center gap-2 max-w-[140px] sm:max-w-none"
            >
              <div className={`w-6 h-9 sm:w-8 sm:h-12 rounded-md ${gameState.direction === 1 ? 'bg-gradient-to-br from-emerald-500 to-teal-600' : 'bg-gradient-to-br from-amber-500 to-orange-600'} flex flex-col items-center justify-center text-white border border-white/20 shadow-md relative overflow-hidden shrink-0`}>
                <div className="absolute inset-0 bg-white/5" />
                <motion.div
                  animate={{ rotate: gameState.direction === 1 ? 360 : -360 }}
                  transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
                >
                  <RefreshCw className="w-3 h-3 sm:w-4 sm:h-4 text-white" />
                </motion.div>
              </div>
              <div className="leading-tight pr-1">
                <div className="text-[7px] font-black uppercase text-slate-400 tracking-widest">Rotation</div>
                <div className="text-[9px] sm:text-[10px] font-extrabold text-white mt-0.5 whitespace-nowrap">
                  {gameState.direction === 1 ? 'CLOCKWISE' : 'REVERSED'}
                </div>
              </div>
            </motion.div>

            {/* Active Accumulator Card */}
            {gameState.drawAccumulator > 0 && (
              <motion.div 
                initial={{ opacity: 0, x: 20, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 20, scale: 0.9 }}
                className="bg-slate-900/85 backdrop-blur-md border border-rose-500/30 rounded-xl p-2 sm:p-2.5 shadow-2xl flex items-center gap-2 max-w-[140px] sm:max-w-none animate-pulse"
              >
                <div className="w-6 h-9 sm:w-8 sm:h-12 rounded-md bg-gradient-to-br from-rose-600 to-red-700 flex items-center justify-center text-white border border-white/20 shadow-md shrink-0">
                  <span className="text-[10px] sm:text-xs font-black">+{gameState.drawAccumulator}</span>
                </div>
                <div className="leading-tight pr-1">
                  <div className="text-[7px] font-black uppercase text-rose-400 tracking-widest">Stacking</div>
                  <div className="text-[9px] sm:text-[10px] font-extrabold text-rose-200 mt-0.5 whitespace-nowrap">
                    PENALTY ACTIVE
                  </div>
                </div>
              </motion.div>
            )}

            {/* Active Action Card */}
            {topCard && ['skip', 'reverse', 'draw2', 'wildDraw4'].includes(topCard.value) && (
              <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="bg-slate-900/85 backdrop-blur-md border border-white/10 rounded-xl p-2 sm:p-2.5 shadow-2xl flex items-center gap-2 max-w-[140px] sm:max-w-none"
              >
                <div className="w-6 h-9 sm:w-8 sm:h-12 rounded-md bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white border border-white/20 shadow-md shrink-0">
                  <span className="text-[8px] sm:text-[10px] font-black uppercase tracking-tighter">
                    {topCard.value === 'wildDraw4' ? '+4' : topCard.value === 'draw2' ? '+2' : topCard.value.toUpperCase()}
                  </span>
                </div>
                <div className="leading-tight pr-1">
                  <div className="text-[7px] font-black uppercase text-indigo-400 tracking-widest">Last Effect</div>
                  <div className="text-[9px] sm:text-[10px] font-extrabold text-indigo-200 mt-0.5 uppercase whitespace-nowrap">
                    {topCard.value === 'wildDraw4' ? 'WILD +4' : topCard.value === 'draw2' ? 'DRAW +2' : topCard.value}
                  </div>
                </div>
              </motion.div>
            )}
          </div>
          
          {/* BOOM EVENT OVERLAY */}
          <AnimatePresence>
            {boomEvent && (
              <motion.div 
                initial={boomEvent.type === 'toast' ? { opacity: 0, x: 50, scale: 0.9 } : { opacity: 0, scale: 0.5, rotate: -10 }}
                animate={boomEvent.type === 'toast' ? { opacity: 1, x: 0, scale: 1 } : { opacity: 1, scale: 1, rotate: 0 }}
                exit={boomEvent.type === 'toast' ? { opacity: 0, x: 50, scale: 0.9 } : { opacity: 0, scale: 1.5, filter: "blur(10px)" }}
                transition={{ type: "spring", damping: 12, stiffness: 200 }}
                className={`absolute z-[100] flex pointer-events-none ${boomEvent.type === 'toast' ? 'top-[72px] sm:top-20 right-2 sm:right-4 left-2 sm:left-auto items-start justify-end scale-[0.7] xs:scale-[0.8] sm:scale-[0.9] md:scale-100 origin-top-right transition-all duration-300' : 'inset-0 items-center justify-center backdrop-blur-sm bg-black/40 p-4'}`}
              >
                <div className={`bg-slate-900 border-2 sm:border-4 border-white ${boomEvent.type === 'toast' ? 'p-2 sm:p-3 px-3 sm:px-5 rounded-xl sm:rounded-2xl flex-row shadow-xl w-full sm:max-w-sm' : 'p-6 sm:p-8 rounded-2xl sm:rounded-3xl flex-col shadow-2xl max-w-[90%] sm:max-w-md'} flex items-center transform ${getAccentRing()}`}>
                  <motion.div 
                    initial={boomEvent.type === 'toast' ? {} : { y: -50, opacity: 0 }}
                    animate={boomEvent.type === 'toast' ? {} : { y: 0, opacity: 1 }}
                    transition={{ delay: 0.2 }}
                    className={`flex items-center ${boomEvent.type === 'toast' ? 'gap-2 sm:gap-3 shrink-0' : 'gap-3 sm:gap-4 mb-4 sm:mb-6'}`}
                  >
                    {boomEvent.playerAvatar && (
                      <div className={`${boomEvent.type === 'toast' ? 'w-8 h-8 sm:w-10 sm:h-10 text-base sm:text-xl' : 'w-12 h-12 sm:w-16 sm:h-16 text-2xl sm:text-4xl'} rounded-full bg-slate-800 border sm:border-2 border-white flex items-center justify-center shadow-inner overflow-hidden font-emoji shrink-0`}>
                        {boomEvent.playerAvatar.length > 10 ? <img src={boomEvent.playerAvatar} className="w-full h-full object-cover" /> : boomEvent.playerAvatar}
                      </div>
                    )}
                    <div className="flex flex-col justify-center">
                      <h2 className={`${boomEvent.type === 'toast' ? 'text-lg sm:text-2xl' : 'text-2xl sm:text-5xl'} font-black italic tracking-tighter ${getAccentText()} drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)] uppercase leading-none`}>{boomEvent.title}</h2>
                      {boomEvent.playerName && <p className="text-white text-[10px] sm:text-xs font-bold opacity-80 leading-none mt-1">{boomEvent.playerName}</p>}
                    </div>
                  </motion.div>
                  
                  {boomEvent.type === 'toast' && boomEvent.message && (
                     <div className="ml-3 sm:ml-4 pl-3 sm:pl-4 border-l border-white/20 shrink-1 min-w-0">
                          <p className="text-[10px] sm:text-xs text-white font-black uppercase tracking-wider leading-tight line-clamp-2">{boomEvent.message}</p>
                     </div>
                  )}

                  {boomEvent.type !== 'toast' && boomEvent.highlightCard && (
                    <motion.div
                      initial={{ scale: 0, rotate: 180 }}
                      animate={{ scale: 1.2, rotate: 0 }}
                      transition={{ type: "spring", delay: 0.3, damping: 10 }}
                      className="my-3 sm:my-4"
                    >
                      <UnoCard card={boomEvent.highlightCard} cardStyle={gameState.settings.cardStyle} disabled />
                    </motion.div>
                  )}
                  
                  {boomEvent.type !== 'toast' && (
                    <motion.div 
                      initial={{ y: 50, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 0.4 }}
                      className="mt-4 sm:mt-6 bg-white/10 px-4 sm:px-6 py-1.5 rounded-full backdrop-blur-md text-center max-w-xs"
                    >
                      <p className="text-xs sm:text-sm text-white font-black uppercase tracking-widest">{boomEvent.message}</p>
                    </motion.div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Status Message */}
          <div className="absolute top-[165px] xs:top-[185px] sm:top-[220px] md:top-[255px] left-1/2 -translate-x-1/2 z-20 pointer-events-none w-full flex justify-center px-4 scale-[0.85] sm:scale-100 origin-center transition-all duration-300">
            <AnimatePresence mode="wait">
              <motion.div 
                key={gameState.message}
                initial={{ opacity: 0, y: -20, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className={`bg-slate-800/90 backdrop-blur-md ${getAccentText()} border ${getAccentBorder()}/50 px-4 sm:px-6 py-2 rounded-full font-bold shadow-2xl text-xs sm:text-sm text-center max-w-sm uppercase tracking-tight`}
              >
                {gameState.message}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Opponents (Top Avatars) */}
          <div className="w-full flex justify-center gap-3 sm:gap-6 md:gap-12 px-4 flex-wrap z-10 mt-4 sm:mt-8 md:mt-12">
             {otherPlayers.map((p, idx) => {
               const isTheirTurn = p.id === currentPlayer.id;
               const avatarEmoji = p.avatar || '🤖';
               const isMultiplayer = gameState.settings.multiplayerEnabled;
               const displayName = isMultiplayer ? (p.isAI ? `Player ${idx+1}` : p.name) : p.name;
               
               return (
                 <div key={p.id} className={`flex flex-col items-center gap-2 sm:gap-3 transition-transform duration-300 ${isTheirTurn ? 'scale-105 sm:scale-110' : 'scale-90 opacity-70'}`}>
                   <div className="relative">
                     <div className={`w-12 h-12 sm:w-16 md:w-20 sm:h-16 md:h-20 rounded-xl sm:rounded-2xl flex items-center justify-center text-xl sm:text-3xl md:text-4xl shadow-2xl transition-all duration-300 overflow-hidden ${isTheirTurn ? `bg-gradient-to-br from-slate-700 to-slate-900 ring-4 ${getAccentBorder().replace('border-', 'ring-')} ring-offset-4 ring-offset-slate-900 shadow-2xl` : 'bg-slate-800 border border-white/10 sm:border-2'}`}>
                        {/* Glass reflection */}
                        <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-white/20" />
                        {avatarEmoji.length > 10 ? (
                          <img src={avatarEmoji} alt={p.name} className="w-full h-full object-cover relative z-10" />
                        ) : (
                          <span className="relative z-10 font-emoji">{avatarEmoji}</span>
                        )}
                        {isTheirTurn && (
                           <motion.div 
                             layoutId="activeTurnIndicator"
                             className="absolute inset-0 border-2 border-white/20 rounded-2xl pointer-events-none"
                           />
                        )}
                     </div>
                     {isTheirTurn && (
                        <motion.div 
                          initial={{ scale: 0, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-amber-500 to-rose-500 text-white text-[9px] sm:text-[10px] px-3 py-1 rounded-full font-black shadow-lg shadow-rose-500/30 border border-white/20 tracking-widest uppercase whitespace-nowrap"
                        >
                          THINKING...
                        </motion.div>
                     )}
                   </div>
                   <div className="flex flex-col items-center mt-1">
                     <div className="text-[10px] sm:text-xs font-bold text-slate-300 tracking-wider bg-slate-900/50 backdrop-blur px-3 py-1 rounded-full border border-white/5 shadow-inner">
                        {displayName}
                     </div>
                     <div className="flex items-center gap-1.5 mt-2 bg-slate-900/80 px-3 py-1.5 rounded-full border border-white/10 shadow-lg">
                        <span className={`${getAccentText()} text-xs sm:text-sm font-black`}>{p.hand.length}</span>
                        <span className="text-[8px] sm:text-[9px] text-slate-400 uppercase tracking-widest font-bold">CARDS</span>
                     </div>
                   </div>
                 </div>
               )
             })}
          </div>

          {/* Center Piles */}
          <div className="relative flex items-center justify-center gap-6 sm:gap-12 my-auto">
             {/* Current Color Glow */}
             <div className={`absolute -inset-10 sm:-inset-20 rounded-full opacity-30 blur-3xl transition-colors duration-500 pointer-events-none`} 
                  style={{ backgroundColor: gameState.currentColor === 'red' ? '#f43f5e' : gameState.currentColor === 'yellow' ? '#fbbf24' : gameState.currentColor === 'green' ? '#10b981' : gameState.currentColor === 'blue' ? '#3b82f6' : 'transparent' }} />
             
             {/* Draw Pile */}
             <div className="relative group pointer-events-auto">
               {tutorialMessage && tutorialPointerType === 'draw' && (
                 <motion.div
                   initial={{ opacity: 0, y: 10, scale: 0.9 }}
                   animate={{ opacity: 1, y: 0, scale: 1 }}
                   exit={{ opacity: 0, scale: 0.9 }}
                   className="absolute -top-32 left-1/2 -translate-x-1/2 z-40 flex items-end gap-3 pointer-events-none"
                 >
                   <div className={`text-5xl drop-shadow-xl ${!isMobile ? 'animate-bounce' : ''} origin-bottom`}>
                     🦉
                   </div>
                   <div className="bg-indigo-600 text-white font-bold px-5 py-3 rounded-2xl rounded-bl-none shadow-2xl text-sm border-2 border-indigo-400 relative mb-4">
                     {tutorialMessage}
                     <div className="absolute -bottom-2 left-0 w-3 h-3 bg-indigo-600 border-b-2 border-l-2 border-indigo-400 transform -rotate-45 translate-x-1"></div>
                   </div>
                 </motion.div>
               )}
               <div className="absolute -inset-2 bg-white/5 rounded-xl blur opacity-0 group-hover:opacity-100 transition-opacity" />
               {gameState.drawPile.length > 0 && (
                  <UnoCard 
                    card={gameState.drawPile[0]} 
                    hidden 
                    onClick={() => {
                      if (isCurrentPlayerLocalUser && !gameState.hasDrawnThisTurn) handleDrawTurn();
                    }}
                    disabled={!isCurrentPlayerLocalUser || gameState.hasDrawnThisTurn}
                    cardStyle={gameState.settings.cardStyle}
                  />
               )}
               <div className="absolute -bottom-2 sm:-bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap text-center text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-900/50 rounded-full backdrop-blur px-2">
                 Draw ({gameState.drawPile.length})
               </div>
             </div>

             {/* Discard Pile */}
             <div className="relative w-16 h-24 sm:w-24 sm:h-36 pointer-events-none">
               <AnimatePresence>
                  <motion.div
                    key={topCard.id}
                    initial={{ scale: 1.5, opacity: 0, rotate: Math.random() * 30 - 15 }}
                    animate={{ scale: 1, opacity: 1, rotate: Math.random() * 10 - 5 }}
                    className="absolute inset-0 origin-center"
                  >
                    <UnoCard 
                      card={topCard.color === 'wild' ? { ...topCard, color: gameState.currentColor } : topCard} 
                      cardStyle={gameState.settings.cardStyle} 
                    />
                  </motion.div>
               </AnimatePresence>
               <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-center text-[9px] sm:text-[10px] font-bold text-emerald-400 uppercase tracking-widest bg-slate-900/50 rounded-full backdrop-blur px-2">
                 Discard ({gameState.discardPile.length})
               </div>
             </div>

             {/* UNO Buttons removed */}
          </div>
        </main>

        {/* User Hand Footer */}
        <footer className="h-40 sm:h-48 bg-slate-800/80 backdrop-blur-xl border-t border-white/10 relative z-30 flex items-end justify-center pb-6 sm:pb-8 px-4 w-full">
           
           {/* Tutorial Message Tooltip */}
           <AnimatePresence>
             {tutorialMessage && (tutorialPointerType === 'hand' || tutorialPointerType === 'pass') && (
               <motion.div
                 initial={{ opacity: 0, y: 10, scale: 0.9 }}
                 animate={{ opacity: 1, y: 0, scale: 1 }}
                 exit={{ opacity: 0, scale: 0.9 }}
                 className="absolute -top-20 left-1/2 -translate-x-1/2 z-40 flex items-end gap-3 pointer-events-none"
               >
                 <div className={`text-5xl drop-shadow-xl ${!isMobile ? 'animate-bounce' : ''} origin-bottom`}>
                   🦉
                 </div>
                 <div className="bg-indigo-600 text-white font-bold px-5 py-3 rounded-2xl rounded-bl-none shadow-2xl text-sm border-2 border-indigo-400 relative mb-4">
                   {tutorialMessage}
                   <div className="absolute -bottom-2 left-0 w-3 h-3 bg-indigo-600 border-b-2 border-l-2 border-indigo-400 transform -rotate-45 translate-x-1"></div>
                 </div>
               </motion.div>
             )}
           </AnimatePresence>

           {/* Pass Turn Button */}
           <AnimatePresence>
             {isCurrentPlayerLocalUser && gameState.hasDrawnThisTurn && !gameState.settings.drawUntilPlayable && (
               <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 20 }}
                  className="absolute -top-16 left-1/2 -translate-x-1/2 z-20 pointer-events-auto"
               >
                 <button
                   onClick={handlePass}
                   className="bg-slate-700 hover:bg-slate-600 text-white font-black py-3 px-8 rounded-full shadow-2xl shadow-slate-900/50 border border-white/10 transition-transform active:scale-95 tracking-widest whitespace-nowrap text-sm"
                 >
                   PASS TURN
                 </button>
               </motion.div>
             )}
           </AnimatePresence>

           {/* Giant UNO Action Buttons */}
           <AnimatePresence>
             {gameState.settings.manualUno && gameState.unoVulnerablePlayerId === initialSettings.localPlayerId && (
               <motion.div
                 initial={{ opacity: 0, scale: 0.5, y: 50 }}
                 animate={{ opacity: 1, scale: 1, y: 0 }}
                 exit={{ opacity: 0, scale: 0.5, y: 50 }}
                 className="absolute -top-24 left-1/2 -translate-x-1/2 z-50 pointer-events-auto"
               >
                 <button
                   onClick={handleDeclareUno}
                   className="relative group bg-gradient-to-br from-rose-500 to-red-600 text-white font-black py-4 px-12 rounded-full shadow-[0_0_40px_rgba(225,29,72,0.8)] border-4 border-white/20 transition-all hover:scale-110 active:scale-95 overflow-hidden"
                 >
                   <div className="absolute inset-0 bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity" />
                   <div className="absolute inset-0 -translate-x-full group-hover:animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/40 to-transparent" />
                   <span className="text-3xl tracking-widest drop-shadow-md relative z-10">UNO!</span>
                 </button>
               </motion.div>
             )}
             
             {gameState.settings.manualUno && gameState.unoVulnerablePlayerId && gameState.unoVulnerablePlayerId !== initialSettings.localPlayerId && (
               <motion.div
                 initial={{ opacity: 0, scale: 0.5, y: 50 }}
                 animate={{ opacity: 1, scale: 1, y: 0 }}
                 exit={{ opacity: 0, scale: 0.5, y: 50 }}
                 className="absolute -top-24 left-1/2 -translate-x-1/2 z-50 pointer-events-auto"
               >
                 <button
                   onClick={handleCatchUno}
                   className="relative group bg-gradient-to-br from-amber-400 to-orange-500 text-slate-900 font-black py-4 px-12 rounded-full shadow-[0_0_40px_rgba(251,191,36,0.8)] border-4 border-white/20 transition-all hover:scale-110 active:scale-95 overflow-hidden"
                 >
                   <div className="absolute inset-0 bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity" />
                   <div className="absolute inset-0 -translate-x-full group-hover:animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/40 to-transparent" />
                   <span className="text-2xl tracking-widest drop-shadow-sm relative z-10">CATCH UNO!</span>
                 </button>
               </motion.div>
             )}
           </AnimatePresence>

           <div className="absolute top-2 left-4 text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <span className="text-slate-300">Your Hand ({userPlayer.hand.length} Cards)</span>
              {isCurrentPlayerLocalUser && <span className="ml-2 text-emerald-400 animate-pulse">YOUR TURN</span>}
           </div>

           <div className="w-full max-w-4xl relative">
              <Hand 
                player={userPlayer}
                isCurrentPlayer={isCurrentPlayerLocalUser}
                gameState={gameState}
                onPlayCard={(card) => handlePlayCard(card, undefined, userPlayer.id)}
                hintCardId={hintCardId}
              />
           </div>
        </footer>

        {/* Game Over / Round Over Overlay */}
        <AnimatePresence>
          {(gameState.status === 'gameOver' || gameState.status === 'roundOver') && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-50 bg-slate-900/85 backdrop-blur-sm flex flex-col lg:flex-row items-center justify-center p-4 gap-6 overflow-y-auto"
            >
              <motion.div 
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                className="relative bg-slate-800/90 border border-white/10 rounded-3xl p-6 sm:p-8 max-w-lg w-full backdrop-blur-xl shadow-2xl mt-12 shrink-0"
              >
                <div className="absolute -top-12 left-1/2 -translate-x-1/2">
                   <div className="w-24 h-24 bg-gradient-to-br from-amber-400 to-rose-500 rounded-full flex items-center justify-center shadow-lg shadow-rose-500/30 border-4 border-slate-800">
                      <Trophy className="w-12 h-12 text-white" />
                   </div>
                </div>
                
                <div className="pt-8 text-center mb-6">
                  <h2 className="text-3xl sm:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-rose-500 to-indigo-500 mb-2">
                    {gameState.winner} Wins{gameState.status === 'gameOver' ? '!' : ' Round!'}
                  </h2>
                  {gameState.settings.targetScore > 0 && (
                    <p className="text-slate-400 font-medium mb-2">
                      Target Score: {gameState.settings.targetScore}
                    </p>
                  )}
                  <div className="inline-block mt-1 px-4 py-1.5 bg-rose-500/20 border border-rose-500/30 rounded-full text-rose-300 text-xs font-bold uppercase tracking-widest">
                    Winner Takes All Points!
                  </div>
                  
                  {gameState.status === 'gameOver' && gameState.selectedPunishment && (
                    <div className="mt-6 p-4 bg-rose-900/40 border border-rose-500/30 rounded-xl">
                      <div className="text-xs font-bold text-rose-400 uppercase tracking-widest mb-1">Loser Punishment</div>
                      <div className="text-white font-medium text-lg">"{gameState.selectedPunishment}"</div>
                    </div>
                  )}
                </div>

                <div className="space-y-3 mb-8 max-h-[30vh] overflow-y-auto custom-scrollbar">
                   {/* Sort players by score descending */}
                   {[...gameState.players].sort((a, b) => b.score - a.score).map((p, idx) => (
                      <div key={p.id} className="relative group overflow-hidden rounded-xl">
                        <div className={`flex justify-between items-center p-3 sm:p-4 border transition-colors relative z-10 ${
                          p.name === gameState.winner 
                            ? 'bg-amber-500/10 border-amber-500/30' 
                            : 'bg-slate-900/50 border-white/5'
                        }`}>
                          <div className="flex items-center gap-3 sm:gap-4">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${
                              idx === 0 ? 'bg-amber-500 text-amber-950 shadow-[0_0_15px_rgba(245,158,11,0.5)]' :
                              idx === 1 ? 'bg-slate-300 text-slate-900' :
                              idx === 2 ? 'bg-amber-700 text-white' :
                              'bg-slate-700 text-slate-400'
                            }`}>
                              #{idx + 1}
                            </div>
                            <div>
                              <div className={`font-bold text-sm sm:text-base ${p.name === gameState.winner ? getAccentText() : 'text-slate-200'}`}>
                                {p.name}
                              </div>
                              {p.hand.length > 0 && gameState.status !== 'gameOver' && (
                                 <div className="text-xs text-slate-400 font-medium">
                                   {p.hand.length} cards remaining
                                 </div>
                              )}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-mono text-xl sm:text-2xl font-black text-white leading-none">
                              {p.score}
                            </div>
                            <div className="text-[9px] sm:text-[10px] text-slate-500 uppercase tracking-wider font-bold mt-1">Points</div>
                          </div>
                        </div>
                        {/* Progress bar to target */}
                        {gameState.settings.targetScore > 0 && (
                          <div className="absolute bottom-0 left-0 h-1 bg-gradient-to-r from-amber-400 to-rose-500 z-20" style={{ width: `${Math.min(100, (p.score / gameState.settings.targetScore) * 100)}%` }} />
                        )}
                      </div>
                   ))}
                </div>

                {gameState.status === 'gameOver' ? (
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button 
                      onClick={onEndGame}
                      className="flex-1 relative group overflow-hidden bg-slate-700 hover:bg-slate-600 border border-white/10 text-white font-black py-4 px-6 rounded-2xl transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-amber-500 to-rose-500 opacity-0 group-hover:opacity-20 transition-opacity" />
                      <LogOut className="w-5 h-5 relative z-10" /> BACK TO MENU
                    </button>
                    <button 
                      onClick={() => setGameOverChatOpen(prev => !prev)}
                      className={`flex-1 relative group overflow-hidden border font-black py-4 px-6 rounded-2xl transition-all active:scale-[0.98] flex items-center justify-center gap-2 ${gameOverChatOpen ? `${getAccentBg()} border-transparent text-white` : 'bg-slate-800 hover:bg-slate-700 border-white/10 text-slate-300'}`}
                    >
                      <MessageSquare className="w-5 h-5" /> CHAT {chats.length > 0 && `(${chats.length})`}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    <button 
                      onClick={() => setGameState(createInitialState(gameState.settings, true, gameState.players))}
                      className="w-full relative group overflow-hidden bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-black py-4 px-6 rounded-2xl transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2"
                    >
                      <div className="absolute inset-0 bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity" />
                      START NEXT ROUND
                    </button>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <button 
                        onClick={onEndGame}
                        className="flex-1 relative group overflow-hidden bg-slate-700/50 hover:bg-slate-600/50 border border-white/10 text-slate-300 font-bold py-3 px-6 rounded-2xl transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                      >
                        <LogOut className="w-4 h-4" /> LEAVE GAME
                      </button>
                      <button 
                        onClick={() => setGameOverChatOpen(prev => !prev)}
                        className={`flex-1 relative group overflow-hidden border font-black py-3 px-6 rounded-2xl transition-all active:scale-[0.98] flex items-center justify-center gap-2 ${gameOverChatOpen ? `${getAccentBg()} border-transparent text-white` : 'bg-slate-800 hover:bg-slate-700 border-white/10 text-slate-300'}`}
                      >
                        <MessageSquare className="w-5 h-5" /> CHAT {chats.length > 0 && `(${chats.length})`}
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>

              {gameOverChatOpen && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9, x: 20 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.9, x: 20 }}
                  className="relative bg-slate-800/95 border border-white/10 rounded-3xl p-6 max-w-md w-full backdrop-blur-xl shadow-2xl flex flex-col h-[480px] lg:h-[550px]"
                >
                  <div className="flex justify-between items-center mb-4 shrink-0">
                    <h3 className="text-sm font-black text-slate-300 uppercase tracking-widest flex items-center gap-2">
                      <MessageSquare className={`w-5 h-5 ${getAccentText()}`} /> Lobby Chat
                    </h3>
                    <button onClick={() => setGameOverChatOpen(false)} className="text-slate-500 hover:text-white p-2">✕</button>
                  </div>

                  <div className="flex-1 space-y-3 overflow-y-auto pr-2 flex flex-col-reverse scrollbar-thin scrollbar-thumb-slate-700 mb-4 min-h-0">
                    {[...chats].reverse().map(chat => (
                      <div key={chat.id} className={`flex gap-2 max-w-[90%] ${chat.senderId === initialSettings.localPlayerId ? 'self-end flex-row-reverse' : 'self-start'}`}>
                        <div className="w-7 h-7 rounded-full bg-slate-700 border border-white/10 flex-shrink-0 flex items-center justify-center overflow-hidden">
                          {chat.senderAvatar ? (
                            chat.senderAvatar.length > 10 ? (
                              <img src={chat.senderAvatar} alt="Avatar" className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-sm font-emoji">{chat.senderAvatar}</span>
                            )
                          ) : (
                            <span className="text-sm">😎</span>
                          )}
                        </div>
                        <div className={`text-xs p-2.5 rounded-2xl border ${chat.senderId === initialSettings.localPlayerId ? 'bg-indigo-600/10 border-indigo-500/20 rounded-tr-none' : 'bg-slate-900/60 border-white/5 rounded-tl-none'} flex flex-col gap-1 shadow-inner flex-1 min-w-0`}>
                          <div className="flex justify-between items-center gap-2">
                            <span className={`font-extrabold truncate ${chat.senderId === initialSettings.localPlayerId ? getAccentText() : 'text-blue-400'}`}>
                              {chat.senderName}
                            </span>
                            <span className="text-[8px] text-slate-500 shrink-0 font-medium">
                              {new Date(chat.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-slate-200 font-medium break-all whitespace-pre-wrap">{chat.text}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleSendChat} className="shrink-0 flex flex-col gap-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Type a message..."
                        value={chatInput}
                        onChange={e => setChatInput(e.target.value)}
                        className="flex-1 bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                      />
                      <button type="submit" className={`${getAccentBg()} hover:opacity-80 text-white p-2 rounded-lg transition-colors`}>
                        <Play className="w-4 h-4" />
                      </button>
                    </div>
                    
                    <div className="flex flex-wrap gap-1 p-1 bg-slate-900/50 rounded-lg justify-center max-h-20 overflow-y-auto custom-scrollbar">
                      {['😂', '💀', '😭', '🤡', '🥱', '🥵', '👀', '🔥', '😡', '🙏', '🤯', '🏃', '🤫', '😎', '🎉', '🏆', '💩', '👎', '🤷‍♂️', '🤦‍♂️'].map(emoji => (
                        <button 
                          key={emoji} 
                          type="button"
                          onClick={() => setChatInput(prev => prev + emoji)}
                          className="text-lg p-1 hover:bg-white/10 rounded-md transition-colors font-emoji"
                          title="Taunt"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </form>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Right Sidebar (Log & Chat) */}
      <AnimatePresence>
        {rightSidebarOpen && (
          <>
            {/* Backdrop for absolute sidebar on mobile/tablet */}
            <div className="lg:hidden fixed inset-0 bg-black/50 z-[55] backdrop-blur-xs" onClick={() => setRightSidebarOpen(false)} />
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 256, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className="flex-shrink-0 bg-slate-800/95 lg:bg-slate-800/30 border-l border-white/5 flex flex-col z-[60] h-full backdrop-blur-xl absolute right-0 lg:relative overflow-hidden shadow-2xl"
            >
            <div className="w-64 flex-1 p-4 overflow-hidden flex flex-col h-full">
              <div className="flex justify-between items-center mb-4 shrink-0">
                <div className="flex bg-slate-900/60 p-1 rounded-xl border border-white/5 w-full mr-2">
                  <button
                    onClick={() => setSidebarTab('chat')}
                    className={`flex-1 text-center py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${sidebarTab === 'chat' ? `${getAccentBg()} text-white shadow-md` : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    💬 Chat
                  </button>
                  <button
                    onClick={() => setSidebarTab('log')}
                    className={`flex-1 text-center py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${sidebarTab === 'log' ? `${getAccentBg()} text-white shadow-md` : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    📋 Log
                  </button>
                </div>
                <button onClick={() => setRightSidebarOpen(false)} className="text-slate-500 hover:text-white p-2">✕</button>
              </div>

              {sidebarTab === 'log' ? (
                <div className="flex-1 space-y-3 overflow-y-auto pr-2 flex flex-col-reverse scrollbar-thin scrollbar-thumb-slate-700">
                  {[...gameState.log].reverse().map(entry => (
                    <div key={entry.id} className="text-xs flex gap-2">
                      <span className={`font-bold whitespace-nowrap ${entry.isSystem ? 'text-rose-400 uppercase' : 'text-blue-400'}`}>
                        {entry.playerName}{entry.isSystem ? ':' : ''}
                      </span>
                      <span className={entry.isSystem ? 'text-slate-300 italic font-medium' : 'text-slate-400'}>
                        {entry.message}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex-1 space-y-3 overflow-y-auto pr-2 flex flex-col-reverse scrollbar-thin scrollbar-thumb-slate-700">
                  {[...chats].reverse().map(chat => (
                    <div key={chat.id} className={`flex gap-2 max-w-[90%] ${chat.senderId === initialSettings.localPlayerId ? 'self-end flex-row-reverse' : 'self-start'}`}>
                      <div className="w-7 h-7 rounded-full bg-slate-700 border border-white/10 flex-shrink-0 flex items-center justify-center overflow-hidden">
                        {chat.senderAvatar ? (
                          chat.senderAvatar.length > 10 ? (
                            <img src={chat.senderAvatar} alt="Avatar" className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-sm font-emoji">{chat.senderAvatar}</span>
                          )
                        ) : (
                          <span className="text-sm">😎</span>
                        )}
                      </div>
                      <div className={`text-xs p-2.5 rounded-2xl border ${chat.senderId === initialSettings.localPlayerId ? 'bg-indigo-600/10 border-indigo-500/20 rounded-tr-none' : 'bg-slate-900/60 border-white/5 rounded-tl-none'} flex flex-col gap-1 shadow-inner flex-1 min-w-0`}>
                        <div className="flex justify-between items-center gap-2">
                          <span className={`font-extrabold truncate ${chat.senderId === initialSettings.localPlayerId ? getAccentText() : 'text-blue-400'}`}>
                            {chat.senderName}
                          </span>
                          <span className="text-[8px] text-slate-500 shrink-0 font-medium">
                            {new Date(chat.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-slate-200 font-medium break-all whitespace-pre-wrap">{chat.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
              <form onSubmit={handleSendChat} className="mt-4 shrink-0 flex flex-col gap-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Chat here..."
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    className="flex-1 bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                  <button type="submit" className={`${getAccentBg()} hover:opacity-80 text-white p-2 rounded-lg transition-colors`}>
                    <Play className="w-4 h-4" />
                  </button>
                </div>
                
                <div className="flex flex-wrap gap-1 p-1 bg-slate-900/50 rounded-lg justify-center max-h-24 overflow-y-auto custom-scrollbar">
                  {['😂', '💀', '😭', '🤡', '🥱', '🥵', '👀', '🔥', '😡', '🙏', '🤯', '🏃', '🤫', '😎', '🎉', '🏆', '💩', '👎', '🤷‍♂️', '🤦‍♂️'].map(emoji => (
                    <button 
                      key={emoji} 
                      type="button"
                      onClick={() => setChatInput(prev => prev + emoji)}
                      className="text-lg p-1 hover:bg-white/10 rounded-md transition-colors font-emoji"
                      title="Taunt"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </form>
            </div>
          </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Color Picker Modal for Wild Cards */}
      <AnimatePresence>
        {colorPickerVisible && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bottom-40 sm:bottom-48 bg-black/40 flex items-center justify-center z-40 pointer-events-auto"
          >
            {tutorialMessage && tutorialPointerType === 'color' && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="absolute top-1/4 left-1/2 -translate-x-1/2 z-50 flex items-end gap-3 pointer-events-none"
              >
                <div className={`text-5xl drop-shadow-xl ${!isMobile ? 'animate-bounce' : ''} origin-bottom`}>
                  🦉
                </div>
                <div className="bg-indigo-600 text-white font-bold px-5 py-3 rounded-2xl rounded-bl-none shadow-2xl text-sm border-2 border-indigo-400 relative mb-4">
                  {tutorialMessage}
                  <div className="absolute -bottom-2 left-0 w-3 h-3 bg-indigo-600 border-b-2 border-l-2 border-indigo-400 transform -rotate-45 translate-x-1"></div>
                </div>
              </motion.div>
            )}
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              className="bg-slate-800/90 border border-white/10 p-6 rounded-2xl shadow-2xl w-full max-w-sm backdrop-blur-md m-4"
            >
              <h3 className="text-xl font-bold text-white text-center mb-6 tracking-tight">Choose Color</h3>
              <div className="grid grid-cols-2 gap-4">
                {['red', 'yellow', 'green', 'blue'].map((color) => (
                  <button
                    key={color}
                    onClick={() => {
                      setColorPickerVisible(false);
                      if (pendingWildCard) handlePlayCard(pendingWildCard, color as Color);
                      setPendingWildCard(null);
                    }}
                    className={`h-24 rounded-xl shadow-inner transition-transform hover:scale-105 active:scale-95 border-2 border-white/20 ${color === 'red' ? 'bg-rose-500' : color === 'yellow' ? 'bg-amber-400' : color === 'green' ? 'bg-emerald-500' : 'bg-blue-500'}`}
                  />
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Warning Popup for UNO penalty */}
      <AnimatePresence>
        {gameState.warningPopup && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-slate-900 border-2 border-rose-500 p-5 sm:p-7 rounded-2xl sm:rounded-3xl shadow-[0_0_50px_rgba(244,63,94,0.3)] max-w-[90%] sm:max-w-sm w-full text-center relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-1.5 bg-rose-500" />
              <div className="w-14 h-14 sm:w-16 sm:h-16 mx-auto bg-rose-500/20 text-rose-500 rounded-full flex items-center justify-center mb-4 text-2xl sm:text-3xl">
                ⚠️
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-white mb-1.5 uppercase tracking-tight">Warning!</h3>
              <p className="text-rose-200 text-sm sm:text-base font-medium mb-6">
                {gameState.warningPopup}
              </p>
              <button
                onClick={() => setGameState(s => ({ ...s, warningPopup: null }))}
                className="w-full bg-rose-500 hover:bg-rose-400 text-white font-black py-2.5 sm:py-3 rounded-xl transition-transform active:scale-95 text-sm sm:text-base shadow-lg shadow-rose-500/20 uppercase tracking-wider"
              >
                GOT IT
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      </div>
    </MotionConfig>
  );
};
