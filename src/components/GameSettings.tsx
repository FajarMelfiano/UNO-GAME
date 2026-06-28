import React, { useState } from 'react';
import { GameSettings } from '../types';
import { Settings, Play, Users, Layers, Zap, User, Paintbrush, AlertOctagon, ChevronLeft, ChevronRight } from 'lucide-react';
import { ACCENT_COLORS, getAccentClasses } from '../lib/colors';
import { getUnlockedRewards, getStats, ACHIEVEMENTS } from '../lib/achievements';
import { UnoCard } from './UnoCard';
import { motion, AnimatePresence } from 'motion/react';

interface SettingsProps {
  onStart: (settings: GameSettings) => void;
}

const AVATARS = ['😎', '👻', '👽', '🤠', '🤖', '🦊', '🐼', '🐯', '🦄', '🐙', '👾', '🤡'];
const THEMES = [
  { id: 'slate', name: 'Classic Slate', colors: 'from-slate-900 to-slate-800' },
  { id: 'cosmic', name: 'Cosmic Nebula', colors: 'from-indigo-900 via-purple-900 to-black' },
  { id: 'nature', name: 'Deep Forest', colors: 'from-emerald-900 to-green-950' },
  { id: 'cyberpunk', name: 'Cyber Neon', colors: 'from-fuchsia-900 via-purple-900 to-rose-950' },
  { id: 'midnight', name: 'Midnight Pitch', colors: 'from-black to-slate-950' },
  { id: 'sunset', name: 'Sunset Orange', colors: 'from-orange-600 via-rose-600 to-amber-600' },
  { id: 'ocean', name: 'Deep Ocean', colors: 'from-cyan-900 via-blue-900 to-sky-950' },
  { id: 'royal', name: 'Royal Velvet', colors: 'from-violet-900 via-purple-900 to-fuchsia-950' },
] as const;

const BASE_CARD_STYLES = [
  'classic', 'modern', 'minimal', 'retro', 'glass',
  'neon', 'outline', 'brutalist', '3d', 'gradient',
  'pastel', 'dark', 'wood', 'space', 'holographic',
  'pixel', 'cyberpunk', 'paper', 'goth', 'gold'
];

export const GameSettingsMenu: React.FC<SettingsProps> = ({ onStart }) => {
  const [unlockedStyles, setUnlockedStyles] = useState<string[]>([]);
  const [stats, setStats] = useState<any>({});
  
  React.useEffect(() => {
    setUnlockedStyles(getUnlockedRewards().cardStyles);
    setStats(getStats());
  }, []);

  const CARD_STYLES = [...BASE_CARD_STYLES, ...unlockedStyles];
  const [settings, setSettings] = useState<GameSettings>(() => {
    const saved = localStorage.getItem('uno_settings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (!parsed.localPlayerId) parsed.localPlayerId = `player_${Math.random().toString(36).substring(2, 9)}`;
        if (!parsed.accentColor) parsed.accentColor = 'amber-500';
        return parsed;
      } catch (e) { }
    }
    return {
      stacking: true,
      drawUntilPlayable: false,
      jumpIn: false,
      sevenZero: false,
      strictPlusFour: false,
      manualUno: true,
      turnTimeLimit: 0,
      targetScore: 0,
      aiDifficulty: 'normal',
      initialCards: 7,
      numberOfOpponents: 3,
      aiSpeed: 1000,
      tableColor: 'emerald-600',
      cardStyle: 'modern',
      tutorialMode: false,
      punishments: [],
      punishmentRounds: 3,
      playerName: 'Player 1',
      playerAvatar: '😎',
      appTheme: 'slate',
      accentColor: 'amber-500',
      roomId: '',
      isHost: true,
      multiplayerEnabled: false,
      localPlayerId: `player_${Math.random().toString(36).substring(2, 9)}`,
    };
  });

  const [punishmentInput, setPunishmentInput] = useState(() => settings.punishments?.join(', ') || '');
  const [activeTab, setActiveTab] = useState<'profile' | 'rules' | 'punishments'>('profile');
  const [styleIndex, setStyleIndex] = useState(() => Math.max(0, CARD_STYLES.indexOf(settings.cardStyle || 'modern')));

  const updateSetting = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const handleStart = () => {
    const punishmentsList = punishmentInput.split(',').map(s => s.trim()).filter(s => s);
    const finalSettings = { ...settings, punishments: punishmentsList, cardStyle: CARD_STYLES[styleIndex] };
    localStorage.setItem('uno_settings', JSON.stringify(finalSettings));
    onStart(finalSettings);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxDim = 128;
          let width = img.width;
          let height = img.height;
          if (width > height) {
            if (width > maxDim) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            }
          } else {
            if (height > maxDim) {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressedBase64 = canvas.toDataURL('image/jpeg', 0.7);
            updateSetting('playerAvatar', compressedBase64);
          }
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    }
  };

  const getAccentColor = () => getAccentClasses(settings.accentColor);
  const getAccentText = () => getAccentColor().split(' ')[0];
  const getAccentBorder = () => getAccentColor().split(' ')[1];
  const getAccentBg = () => getAccentColor().split(' ')[2];
  const getAccentRing = () => getAccentColor().split(' ')[3];

  const handleNextStyle = () => {
    const next = (styleIndex + 1) % CARD_STYLES.length;
    setStyleIndex(next);
    updateSetting('cardStyle', CARD_STYLES[next]);
  };

  const handlePrevStyle = () => {
    const prev = (styleIndex - 1 + CARD_STYLES.length) % CARD_STYLES.length;
    setStyleIndex(prev);
    updateSetting('cardStyle', CARD_STYLES[prev]);
  };

  return (
    <div className={`min-h-screen bg-gradient-to-br ${THEMES.find(t => t.id === settings.appTheme)?.colors} flex items-center justify-center p-4 font-sans text-white transition-colors duration-500`}>
      <div className="bg-slate-900/60 border border-white/10 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden backdrop-blur-xl flex flex-col max-h-[90vh]">
        <div className="bg-slate-900/50 p-6 border-b border-white/10 flex items-center gap-3 shrink-0">
          <Settings className="text-amber-400 w-6 h-6" />
          <h1 className="text-2xl font-bold tracking-tight">Setup Game</h1>
        </div>
        
        <div className="flex px-2 pt-2 bg-slate-900/30 border-b border-white/5 shrink-0 gap-1 overflow-x-auto custom-scrollbar">
          <button 
            onClick={() => setActiveTab('profile')} 
            className={`flex-1 py-3 px-4 text-xs font-bold uppercase tracking-widest rounded-t-xl transition-colors whitespace-nowrap ${activeTab === 'profile' ? `bg-white/10 ${getAccentText()} border-b-2 ${getAccentBorder()}` : 'text-slate-400 hover:bg-white/5'}`}
          >
            Profile
          </button>
          <button 
            onClick={() => setActiveTab('rules')} 
            className={`flex-1 py-3 px-4 text-xs font-bold uppercase tracking-widest rounded-t-xl transition-colors whitespace-nowrap ${activeTab === 'rules' ? `bg-white/10 ${getAccentText()} border-b-2 ${getAccentBorder()}` : 'text-slate-400 hover:bg-white/5'}`}
          >
            Rules
          </button>
          <button 
            onClick={() => setActiveTab('punishments')} 
            className={`flex-1 py-3 px-4 text-xs font-bold uppercase tracking-widest rounded-t-xl transition-colors whitespace-nowrap ${activeTab === 'punishments' ? `bg-white/10 ${getAccentText()} border-b-2 ${getAccentBorder()}` : 'text-slate-400 hover:bg-white/5'}`}
          >
            Punish
          </button>
        </div>

        <div className="p-6 space-y-8 overflow-y-auto custom-scrollbar flex-1">
          
          {activeTab === 'profile' && (
            <div className="space-y-8">
              {/* Profile Setup */}
              <div className="space-y-4">
                <div className={`flex items-center gap-2 ${getAccentText()}`}>
                  <User className="w-4 h-4" />
                  <h3 className="text-xs font-black uppercase tracking-widest">Player Profile</h3>
                </div>
                
                <div className="bg-white/5 p-4 rounded-2xl border border-white/10 space-y-4">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 mb-1 block">Display Name</label>
                    <input 
                      type="text" 
                      value={settings.playerName}
                      onChange={e => updateSetting('playerName', e.target.value)}
                      maxLength={12}
                      className={`w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-transparent focus:ring-1 ${getAccentRing()} transition-all`}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 mb-2 block">Avatar</label>
                    <div className="flex flex-wrap gap-2 items-center">
                      {AVATARS.map(avatar => (
                        <button 
                          key={avatar}
                          onClick={() => updateSetting('playerAvatar', avatar)}
                          className={`text-2xl p-2 rounded-xl transition-all font-emoji ${settings.playerAvatar === avatar ? `bg-white/10 ring-2 ${getAccentRing()} scale-110` : 'hover:bg-white/10 opacity-70 hover:opacity-100'}`}
                        >
                          {avatar}
                        </button>
                      ))}
                      <div className="relative">
                        <input type="file" accept="image/*" onChange={handleImageUpload} className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10" />
                        <button className={`w-10 h-10 rounded-xl flex items-center justify-center overflow-hidden transition-all ${settings.playerAvatar.length > 10 ? `bg-white/10 ring-2 ${getAccentRing()} scale-110` : 'bg-slate-800 hover:bg-slate-700'}`}>
                          {settings.playerAvatar.length > 10 ? (
                            <img src={settings.playerAvatar} alt="Custom" className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-xl">+</span>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Theme & Customization */}
              <div className="space-y-4">
                <div className={`flex items-center gap-2 ${getAccentText()}`}>
                  <Paintbrush className="w-4 h-4" />
                  <h3 className="text-xs font-black uppercase tracking-widest">Customization</h3>
                </div>
                
                <div className="bg-white/5 p-4 rounded-2xl border border-white/10 space-y-4">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 mb-2 block">App Theme</label>
                    <div className="grid grid-cols-2 gap-2">
                      {THEMES.map(theme => (
                        <button
                          key={theme.id}
                          onClick={() => updateSetting('appTheme', theme.id as any)}
                          className={`text-xs py-2 px-3 rounded-lg border text-left transition-all ${settings.appTheme === theme.id ? `${getAccentBorder()} ${getAccentBg()}/20 text-white` : 'border-white/5 bg-slate-900 text-slate-400 hover:border-white/20'}`}
                        >
                          {theme.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 mb-2 block">Accent Color ({ACCENT_COLORS.length} Colors)</label>
                    <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar">
                      {ACCENT_COLORS.map(color => (
                        <div 
                          key={color}
                          onClick={() => updateSetting('accentColor', color)}
                          className={`w-8 h-8 rounded-full cursor-pointer transition-transform hover:scale-110 shrink-0 ${getAccentClasses(color).split(' ')[2]} ${settings.accentColor === color ? `ring-2 ring-offset-2 ring-offset-slate-900 ${getAccentClasses(color).split(' ')[3]} scale-110` : 'border border-white/20'}`}
                        />
                      ))}
                    </div>
                  </div>
                  
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 mb-2 block flex items-center justify-between">
                      <span>Card Style ({styleIndex + 1}/{CARD_STYLES.length})</span>
                      <span className="text-white bg-slate-800 px-2 py-1 rounded-md">{CARD_STYLES[styleIndex].toUpperCase()}</span>
                    </label>
                    <div className="flex items-center justify-between gap-4 py-4">
                      <button onClick={handlePrevStyle} className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-white transition-colors">
                        <ChevronLeft className="w-6 h-6" />
                      </button>
                      <div className="flex-1 flex justify-center perspective-1000">
                        <AnimatePresence mode="wait">
                          <motion.div
                            key={styleIndex}
                            initial={{ opacity: 0, x: 50, rotateY: -30 }}
                            animate={{ opacity: 1, x: 0, rotateY: 0 }}
                            exit={{ opacity: 0, x: -50, rotateY: 30 }}
                            transition={{ duration: 0.3 }}
                          >
                            <UnoCard
                              card={{ id: 'preview', color: 'red', value: 'draw2' }}
                              cardStyle={CARD_STYLES[styleIndex]}
                              disabled={true}
                              className="pointer-events-none"
                            />
                          </motion.div>
                        </AnimatePresence>
                      </div>
                      <button onClick={handleNextStyle} className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-white transition-colors">
                        <ChevronRight className="w-6 h-6" />
                      </button>
                    </div>
                  </div>
                  
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 mb-2 block">Table Color</label>
                    <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar">
                      {ACCENT_COLORS.map(color => (
                        <div 
                          key={color}
                          onClick={() => updateSetting('tableColor', color)}
                          className={`w-8 h-8 rounded-full cursor-pointer transition-transform hover:scale-110 shrink-0 ${getAccentClasses(color).split(' ')[2]} ${settings.tableColor === color ? `ring-2 ring-offset-2 ring-offset-slate-900 ${getAccentClasses(color).split(' ')[3]} scale-110` : 'border border-transparent'}`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Multiplayer & Room */}
              <div className="space-y-4">
                <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Multiplayer</h3>
                
                <label className="flex items-center justify-between cursor-pointer group bg-slate-700/20 p-3 rounded-xl border border-white/5">
                  <div>
                    <div className="text-slate-200 font-bold group-hover:text-white transition-colors">Real-Time Multiplayer</div>
                    <div className="text-xs text-slate-500">Play with friends online</div>
                  </div>
                  <div className={`w-10 h-5 rounded-full transition-colors relative ${settings.multiplayerEnabled ? getAccentBg() : 'bg-slate-600'}`} onClick={() => updateSetting('multiplayerEnabled', !settings.multiplayerEnabled)}>
                    <div className={`absolute top-1 bg-white w-3 h-3 rounded-full transition-all ${settings.multiplayerEnabled ? 'right-1' : 'left-1'}`} />
                  </div>
                </label>

                {settings.multiplayerEnabled && (
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      placeholder="Room Code (empty = create)"
                      value={settings.roomId}
                      onChange={e => {
                        updateSetting('roomId', e.target.value.toUpperCase());
                        updateSetting('isHost', e.target.value.trim() === '');
                      }}
                      className="flex-1 bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 uppercase"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'punishments' && (
            <div className="space-y-8">
              {/* Punishments */}
              <div className="space-y-4">
                <div className={`flex items-center gap-2 ${getAccentText()}`}>
                  <AlertOctagon className="w-4 h-4" />
                  <h3 className="text-xs font-black uppercase tracking-widest">Loser Punishments</h3>
                </div>
                
                <div className="bg-white/5 p-4 rounded-2xl border border-white/10 space-y-4">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 mb-1 block">Punishments (comma separated)</label>
                    <textarea 
                      value={punishmentInput}
                      onChange={e => setPunishmentInput(e.target.value)}
                      placeholder="e.g. Do 10 pushups, Buy drinks, Sing a song"
                      className={`w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-transparent focus:ring-1 ${getAccentRing()} min-h-[80px] transition-all`}
                    />
                    <p className="text-[9px] text-slate-500 mt-1">A random punishment will be selected at the end.</p>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] uppercase font-bold text-slate-400">Rounds to lose</label>
                    <input 
                      type="number"
                      min={1} max={10}
                      value={settings.punishmentRounds}
                      onChange={e => updateSetting('punishmentRounds', parseInt(e.target.value) || 1)}
                      className={`w-16 bg-slate-950 border border-white/10 rounded-lg px-2 py-1 text-center text-sm focus:outline-none focus:border-transparent focus:ring-1 ${getAccentRing()} transition-all`}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'rules' && (
            <div className="space-y-8">
              {/* Rules / AI */}
              <div className="space-y-4">
                 <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Game Settings</h3>
                 
                 {/* Opponents */}
                 <div className="space-y-3">
                   <label className="flex items-center gap-2 text-slate-300 font-medium text-sm">
                     <Users className={`w-4 h-4 ${getAccentText()}`} /> Opponents ({settings.numberOfOpponents})
                   </label>
                   <input 
                     type="range" 
                     min="1" max="3" 
                     value={settings.numberOfOpponents} 
                     onChange={e => updateSetting('numberOfOpponents', parseInt(e.target.value))}
                     className="w-full"
                     style={{ accentColor: getAccentColor().match(/ring-(\w+)-\d+/)?.[1] || 'amber' }}
                   />
                 </div>
                 
                 {/* Initial Cards */}
                 <div className="space-y-3">
                   <label className="flex items-center gap-2 text-slate-300 font-medium text-sm">
                     <Layers className={`w-4 h-4 ${getAccentText()}`} /> Initial Cards ({settings.initialCards})
                   </label>
                   <input 
                     type="range" 
                     min="5" max="15" 
                     value={settings.initialCards} 
                     onChange={e => updateSetting('initialCards', parseInt(e.target.value))}
                     className="w-full"
                     style={{ accentColor: getAccentColor().match(/ring-(\w+)-\d+/)?.[1] || 'amber' }}
                   />
                 </div>

                 {/* AI Speed */}
                 <div className="space-y-3">
                   <label className="flex items-center gap-2 text-slate-300 font-medium text-sm">
                     <Zap className={`w-4 h-4 ${getAccentText()}`} /> AI Speed
                   </label>
                   <div className="flex gap-2">
                     {[500, 1000, 1500].map(speed => (
                       <button
                         key={speed}
                         onClick={() => updateSetting('aiSpeed', speed)}
                         className={`flex-1 py-2 rounded-lg text-xs font-bold transition-colors ${settings.aiSpeed === speed ? `${getAccentBg()} text-white` : 'bg-slate-700/50 text-slate-400 hover:bg-slate-600'}`}
                       >
                         {speed === 500 ? 'FAST' : speed === 1000 ? 'NORMAL' : 'SLOW'}
                       </button>
                     ))}
                   </div>
                 </div>
                 
                 {/* AI Difficulty */}
                 <div className="space-y-3">
                    <label className="flex items-center gap-2 text-slate-300 font-medium text-sm">
                      AI Difficulty
                    </label>
                    <div className="grid grid-cols-5 gap-1">
                      {(['easy', 'normal', 'hard', 'expert', 'master'] as const).map(diff => (
                        <button 
                          key={diff}
                          onClick={() => updateSetting('aiDifficulty', diff)}
                          className={`py-2 rounded-lg text-[9px] sm:text-[10px] font-bold uppercase transition-colors ${settings.aiDifficulty === diff ? `${getAccentBg()} text-white` : 'bg-slate-700/50 text-slate-400 hover:bg-slate-600'}`}
                        >
                          {diff}
                        </button>
                      ))}
                    </div>
                 </div>
              </div>
              
              <div className="space-y-2 pt-4 border-t border-white/10">
                 <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">Active Rules</h3>
                 
                 {[
                   { key: 'stacking', name: 'Stacking (+2/+4)', desc: 'Allow playing draw cards on draw cards' },
                   { key: 'drawUntilPlayable', name: 'Draw until play', desc: 'Keep drawing cards' },
                   { key: 'jumpIn', name: 'Jump-In', desc: 'Play identical card out of turn' },
                   { key: 'sevenZero', name: '7-0 Swap', desc: '7 swaps hands, 0 passes around' },
                   { key: 'strictPlusFour', name: 'Strict +4 Rule', desc: 'Must not have matching color to play +4' },
                   { key: 'manualUno', name: 'Manual UNO!', desc: 'Must press UNO button or get +2 penalty' }
                 ].map(rule => (
                    <label key={rule.key} className="flex items-center justify-between cursor-pointer group bg-slate-700/20 p-3 rounded-xl border border-white/5">
                      <div>
                        <div className="text-slate-200 font-bold text-sm group-hover:text-white transition-colors">{rule.name}</div>
                        <div className="text-[10px] text-slate-500">{rule.desc}</div>
                      </div>
                      <div className={`w-10 h-5 rounded-full transition-colors relative ${(settings as any)[rule.key] ? getAccentBg() : 'bg-slate-600'}`} onClick={() => updateSetting(rule.key as keyof GameSettings, !(settings as any)[rule.key])}>
                        <div className={`absolute top-1 bg-white w-3 h-3 rounded-full transition-all ${(settings as any)[rule.key] ? 'right-1' : 'left-1'}`} />
                      </div>
                    </label>
                 ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 sm:p-6 bg-slate-900 border-t border-white/10 shrink-0">
          <button 
            onClick={handleStart}
            className={`w-full ${getAccentBg()} hover:opacity-90 text-white font-black py-4 px-4 rounded-2xl flex items-center justify-center gap-2 transition-transform active:scale-95 shadow-xl shadow-black/20 text-lg`}
          >
            <Play className="w-6 h-6 fill-white" /> START GAME
          </button>
        </div>
      </div>
    </div>
  );
};

