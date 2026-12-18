import React, { useState } from 'react';
import JurisActeApp from './components/JurisActeApp';
import Apk2PwaStudio from './components/Apk2PwaStudio';

export default function App() {
  const [mode, setMode] = useState<'app' | 'studio'>('app');

  if (mode === 'studio') {
    return <Apk2PwaStudio onBackToApp={() => setMode('app')} />;
  }

  return <JurisActeApp onOpenStudio={() => setMode('studio')} />;
}
