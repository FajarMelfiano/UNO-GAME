import React, { useState } from 'react';
import { GameSettingsMenu } from './components/GameSettings';
import { GameBoard } from './components/GameBoard';
import { GameSettings } from './types';

export default function App() {
  const [settings, setSettings] = useState<GameSettings | null>(null);

  if (!settings) {
    return <GameSettingsMenu onStart={setSettings} />;
  }

  return <GameBoard initialSettings={settings} onEndGame={() => setSettings(null)} />;
}

