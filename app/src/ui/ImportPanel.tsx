import { useRef, useState } from 'react';
import { Chess, type Color } from 'chess.js';
import { findBySourceKey, movesKey, newId, saveGame, type Result } from '../store/db';
import { updateSettings, useSettings } from '../store/settings';
import { useNav } from '../nav';
import { outcome } from '../screens/review/GameRow';

interface CcGame {
  url: string;
  pgn?: string;
  time_class: string;
  end_time: number;
  white: { username: string; rating: number; result: string };
  black: { username: string; rating: number; result: string };
}

const TIME_KO: Record<string, string> = {
  bullet: '불릿',
  blitz: '블리츠',
  rapid: '래피드',
  daily: '데일리',
  classical: '클래식',
};

function ccResult(g: CcGame): Result {
  if (g.white.result === 'win') return '1-0';
  if (g.black.result === 'win') return '0-1';
  return '1/2-1/2';
}

export default function ImportPanel() {
  const nav = useNav();
  const settings = useSettings();
  const [pgn, setPgn] = useState('');
  const [src, setSrc] = useState<'cc' | 'pgn'>('cc');
  const [err, setErr] = useState('');
  const [user, setUser] = useState(settings.chesscomUser);
  const [loading, setLoading] = useState(false);
  const [games, setGames] = useState<CcGame[] | null>(null);
  const [fetchedUser, setFetchedUser] = useState('');
  const importing = useRef(false);

  async function importPgn(text: string, source: 'pgn' | 'chesscom', userColorHint?: Color, url?: string) {
    // 두 번 눌러 같은 게임이 두 번 저장되지 않게
    if (importing.current) return;
    importing.current = true;
    try {
      await importPgnInner(text, source, userColorHint, url);
    } finally {
      importing.current = false;
    }
  }

  async function importPgnInner(text: string, source: 'pgn' | 'chesscom', userColorHint?: Color, url?: string) {
    setErr('');
    const c = new Chess();
    try {
      c.loadPgn(text.trim());
    } catch (e) {
      setErr('PGN을 읽을 수 없어요: ' + (e as Error).message);
      return;
    }
    const sans = c.history();
    if (sans.length === 0) {
      setErr('수가 하나도 없는 PGN이에요.');
      return;
    }
    const key = url ?? movesKey(sans);
    const dup = await findBySourceKey(key);
    if (dup) {
      nav.go('review', { gameId: dup.id }); // 이미 불러온 게임은 다시 저장하지 않음
      return;
    }
    const h = c.getHeaders();
    const me = settings.chesscomUser.toLowerCase();
    const isMe = (name?: string) => !!name && (name === '나' || (!!me && name.toLowerCase() === me));
    const userColor: Color = userColorHint ?? (isMe(h.Black) && !isMe(h.White) ? 'b' : 'w');
    const id = newId();
    await saveGame({
      id,
      createdAt: Date.now(),
      pgn: c.pgn(),
      white: h.White && h.White !== '?' ? h.White : '백',
      black: h.Black && h.Black !== '?' ? h.Black : '흑',
      result: (['1-0', '0-1', '1/2-1/2'].includes(h.Result) ? h.Result : '*') as Result,
      userColor,
      source,
      sourceKey: key,
      termination: h.Termination,
      timeControl: h.TimeControl,
      plies: sans.length,
    });
    nav.go('review', { gameId: id });
  }

  async function fetchChesscom() {
    if (loading) return;
    const u = user.trim().toLowerCase();
    if (!/^[a-z0-9_-]{2,40}$/.test(u)) {
      setErr('아이디 형식이 올바르지 않아요.');
      return;
    }
    updateSettings({ chesscomUser: u });
    setLoading(true);
    setErr('');
    setGames(null);
    try {
      const a = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(u)}/games/archives`);
      if (!a.ok) throw new Error(a.status === 404 ? '그 아이디를 찾을 수 없어요.' : `chess.com 오류 (${a.status})`);
      const { archives } = (await a.json()) as { archives?: string[] };
      if (!archives?.length) throw new Error('공개된 게임이 없어요.');
      const out: CcGame[] = [];
      for (const url of archives.slice(-3).reverse()) {
        const r = await fetch(url);
        if (!r.ok) continue;
        const { games } = (await r.json()) as { games: CcGame[] };
        out.push(...games.filter((g) => g.pgn));
        if (out.length >= 30) break;
      }
      out.sort((x, y) => y.end_time - x.end_time);
      setFetchedUser(u);
      setGames(out.slice(0, 40));
    } catch (e) {
      setErr(e instanceof TypeError ? 'chess.com에 연결하지 못했어요(오프라인?). PGN 붙여넣기를 써 주세요.' : (e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  // 내 색은 실제로 불러온 아이디 기준(입력칸을 고쳐도 바뀌지 않게)
  const me = fetchedUser;
  return (
    <div className="card stack import-card">
      <div className="row between">
        <h3 style={{ margin: 0 }}>게임 불러오기</h3>
        <div className="seg">
          <button className={src === 'cc' ? 'on' : ''} onClick={() => setSrc('cc')}>
            chess.com
          </button>
          <button className={src === 'pgn' ? 'on' : ''} onClick={() => setSrc('pgn')}>
            PGN
          </button>
        </div>
      </div>
      {src === 'cc' ? (
        <>
          <p className="muted small">아이디만 넣으면 공개된 최근 게임을 가져와요. 로그인은 필요 없어요.</p>
          <div className="row">
            <input
              className="input"
              id="cc-user"
              placeholder="chess.com 아이디"
              value={user}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onChange={(e) => setUser(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void fetchChesscom()}
            />
            <button className="btn primary" onClick={fetchChesscom} disabled={loading || !user.trim()}>
              {loading ? '불러오는 중…' : '불러오기'}
            </button>
          </div>
          {games && (
            <div className="cc-list">
              {games.length === 0 && <p className="muted small">최근 게임이 없어요.</p>}
              {games.map((g) => {
                const mine: Color = g.black.username.toLowerCase() === me ? 'b' : 'w';
                const o = outcome({ result: ccResult(g), userColor: mine });
                return (
                  <button key={g.url} className="grow" onClick={() => g.pgn && void importPgn(g.pgn, 'chesscom', mine, g.url)}>
                    <span className={'res ' + o}>{o === 'win' ? '승' : o === 'loss' ? '패' : '½'}</span>
                    <span className="grow-main">
                      <span className="grow-title">
                        {g.white.username} <span className="muted num">{g.white.rating}</span> vs {g.black.username} <span className="muted num">{g.black.rating}</span>
                      </span>
                      <span className="grow-meta">
                        {TIME_KO[g.time_class] ?? g.time_class} · {new Date(g.end_time * 1000).toLocaleDateString('ko-KR')}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
          <textarea className="input" id="pgn-input" placeholder={'[White "..."]\n\n1. e4 e5 2. Nf3 Nc6 ...'} value={pgn} onChange={(e) => setPgn(e.target.value)} />
          <button className="btn primary" disabled={!pgn.trim()} onClick={() => void importPgn(pgn, 'pgn')}>
            리뷰하기
          </button>
        </>
      )}
      {err && <div className="error">{err}</div>}
    </div>
  );
}
