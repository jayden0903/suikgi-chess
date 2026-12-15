import { BUILD, checkForUpdate, useUpdateReady } from '../pwa';
import { useRef, useState } from 'react';
import { BOARD_THEMES, DEPTH_LABEL, updateSettings, useSettings, type BoardTheme, type Depth } from '../store/settings';
import { clearAll, exportAll, importAll } from '../store/db';
import { localDate } from '../play/useBotGame';
import { IconDownload, IconImport, IconPrev, IconShare, IconTrash } from '../ui/icons';

export default function SettingsScreen({ onBack }: { onBack: () => void }) {
  const s = useSettings();
  const [msg, setMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const [upd, setUpd] = useState<'' | 'checking' | 'latest' | 'updating' | 'offline'>('');
  const updReady = useUpdateReady();
  async function onCheck() {
    setUpd('checking');
    const r = await checkForUpdate();
    if (r === 'ready') return updReady.apply();
    setUpd(r);
  }
  const updMsg =
    upd === 'latest'
      ? '지금 최신 버전이에요.'
      : upd === 'updating'
        ? '새 버전을 받는 중이에요. 다 받으면 저절로 다시 열려요.'
        : upd === 'offline'
          ? '인터넷에 연결되지 않아 확인하지 못했어요.'
          : '';
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

  async function doExport() {
    const blob = new Blob([await exportAll()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `suikgi-backup-${localDate()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  const toggles: [keyof typeof s, string, string?][] = [
    ['coords', '좌표 표시'],
    ['showBadgesOnBoard', '보드 위에 수 분류 표시', '리뷰에서 둔 칸 옆에 ?? ! 같은 기호'],
    ['sound', '효과음'],
    ['coachMode', '실시간 코칭 기본으로 켜기', '대국 중 둘 때마다 평가'],
    ['quickBot', '봇이 바로 두기', '끄면 사람처럼 상황에 따라 생각하고 둬요'],
  ];

  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <header className="rv-head">
        <button className="icon-btn" onClick={onBack} aria-label="내 기록으로 돌아가기">
          <IconPrev size={22} />
        </button>
        <div className="rv-title">
          <h1>설정</h1>
        </div>
      </header>

      {!standalone && (
        <div className="card">
          <h3>
            <IconShare size={18} /> 앱으로 설치하기
          </h3>
          <ol className="plan">
            <li>
              iPhone·iPad: <b>Safari</b>에서 이 페이지를 열고 아래쪽 <b>공유</b> 버튼을 누르세요.
            </li>
            <li>
              <b>홈 화면에 추가</b>를 고르면 전체 화면 앱으로 실행돼요.
            </li>
            <li>PC(Chrome·Edge): 주소창 오른쪽 설치 아이콘을 누르세요.</li>
          </ol>
          <p className="muted small">설치하면 엔진까지 저장돼서 오프라인에서도 대국·리뷰·퍼즐이 돼요.</p>
        </div>
      )}

      <div className="card">
        <h3>보드</h3>
        <div className="themes">
          {(Object.keys(BOARD_THEMES) as BoardTheme[]).map((k) => {
            const t = BOARD_THEMES[k];
            return (
              <button key={k} className={'theme' + (s.boardTheme === k ? ' on' : '')} onClick={() => updateSettings({ boardTheme: k })}>
                <span className="theme-prev">
                  {[t.light, t.dark, t.dark, t.light].map((c, i) => (
                    <i key={i} style={{ background: c }} />
                  ))}
                </span>
                {t.name}
              </button>
            );
          })}
        </div>
        {toggles.map(([k, label, sub]) => (
          <label className="switch" key={k}>
            <input type="checkbox" checked={!!s[k]} onChange={(e) => updateSettings({ [k]: e.target.checked })} />
            <span>
              {label}
              {sub && <small>{sub}</small>}
            </span>
          </label>
        ))}
      </div>

      <div className="card stack">
        <h3 style={{ margin: 0 }}>분석 깊이</h3>
        <div className="seg full">
          {(Object.keys(DEPTH_LABEL) as Depth[]).map((d) => (
            <button key={d} className={s.depth === d ? 'on' : ''} onClick={() => updateSettings({ depth: d })}>
              {DEPTH_LABEL[d]}
            </button>
          ))}
        </div>
        <p className="muted small">깊을수록 정확하지만 느려요. 휴대폰은 빠름, PC는 보통을 권해요. 이미 리뷰한 게임은 리포트에서 더 깊게 다시 분석할 수 있어요.</p>
      </div>

      <div className="card stack">
        <h3 style={{ margin: 0 }}>데이터</h3>
        <p className="muted small">게임·리뷰·퍼즐은 이 기기의 브라우저 저장소에만 있어요(서버 없음). 기기를 바꿀 땐 백업을 내보내 옮기세요.</p>
        <div className="row wrap">
          <button className="btn" onClick={doExport}>
            <IconDownload size={18} /> 백업 내보내기
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            <IconImport size={18} /> 백업 가져오기
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                const n = await importAll(await f.text());
                setMsg(n > 0 ? `${n}개 게임을 가져왔어요. 학습 기록도 합쳤어요.` : '새로 가져올 게임은 없었어요. 백업에 학습 기록이 있으면 합쳤어요.');
              } catch {
                setMsg('백업 파일을 읽지 못했어요.');
              }
            }}
          />
          <button
            className="btn danger"
            onClick={async () => {
              if (!confirm('모든 게임, 리뷰, 퍼즐, 학습 기록(퍼즐 레이팅·강의·오프닝 숙련도)을 지울까요? 되돌릴 수 없어요.')) return;
              await clearAll();
              setMsg('모든 기록을 지웠어요.');
            }}
          >
            <IconTrash size={18} /> 전체 삭제
          </button>
        </div>
        {msg && <p className="small ok-text">{msg}</p>}
      </div>

      <div className="card">
        <h3>정보</h3>
        <p className="small">
          <b>수읽기</b>는 무제한 게임 리뷰 체스 코치예요. 수 분류는 한 수로 잃은 기대 점수(승률)로 정해요: 최선 0 · 훌륭함 2% 미만 · 좋음 5% 미만 · 부정확 10% 미만 · 실수 20% 미만
          · 블런더 20% 이상.
        </p>
        <p className="muted tiny" style={{ marginTop: 8 }}>
          엔진 Stockfish 19(GPLv3, stockfish.js lite WASM · 소스 github.com/official-stockfish/Stockfish, github.com/nmrugg/stockfish.js) · 규칙 chess.js(BSD-2) · 기물 그림 Colin
          M.L. Burnett(GPLv2+/BSD/GFDL) · 봇 신경망 Maia(CSSLab, GPLv3, github.com/CSSLab/maia-chess) · 퍼즐 Lichess 퍼즐 DB(CC0). chess.com과 관련 없는 독립 앱이에요.
        </p>
        <div className="ver-row">
          <span className="muted tiny">버전 {BUILD}</span>
          <button className="btn sm" disabled={upd === 'checking' || upd === 'updating'} onClick={onCheck}>
            {upd === 'checking' ? '확인 중…' : '업데이트 확인'}
          </button>
        </div>
        {updMsg && (
          <p className="small" style={{ marginTop: 6 }}>
            {updMsg}
          </p>
        )}
      </div>
    </div>
  );
}
