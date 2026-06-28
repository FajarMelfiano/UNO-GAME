import React, { useState, useEffect } from 'react';
import { Player, Card as CardType, GameState } from '../types';
import { UnoCard } from './UnoCard';
import { motion, AnimatePresence } from 'motion/react';
import { canPlayCard } from '../lib/gameLogic';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface HandProps {
  player: Player;
  isCurrentPlayer: boolean;
  gameState: GameState;
  onPlayCard: (card: CardType) => void;
  hintCardId?: string;
}

export const Hand: React.FC<HandProps> = ({ player, isCurrentPlayer, gameState, onPlayCard, hintCardId }) => {
  const isUser = !player.isAI;
  
  const [page, setPage] = useState(0);
  const [maxCards, setMaxCards] = useState(8);

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      if (width < 640) {
        setMaxCards(6);
      } else if (width < 1024) {
        setMaxCards(8);
      } else {
        setMaxCards(12);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  
  useEffect(() => {
    if (page * maxCards >= player.hand.length && player.hand.length > 0) {
      setPage(Math.max(0, Math.ceil(player.hand.length / maxCards) - 1));
    }
  }, [player.hand.length, page, maxCards]);

  const visibleCards = player.hand.slice(page * maxCards, (page + 1) * maxCards);
  const totalPages = Math.ceil(player.hand.length / maxCards);

  const calculateOverlap = (index: number, total: number) => {
    const width = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const isDesktop = width >= 1024;
    const isTablet = width >= 640 && width < 1024;
    
    const maxSpread = isDesktop ? 800 : (isTablet ? 550 : 320);
    const spacing = isDesktop ? 70 : (isTablet ? 60 : 45);
    let spread = Math.min((total - 1) * spacing, maxSpread);
    if (total <= 1) return { x: 0, rotate: 0 };
    
    const offset = (index - (total - 1) / 2);
    const x = offset * (spread / Math.max(1, total - 1));
    const rotate = offset * (isDesktop ? 2.5 : (isTablet ? 3 : 4.5)); 
    
    return { x, rotate };
  };

  return (
    <div className="relative flex justify-center items-end w-full h-36">
      
      {totalPages > 1 && (
         <div className="absolute -top-12 left-0 right-0 flex justify-between px-4 z-50 pointer-events-auto">
            <button 
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0}
              className="w-10 h-10 bg-slate-800/80 hover:bg-slate-700 disabled:opacity-30 rounded-full flex items-center justify-center border border-white/10 transition-colors shadow-lg"
            >
              <ChevronLeft className="text-white w-6 h-6" />
            </button>
            <div className="bg-slate-800/80 px-4 py-1.5 rounded-full border border-white/10 text-xs font-bold text-slate-300 flex items-center shadow-lg">
               Page {page + 1} of {totalPages}
            </div>
            <button 
              onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
              disabled={page === totalPages - 1}
              className="w-10 h-10 bg-slate-800/80 hover:bg-slate-700 disabled:opacity-30 rounded-full flex items-center justify-center border border-white/10 transition-colors shadow-lg"
            >
              <ChevronRight className="text-white w-6 h-6" />
            </button>
         </div>
      )}

      <AnimatePresence mode="popLayout">
        {visibleCards.map((card, idx) => {
          const topCard = gameState.discardPile[gameState.discardPile.length - 1];
          const isExactMatch = gameState.settings.jumpIn && card.color !== 'wild' && card.color === topCard.color && card.value === topCard.value;
          const isPlayable = (isCurrentPlayer && isUser && canPlayCard(card, topCard, gameState.currentColor, gameState.drawAccumulator, gameState.settings, player.hand)) || (isUser && isExactMatch && gameState.drawAccumulator === 0);
          const { x, rotate } = calculateOverlap(idx, visibleCards.length);

          return (
            <motion.div
              key={card.id}
              initial={{ opacity: 0, y: 100, scale: 0.5 }}
              animate={{ 
                opacity: 1, 
                y: isPlayable ? -15 : 0,
                x,
                rotate,
                scale: 1,
                zIndex: idx
              }}
              exit={{ opacity: 0, scale: 0.5, y: -100 }}
              whileHover={{ 
                y: isPlayable ? -40 : -20, 
                scale: 1.15,
                zIndex: 100,
                rotate: 0,
                transition: { duration: 0.2 }
              }}
              className={`absolute pointer-events-auto origin-bottom cursor-pointer transition-shadow ${isPlayable ? 'drop-shadow-2xl' : 'drop-shadow-md'}`}
              style={{
                transformOrigin: 'bottom center',
              }}
            >
              <div className={`${hintCardId === card.id ? 'ring-4 ring-indigo-500 ring-offset-4 ring-offset-slate-900 rounded-xl animate-pulse' : ''} ${isPlayable && !hintCardId ? 'hover:ring-4 hover:ring-amber-400 hover:ring-offset-2 hover:ring-offset-slate-800 rounded-xl transition-all' : ''}`}>
                <UnoCard 
                  card={card} 
                  hidden={!isUser} 
                  disabled={isUser && !isPlayable}
                  onClick={() => {
                    if (isUser && isPlayable) {
                      onPlayCard(card);
                    }
                  }}
                  cardStyle={gameState.settings.cardStyle}
                />
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
