import { useState } from 'react';
import HistoryScreen from './HistoryScreen';
import SettingsScreen from './SettingsScreen';

/** 기록과 설정을 한 탭에 */
export default function MoreScreen() {
  const [view, setView] = useState<'history' | 'settings'>('history');
  return (
    <div className="page">
      <div className="seg" style={{ alignSelf: 'flex-start' }}>
        <button className={view === 'history' ? 'on' : ''} onClick={() => setView('history')}>
          기록·통계
        </button>
        <button className={view === 'settings' ? 'on' : ''} onClick={() => setView('settings')}>
          설정
        </button>
      </div>
      {view === 'history' ? <HistoryScreen /> : <SettingsScreen />}
    </div>
  );
}
