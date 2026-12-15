import { useState } from 'react';
import HistoryScreen from './HistoryScreen';
import SettingsScreen from './SettingsScreen';

/** '나' 탭: 기록·성장, 톱니 버튼으로 설정 */
export default function MoreScreen() {
  const [view, setView] = useState<'history' | 'settings'>('history');
  const open = (v: 'history' | 'settings') => {
    setView(v);
    window.scrollTo(0, 0);
  };
  return view === 'history' ? <HistoryScreen onSettings={() => open('settings')} /> : <SettingsScreen onBack={() => open('history')} />;
}
