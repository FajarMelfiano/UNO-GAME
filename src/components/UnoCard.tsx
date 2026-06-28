import React from 'react';
import { motion } from 'motion/react';
import { Card as CardType } from '../types';

interface UnoCardProps {
  card: CardType;
  hidden?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
  cardStyle?: string;
}

const colorMap = {
  red: 'bg-rose-500',
  yellow: 'bg-amber-400',
  green: 'bg-emerald-500',
  blue: 'bg-blue-500',
  wild: 'bg-slate-900'
};

const textColorMap = {
  red: 'text-rose-500',
  yellow: 'text-amber-500',
  green: 'text-emerald-500',
  blue: 'text-blue-500',
  wild: 'text-slate-900'
};

const formatValue = (value: string) => {
  switch (value) {
    case 'skip': return '⊘';
    case 'reverse': return '↺';
    case 'draw2': return '+2';
    case 'wildDraw4': return '+4';
    case 'wild': return 'W';
    default: return value;
  }
};

export const UnoCard: React.FC<UnoCardProps> = ({ card, hidden, onClick, disabled, className = '', style, cardStyle = 'modern' }) => {
  if (hidden) {
    let hiddenBg = 'bg-rose-500';
    let hiddenInner = 'text-white font-black italic text-2xl sm:text-4xl transform -rotate-45';
    let hiddenBorder = 'border-white border-2 sm:border-4';
    let text = 'U';
    
    switch (cardStyle) {
      case 'classic':
        hiddenBg = 'bg-slate-800';
        hiddenInner = 'bg-rose-500 border-2 border-white/30 rounded-[30px] w-12 h-16 sm:w-16 sm:h-24 -rotate-[20deg] flex items-center justify-center text-white font-black italic text-2xl sm:text-4xl';
        break;
      case 'minimal':
        hiddenBg = 'bg-white';
        hiddenBorder = 'border-slate-300 border';
        hiddenInner = 'text-slate-300 font-sans text-2xl';
        break;
      case 'retro':
        hiddenBg = 'bg-purple-600';
        hiddenBorder = 'border-black border-4';
        hiddenInner = 'text-black font-mono font-black text-2xl bg-yellow-400 p-1 border-2 border-black';
        text = 'UNO';
        break;
      case 'glass':
        hiddenBg = 'bg-white/10 backdrop-blur-md';
        hiddenBorder = 'border-white/20 border';
        hiddenInner = 'text-white/50 text-3xl font-thin';
        break;
      case 'neon':
        hiddenBg = 'bg-black';
        hiddenBorder = 'border-rose-500 border-2 shadow-[0_0_15px_rgba(244,63,94,0.7)]';
        hiddenInner = 'text-rose-500 font-black italic text-3xl drop-shadow-[0_0_10px_rgba(244,63,94,1)]';
        break;
      case 'outline':
        hiddenBg = 'bg-transparent';
        hiddenBorder = 'border-rose-500 border-4';
        hiddenInner = 'text-rose-500 font-black italic text-4xl';
        break;
      case 'brutalist':
        hiddenBg = 'bg-yellow-400';
        hiddenBorder = 'border-black border-[6px] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]';
        hiddenInner = 'text-black font-black uppercase text-3xl tracking-tighter';
        text = 'HIDDEN';
        break;
      case '3d':
        hiddenBg = 'bg-rose-500';
        hiddenBorder = 'border-rose-400 border-t-4 border-l-4 border-rose-700 border-b-4 border-r-4';
        hiddenInner = 'text-white font-black text-4xl shadow-inner';
        break;
      case 'gradient':
        hiddenBg = 'bg-gradient-to-br from-rose-400 to-indigo-600';
        hiddenBorder = 'border-white/50 border-2';
        hiddenInner = 'text-white font-black italic text-4xl drop-shadow-lg';
        break;
      case 'pastel':
        hiddenBg = 'bg-pink-200';
        hiddenBorder = 'border-white border-4';
        hiddenInner = 'text-pink-400 font-black italic text-4xl';
        break;
      case 'dark':
        hiddenBg = 'bg-slate-900';
        hiddenBorder = 'border-slate-700 border-2';
        hiddenInner = 'text-slate-500 font-black italic text-4xl';
        break;
      case 'wood':
        hiddenBg = 'bg-amber-800';
        hiddenBorder = 'border-amber-950 border-4';
        hiddenInner = 'text-amber-300 font-serif italic text-4xl';
        break;
      case 'space':
        hiddenBg = 'bg-black bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-indigo-900 via-black to-black';
        hiddenBorder = 'border-indigo-500/50 border-2';
        hiddenInner = 'text-indigo-300 font-light tracking-widest text-2xl';
        break;
      case 'holographic':
        hiddenBg = 'bg-gradient-to-tr from-fuchsia-400 via-cyan-400 to-yellow-400';
        hiddenBorder = 'border-white border-2';
        hiddenInner = 'text-white font-black italic text-4xl mix-blend-overlay';
        break;
      case 'pixel':
        hiddenBg = 'bg-rose-600';
        hiddenBorder = 'border-black border-4';
        hiddenInner = 'text-white font-mono font-bold text-3xl';
        break;
      case 'cyberpunk':
        hiddenBg = 'bg-yellow-400';
        hiddenBorder = 'border-cyan-400 border-2 shadow-[2px_2px_0px_0px_#ec4899]';
        hiddenInner = 'text-pink-500 font-black italic text-3xl';
        break;
      case 'paper':
        hiddenBg = 'bg-[#f4f1ea]';
        hiddenBorder = 'border-[#d4c5b0] border-2';
        hiddenInner = 'text-[#a39171] font-serif text-3xl';
        break;
      case 'goth':
        hiddenBg = 'bg-black';
        hiddenBorder = 'border-red-900 border-4';
        hiddenInner = 'text-red-700 font-serif italic text-4xl';
        break;
      case 'gold':
        hiddenBg = 'bg-gradient-to-br from-yellow-300 via-yellow-500 to-yellow-700';
        hiddenBorder = 'border-yellow-200 border-2';
        hiddenInner = 'text-yellow-900 font-black italic text-4xl';
        break;
      case 'diamond':
        hiddenBg = 'bg-cyan-100';
        hiddenBorder = 'border-cyan-300 border-4 shadow-[0_0_15px_rgba(34,211,238,0.5)]';
        hiddenInner = 'text-cyan-600 font-serif italic text-4xl';
        break;
      case 'magma':
        hiddenBg = 'bg-orange-900';
        hiddenBorder = 'border-red-500 border-2 shadow-[0_0_20px_rgba(239,68,68,0.8)]';
        hiddenInner = 'text-orange-500 font-black italic text-4xl drop-shadow-[0_0_10px_rgba(249,115,22,1)]';
        break;
      case 'matrix':
        hiddenBg = 'bg-black';
        hiddenBorder = 'border-green-500 border-2';
        hiddenInner = 'text-green-500 font-mono font-bold text-4xl drop-shadow-[0_0_8px_rgba(34,197,94,1)]';
        break;
      case 'rainbow':
        hiddenBg = 'bg-gradient-to-br from-red-500 via-yellow-500 to-purple-500';
        hiddenBorder = 'border-white border-4';
        hiddenInner = 'text-white font-black italic text-4xl drop-shadow-md';
        break;
    }

    return (
      <motion.div
        whileHover={!disabled ? { y: -10, scale: 1.05 } : {}}
        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
        className={`relative w-16 h-24 sm:w-24 sm:h-36 rounded-lg sm:rounded-xl shadow-xl flex items-center justify-center select-none overflow-hidden ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} ${hiddenBg} ${hiddenBorder} ${className}`}
        onClick={!disabled ? onClick : undefined}
        style={style}
        layout
      >
        <div className={`flex items-center justify-center ${cardStyle === 'classic' ? '' : hiddenInner}`}>
          {cardStyle === 'classic' ? <span className={hiddenInner}>{text}</span> : <span>{text}</span>}
        </div>
      </motion.div>
    );
  }

  const isWild = card.color === 'wild';
  const displayValue = formatValue(card.value);
  
  let bgClass = colorMap[card.color];
  let borderClass = 'border-white border-2 sm:border-4';
  let innerTextColor = card.color === 'yellow' ? 'text-slate-900' : 'text-white';
  let centerContent = null;
  let cornerClass = '';

  const glassBgMap: Record<string, string> = { red: 'bg-rose-500/20', yellow: 'bg-amber-500/20', green: 'bg-emerald-500/20', blue: 'bg-blue-500/20', wild: 'bg-slate-500/20' };
  const glassBorderMap: Record<string, string> = { red: 'border-rose-400/50', yellow: 'border-amber-400/50', green: 'border-emerald-400/50', blue: 'border-blue-400/50', wild: 'border-slate-400/50' };

  const shadowMap: Record<string, string> = { red: 'shadow-[0_0_15px_rgba(244,63,94,0.8)]', yellow: 'shadow-[0_0_15px_rgba(251,191,36,0.8)]', green: 'shadow-[0_0_15px_rgba(16,185,129,0.8)]', blue: 'shadow-[0_0_15px_rgba(59,130,246,0.8)]', wild: 'shadow-[0_0_15px_rgba(255,255,255,0.8)]' };
  const brutalistShadow = 'shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]';
  const brutalistBgMap: Record<string, string> = { red: 'bg-rose-500', yellow: 'bg-amber-400', green: 'bg-emerald-400', blue: 'bg-blue-400', wild: 'bg-white' };

  switch (cardStyle) {
    case 'classic':
      centerContent = (
         <div className={`absolute inset-0 flex items-center justify-center z-10`}>
           <div className="w-14 sm:w-20 h-20 sm:h-28 bg-white rounded-[100%] transform -rotate-[25deg] flex items-center justify-center shadow-inner">
             <span className={`text-4xl sm:text-6xl font-black italic drop-shadow-md transform rotate-[25deg] ${isWild ? 'text-slate-900' : colorMap[card.color].replace('bg-', 'text-')}`}>
               {displayValue}
             </span>
           </div>
         </div>
      );
      break;
    case 'minimal':
      bgClass = 'bg-white';
      borderClass = 'border-slate-200 border';
      innerTextColor = textColorMap[card.color];
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-light ${innerTextColor}`}>
              {displayValue}
           </span>
           <div className={`absolute bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full ${colorMap[card.color]}`}></div>
        </div>
      );
      break;
    case 'retro':
      borderClass = 'border-black border-[4px] sm:border-[6px]';
      innerTextColor = 'text-black';
      cornerClass = 'font-mono';
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <div className="bg-white border-4 border-black px-2 py-1 transform -rotate-6">
             <span className={`text-3xl sm:text-5xl font-mono font-black ${innerTextColor}`}>
                {displayValue}
             </span>
           </div>
        </div>
      );
      break;
    case 'glass':
      bgClass = `${glassBgMap[card.color]} backdrop-blur-xl`;
      borderClass = `${glassBorderMap[card.color]} border`;
      innerTextColor = 'text-white';
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-black italic text-transparent bg-clip-text bg-gradient-to-br from-white to-white/40 drop-shadow-lg`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    case 'neon':
      bgClass = 'bg-black';
      borderClass = `${textColorMap[card.color].replace('text-', 'border-')} border-2 ${shadowMap[card.color]}`;
      innerTextColor = textColorMap[card.color];
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-black italic ${innerTextColor} drop-shadow-[0_0_10px_currentColor]`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    case 'outline':
      bgClass = 'bg-transparent';
      borderClass = `${textColorMap[card.color].replace('text-', 'border-')} border-4`;
      innerTextColor = textColorMap[card.color];
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-black italic ${innerTextColor}`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    case 'brutalist':
      bgClass = brutalistBgMap[card.color];
      borderClass = `border-black border-[6px]`;
      innerTextColor = 'text-black';
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-black uppercase tracking-tighter ${innerTextColor}`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    case '3d':
      bgClass = colorMap[card.color];
      borderClass = `border-4 ${colorMap[card.color].replace('bg-', 'border-').replace('500', '400')} border-t-white/50 border-l-white/50 border-b-black/50 border-r-black/50`;
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-black italic text-white drop-shadow-[2px_2px_0_rgba(0,0,0,0.5)]`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    case 'gradient':
      bgClass = `bg-gradient-to-br from-white/20 to-black/20 ${colorMap[card.color]}`;
      borderClass = 'border-white/50 border-2';
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-black italic text-white drop-shadow-xl`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    case 'pastel':
      bgClass = colorMap[card.color].replace('500', '200').replace('400', '200').replace('900', '200');
      borderClass = 'border-white border-4';
      innerTextColor = textColorMap[card.color].replace('500', '400').replace('400', '400').replace('900', '400');
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-black italic ${innerTextColor}`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    case 'dark':
      bgClass = 'bg-slate-900';
      borderClass = `${textColorMap[card.color].replace('text-', 'border-')} border-2`;
      innerTextColor = textColorMap[card.color];
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-black italic ${innerTextColor}`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    case 'wood':
      bgClass = 'bg-amber-800';
      borderClass = 'border-amber-950 border-4';
      innerTextColor = textColorMap[card.color].replace('500', '300').replace('400', '300').replace('900', '300');
      cornerClass = 'font-serif';
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <div className={`w-12 sm:w-16 h-16 sm:h-24 ${colorMap[card.color]} rounded-md flex items-center justify-center border-2 border-amber-950`}>
             <span className={`text-3xl sm:text-5xl font-serif italic text-white`}>
                {displayValue}
             </span>
           </div>
        </div>
      );
      break;
    case 'space':
      bgClass = 'bg-black bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900 to-black';
      borderClass = `${textColorMap[card.color].replace('text-', 'border-')} border-2`;
      innerTextColor = textColorMap[card.color];
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-light tracking-widest ${innerTextColor} drop-shadow-[0_0_8px_currentColor]`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    case 'holographic':
      bgClass = 'bg-gradient-to-tr from-fuchsia-400 via-cyan-400 to-yellow-400';
      borderClass = 'border-white border-2';
      innerTextColor = 'text-white';
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-black italic text-white mix-blend-overlay drop-shadow-md`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    case 'pixel':
      bgClass = colorMap[card.color];
      borderClass = 'border-black border-[4px]';
      innerTextColor = 'text-white';
      cornerClass = 'font-mono';
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-mono font-bold text-white drop-shadow-[2px_2px_0_#000]`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    case 'cyberpunk':
      bgClass = colorMap[card.color];
      borderClass = 'border-yellow-400 border-2 shadow-[2px_2px_0px_0px_#ec4899]';
      innerTextColor = card.color === 'yellow' ? 'text-black' : 'text-yellow-400';
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-black italic ${innerTextColor} drop-shadow-[2px_2px_0_#ec4899]`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    case 'paper':
      bgClass = 'bg-[#f4f1ea]';
      borderClass = 'border-[#d4c5b0] border-2';
      innerTextColor = textColorMap[card.color];
      cornerClass = 'font-serif';
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-serif ${innerTextColor} mix-blend-multiply`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    case 'goth':
      bgClass = 'bg-black';
      borderClass = `${textColorMap[card.color].replace('text-', 'border-').replace('500', '900')} border-4`;
      innerTextColor = textColorMap[card.color].replace('500', '700');
      cornerClass = 'font-serif';
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-serif italic ${innerTextColor}`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    case 'gold':
      bgClass = 'bg-gradient-to-br from-yellow-300 via-yellow-500 to-yellow-700';
      borderClass = 'border-yellow-200 border-2';
      innerTextColor = 'text-yellow-900';
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <div className={`w-12 h-16 sm:w-16 sm:h-24 bg-white/20 rounded-lg flex items-center justify-center border border-yellow-200 backdrop-blur-sm`}>
             <span className={`text-4xl sm:text-6xl font-black italic text-yellow-900 drop-shadow-md`}>
                {displayValue}
             </span>
           </div>
        </div>
      );
      break;
    case 'diamond':
      bgClass = 'bg-gradient-to-tr from-cyan-100 to-white';
      borderClass = 'border-cyan-200 border-4 shadow-[inset_0_0_20px_rgba(165,243,252,0.5)]';
      innerTextColor = 'text-cyan-700';
      cornerClass = 'font-serif';
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <div className={`w-12 sm:w-16 h-16 sm:h-24 bg-white/40 rounded flex items-center justify-center border border-cyan-100 backdrop-blur-sm transform rotate-45`}>
             <span className={`text-3xl sm:text-5xl font-serif italic ${innerTextColor} transform -rotate-45 drop-shadow-sm`}>
                {displayValue}
             </span>
           </div>
        </div>
      );
      break;
    case 'magma':
      bgClass = 'bg-orange-950 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-red-900 to-orange-950';
      borderClass = 'border-orange-500 border-2 shadow-[0_0_15px_rgba(239,68,68,0.6)]';
      innerTextColor = 'text-orange-400';
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-black italic ${innerTextColor} drop-shadow-[0_0_12px_rgba(249,115,22,0.8)]`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    case 'matrix':
      bgClass = 'bg-black';
      borderClass = 'border-green-500 border-2';
      innerTextColor = 'text-green-500';
      cornerClass = 'font-mono font-bold';
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-mono font-bold ${innerTextColor} drop-shadow-[0_0_8px_rgba(34,197,94,0.8)]`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    case 'rainbow':
      bgClass = 'bg-gradient-to-br from-red-400 via-green-400 to-blue-500';
      borderClass = 'border-white border-4';
      innerTextColor = 'text-white';
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
           <span className={`text-5xl sm:text-7xl font-black italic ${innerTextColor} drop-shadow-lg`}>
              {displayValue}
           </span>
        </div>
      );
      break;
    default:
      // Modern
      centerContent = (
        <div className="absolute inset-0 flex items-center justify-center z-10">
          {isWild ? (
            <div className="relative w-12 h-16 sm:w-16 sm:h-24 border-2 sm:border-4 border-white rounded-full flex items-center justify-center bg-slate-900/50">
              <span className="text-3xl sm:text-5xl font-black text-white italic drop-shadow-md">
                {displayValue}
              </span>
            </div>
          ) : (
            <span className={`text-4xl sm:text-6xl font-black italic drop-shadow-md ${innerTextColor}`}>
              {displayValue}
            </span>
          )}
        </div>
      );
  }

  // Fix invisible text/borders for wild cards in certain themes
  if (isWild) {
    if (cardStyle === 'minimal' || cardStyle === 'paper') {
      innerTextColor = 'text-slate-900';
    } else if (cardStyle === 'neon') {
      borderClass = 'border-white border-2 shadow-[0_0_15px_rgba(255,255,255,0.8)]';
      innerTextColor = 'text-white';
    } else if (cardStyle === 'dark' || cardStyle === 'space') {
      borderClass = 'border-slate-500 border-2';
      innerTextColor = 'text-white';
    } else if (cardStyle === 'outline') {
      borderClass = 'border-white border-4';
      innerTextColor = 'text-white';
    } else if (cardStyle === 'goth') {
      borderClass = 'border-slate-500 border-4';
      innerTextColor = 'text-slate-300';
    } else if (cardStyle === 'brutalist') {
      bgClass = 'bg-black';
      borderClass = 'border-white border-[6px]';
      innerTextColor = 'text-white';
    } else if (cardStyle === 'wood') {
      innerTextColor = 'text-amber-100';
    } else if (cardStyle === 'pixel') {
      bgClass = 'bg-slate-800';
      borderClass = 'border-white border-[4px]';
    } else if (cardStyle === 'cyberpunk') {
      bgClass = 'bg-black';
      borderClass = 'border-cyan-400 border-2 shadow-[2px_2px_0px_0px_#06b6d4]';
      innerTextColor = 'text-cyan-400';
    } else if (cardStyle === 'pastel') {
      bgClass = 'bg-slate-200';
      innerTextColor = 'text-slate-600';
    }
  }

  return (
    <motion.div
      whileHover={!disabled ? { y: -20, scale: 1.1, zIndex: 50, rotate: 0 } : {}}
      whileTap={!disabled ? { scale: 0.9 } : {}}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      className={`group relative w-16 h-24 sm:w-24 sm:h-36 rounded-lg sm:rounded-xl shadow-xl select-none overflow-hidden ${bgClass} ${borderClass} ${cardStyle === 'brutalist' ? brutalistShadow : ''} ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:shadow-2xl hover:z-10'} ${className}`}
      onClick={!disabled ? onClick : undefined}
      style={style}
      layout
    >
      {isWild && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-40 sm:opacity-50 mix-blend-hard-light">
           <div className="absolute -inset-[100%] bg-[conic-gradient(from_0deg,theme(colors.rose.500),theme(colors.amber.400),theme(colors.emerald.500),theme(colors.blue.500),theme(colors.rose.500))] animate-[spin_6s_linear_infinite] blur-xl" />
        </div>
      )}

      {/* Top Left small */}
      <div className={`absolute top-1 left-1 sm:top-2 sm:left-2 ${cornerClass || 'font-black'} text-xs sm:text-xl drop-shadow-md ${innerTextColor} z-10`}>
        {displayValue}
      </div>
      
      {/* Center content */}
      {centerContent}

      {/* Bottom Right small */}
      <div className={`absolute bottom-1 right-1 sm:bottom-2 sm:right-2 ${cornerClass || 'font-black'} text-xs sm:text-xl transform rotate-180 drop-shadow-md ${innerTextColor} z-10`}>
        {displayValue}
      </div>
    </motion.div>
  );
};
