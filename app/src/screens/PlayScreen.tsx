import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color } from 'chess.js';
import Board from '../chess/Board';
import PlayerBar from '../ui/PlayerBar';
import Avatar, { USER_AVATAR } from '../ui/Avatar';
import { ClsIcon } from '../ui/widgets';
import { IconBulb, IconClose, IconFlag, IconFlip, IconSpark, IconUndo } from '../ui/icons';
import { BOTS, getBot, type Bot } from '../engine/bots';
import { maiaPolicy, type MaiaLevel } from '../engine/maiaRunner';
import { engine } from '../engine/stockfish';
import { updateSettings, useSettings } from '../store/settings';
import { useNav } from '../nav';
import { openingNameAt } from '../review/openings';
import { CLS_INFO, BAD_CLS } from '../review/types';
import { TIME_CONTROLS, useBotGame, type CoachNote } from '../play/useBotGame';
import { setBusy } from '../pwa';

export default function PlayScreen({ active }: { active: boolean }) {
  const g = useBotGame(active);
  const nav = useNav();
  const settings = useSettings();
  const handled = useRef(0);
  useEffect(() => {
    void engine.warmup().catch(() => {});
  }, []);
  // 대국 중·결과 화면에서는 앱 업데이트로 새로고침되지 않게(설정 화면으로 돌아가면 적용)
  useEffect(() => {
    setBusy(g.phase !== 'setup');
  }, [g.phase]);
  // 리뷰에서 "이 장면부터 두기"
  useEffect(() => {
    const r = nav.playRequest;
    if (!r || r.id === handled.current) return;
    handled.current = r.id;
    // 진행 중인 대국을 말없이 버리지 않음
    if (g.phase === 'playing' && g.moves.length > 0 && !window.confirm('진행 중인 대국이 있어요. 그만두고 이 장면에서 새로 시작할까요? (진행 중인 대국은 저장되지 않아요)')) return;
    g.start({ bot: getBot(settings.lastBotId), userColor: r.color, time: TIME_CONTROLS[0], coach: true, startFen: r.fen });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav.playRequest]);
  if (g.phase === 'setup' || !g.config) return <SetupView onStart={g.start} />;
  return <GameView g={g} />;
}

function coachText(n: CoachNote): string {
  if (n.cls === 'best' || n.cls === 'brilliant' || n.cls === 'great') return '엔진이 고른 최선 수예요.';
  if (n.cls === 'book') return '알려진 오프닝 수예요.';
  if (BAD_CLS.includes(n.cls)) return `최선은 ${n.bestSan}${n.why ? ` — ${n.why}` : ''}`;
  return `더 나은 수는 ${n.bestSan}`;
}
/** 상대가 다음에 노리는 것(나쁜 수일 때 둘째 줄) */
function coachReply(n: CoachNote): string | null {
  if (!BAD_CLS.includes(n.cls) || !n.reply) return null;
  return n.replyWhy ? `상대는 ${n.reply}: ${n.replyWhy}` : `상대 위협 ${n.reply}`;
}

function GameView({ g }: { g: ReturnType<typeof useBotGame> }) {
  const nav = useNav();
  const c = g.config!;
  const [orientation, setOrientation] = useState<Color>(c.userColor);
  const [modal, setModal] = useState(true);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOrientation(c.userColor);
  }, [c.userColor, c.bot]);
  useEffect(() => {
    if (g.over) setModal(true);
  }, [g.over]);
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [g.moves.length]);

  const opening = useMemo(() => {
    // 수마다 기록된 포지션(after)으로 판정 — 특정 장면에서 시작한 대국도 안전
    let name: string | null = null;
    for (const m of g.moves.slice(0, 30)) name = openingNameAt(m.after) ?? name;
    return name;
  }, [g.moves]);

  const userColor = c.userColor;
  const botColor: Color = userColor === 'w' ? 'b' : 'w';
  const playing = g.phase === 'playing';
  const last = g.moves[g.moves.length - 1];
  const botBar = (
    <PlayerBar
      fen={g.fen}
      color={botColor}
      name={c.bot.name}
      rating={c.bot.id === 'engine' ? '최강' : String(c.bot.elo)}
      avatar={c.bot.avatar}
      clockMs={g.clock ? g.clock[botColor] : null}
      active={playing && g.turn === botColor}
      thinking={g.thinking}
      speech={g.speech}
    />
  );
  const userBar = <PlayerBar fen={g.fen} color={userColor} name="나" avatar={USER_AVATAR} clockMs={g.clock ? g.clock[userColor] : null} active={playing && g.turn === userColor} />;
  // 실제 수 번호 기준으로 행 구성(흑부터 시작하는 장면도 올바르게)
  const rows: { no: number; w?: string; b?: string }[] = [];
  for (const m of g.moves) {
    const no = parseInt(m.before.split(' ')[5] ?? '1', 10);
    let r = rows[rows.length - 1];
    if (!r || r.no !== no) rows.push((r = { no }));
    r[m.color] = m.san;
  }
  const review = () => g.savedId && nav.go('review', { gameId: g.savedId });
  const won = g.over?.winner === userColor;

  const coachOn = c.coach;
  const note = g.coach && g.coach.ply <= g.moves.length ? g.coach : null;
  const actions = playing ? (
    <div className="actbar">
      <button className="act" onClick={() => confirm('기권할까요?') && g.resign()}>
        <IconFlag />
        <span>기권</span>
      </button>
      <button className="act" onClick={g.takeback} disabled={g.moves.length === 0}>
        <IconUndo />
        <span>무르기</span>
      </button>
      <button className={'act' + (g.hint.stage ? ' on' : '')} onClick={g.requestHint} disabled={g.turn !== userColor || g.hint.stage === 2}>
        <IconBulb />
        <span>{g.hint.stage === 1 ? '힌트 더' : '힌트'}</span>
      </button>
      <button
        className={'act' + (coachOn ? ' on' : '')}
        aria-pressed={coachOn}
        onClick={() => {
          g.setCoachEnabled(!coachOn);
          updateSettings({ coachMode: !coachOn });
        }}
      >
        <IconSpark />
        <span>코칭 {coachOn ? '켬' : '끔'}</span>
      </button>
      <button className="act" onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}>
        <IconFlip />
        <span>뒤집기</span>
      </button>
    </div>
  ) : (
    <div className="actbar end">
      <button className="btn primary" disabled={!g.savedId} onClick={review}>
        게임 리뷰
      </button>
      <button className="btn" onClick={() => g.start(c)}>
        재대국
      </button>
      <button className="btn" onClick={g.toSetup}>
        다른 상대
      </button>
    </div>
  );

  return (
    <div className="game play">
      <div className="board-col">
        <PlayTape moves={g.moves} />
        {orientation === userColor ? botBar : userBar}
        <div className="board-area">
          <Board
            fen={g.fen}
            orientation={orientation}
            interactive={playing}
            moveColor={userColor}
            premove={g.premove}
            onPremove={g.setPremove}
            lastMove={last ? [last.from, last.to] : null}
            arrows={g.hintArrow ? [{ from: g.hintArrow.from, to: g.hintArrow.to, color: '#d98a2b' }] : []}
            highlight={g.hint.stage >= 1 && g.hint.uci ? [g.hint.uci.slice(0, 2)] : []}
            badge={g.coach && g.coach.ply === g.moves.length ? { square: g.coach.square, cls: g.coach.cls } : null}
            onMove={g.userMove}
          />
          {g.over && modal && (
            <div className="over">
              <div className="over-card">
                <button className="over-close" onClick={() => setModal(false)} aria-label="닫기">
                  <IconClose />
                </button>
                <Avatar spec={g.over.winner === null || won ? USER_AVATAR : c.bot.avatar} size={64} ring={won} />
                <h2>{g.over.winner === null ? '무승부' : won ? '승리!' : '패배'}</h2>
                <p className="muted">
                  {g.over.reason} · <span className="num">{g.over.result}</span>
                </p>
                <button className="btn primary big" disabled={!g.savedId} onClick={review}>
                  게임 리뷰 보기
                </button>
                <div className="row">
                  <button className="btn" onClick={() => g.start(c)}>
                    재대국
                  </button>
                  <button className="btn" onClick={g.toSetup}>
                    다른 상대
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
        {orientation === userColor ? userBar : botBar}
      </div>

      <aside className="side play-side">
        <div className="play-card">
          <div className="bot-talk desk-only">
            <Avatar spec={c.bot.avatar} size={44} />
            <div className="say">
              <b>{c.bot.name}</b>
              <span>{g.thinking ? '생각 중…' : g.speech || '…'}</span>
            </div>
          </div>
          <div className={'coach-row' + (note ? ' has' : '') + (coachOn ? '' : ' off')}>
            {note ? (
              <>
                <ClsIcon cls={note.cls} size={26} />
                <div className="coach-txt">
                  <div className="coach-h">
                    <span className="num">{note.san}</span>
                    <b style={{ color: CLS_INFO[note.cls].color }}>{CLS_INFO[note.cls].ko}</b>
                  </div>
                  <span>{coachText(note)}</span>
                  {coachReply(note) && <small className="coach-sub">{coachReply(note)}</small>}
                </div>
              </>
            ) : (
              <div className="coach-empty">
                <b>{opening ?? (c.startFen ? '지정한 장면에서 시작' : '시작 포지션')}</b>
                <span className="muted small">{coachOn ? '수를 둘 때마다 코치가 여기서 평가해 줘요.' : '코칭을 켜면 둘 때마다 수를 평가해 줘요.'}</span>
              </div>
            )}
          </div>
          <div className="moves desk-only">
            <div className="moves-head">{opening ?? (c.startFen ? '지정한 장면에서 시작' : '시작 포지션')}</div>
            <div className="move-list" ref={listRef}>
              {rows.map((r) => (
                <div className="move-row" key={r.no}>
                  <span className="move-no">{r.no}.</span>
                  <span className="mv">{r.w ?? '…'}</span>
                  <span className="mv">{r.b ?? ''}</span>
                </div>
              ))}
              {rows.length === 0 && <p className="muted small move-empty">{g.turn === userColor ? '첫 수를 두세요.' : '상대가 생각 중이에요…'}</p>}
            </div>
          </div>
          {actions}
        </div>
      </aside>
    </div>
  );
}

/** 폰: 보드 위 가로 수 띠(마지막 수가 보이게) */
function PlayTape({ moves }: { moves: { san: string; color: Color; before: string }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' });
  }, [moves.length]);
  return (
    <div className="move-strip tape mob-only" ref={ref}>
      {moves.length === 0 && <span className="ms-mv dim">첫 수를 기다리는 중</span>}
      {moves.map((m, i) => (
        <span key={i} className={'ms-mv' + (i === moves.length - 1 ? ' cur' : '')}>
          {(m.color === 'w' || i === 0) && (
            <span className="ms-no">
              {m.before.split(' ')[5]}
              {m.color === 'w' ? '.' : '…'}
            </span>
          )}
          {m.san}
        </span>
      ))}
    </div>
  );
}

function SetupView({ onStart }: { onStart: ReturnType<typeof useBotGame>['start'] }) {
  const s = useSettings();
  const [bot, setBot] = useState<Bot>(getBot(s.lastBotId));
  const [color, setColor] = useState<'w' | 'b' | 'random'>(s.lastColor);
  const [timeKey, setTimeKey] = useState(TIME_CONTROLS.some((t) => t.key === s.lastTime) ? s.lastTime : 'none');
  const [coach, setCoach] = useState(s.coachMode);
  const startFen = useMemo(() => new Chess().fen(), []);
  // 고른 봇의 신경망을 미리 받아 둠(첫 수에서 기다리지 않게). 실패해도 대국 때 다시 시도
  useEffect(() => {
    if (bot.cfg.kind !== 'maia') return;
    const t = setTimeout(() => void maiaPolicy((bot.cfg as { net: MaiaLevel }).net, [startFen]).catch(() => {}), 300);
    return () => clearTimeout(t);
  }, [bot, startFen]);

  function start() {
    const userColor: Color = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    updateSettings({ lastBotId: bot.id, lastColor: color, lastTime: timeKey, coachMode: coach });
    onStart({ bot, userColor, time: TIME_CONTROLS.find((t) => t.key === timeKey)!, coach });
  }

  return (
    <div className="setup">
      <header className="rv-head mob-only">
        <div className="rv-title">
          <h1>봇과 대국</h1>
        </div>
      </header>
      <div className="setup-preview" aria-hidden>
        <Board fen={startFen} orientation={color === 'b' ? 'b' : 'w'} />
      </div>
      <div className="setup-panel">
        <div className="hero">
          <Avatar spec={bot.avatar} size={64} ring />
          <div>
            <h1>
              {bot.name}
              <span className="elo">{bot.id === 'engine' ? '최강' : bot.elo}</span>
            </h1>
            <p>
              <b className="hero-group">{bot.group}</b> {bot.desc}
            </p>
            <p className="hero-say">{bot.talk.start[0]}</p>
          </div>
        </div>
        <div className="setup-sec">
          <span className="sec-label">상대</span>
          <div className="bot-grid" role="listbox" aria-label="상대 선택">
            {BOTS.map((b) => (
              <button key={b.id} role="option" aria-selected={b.id === bot.id} className={'bot' + (b.id === bot.id ? ' on' : '')} onClick={() => setBot(b)}>
                <Avatar spec={b.avatar} size={40} />
                <span className="bot-text">
                  <span className="bot-name">{b.name}</span>
                  <span className="bot-meta">{b.id === 'engine' ? '최강' : b.elo}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="setup-sec opts">
          <div className="opt-sec">
            <span className="sec-label">내 색</span>
            <div className="seg full">
              {(
                [
                  ['w', '백'],
                  ['random', '랜덤'],
                  ['b', '흑'],
                ] as const
              ).map(([v, l]) => (
                <button key={v} className={color === v ? 'on' : ''} onClick={() => setColor(v)}>
                  {v !== 'random' && <span className={'pc-dot ' + v} />}
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="opt-sec">
            <span className="sec-label">시간</span>
            <div className="chips grid3">
              {TIME_CONTROLS.map((t) => (
                <button key={t.key} className={'chip' + (timeKey === t.key ? ' on' : '')} onClick={() => setTimeKey(t.key)}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <label className="switch">
            <input type="checkbox" checked={coach} onChange={(e) => setCoach(e.target.checked)} />
            <span>
              실시간 코칭
              <small>둘 때마다 수를 평가하고 더 좋은 수를 알려줘요</small>
            </span>
          </label>
        </div>
        <button className="btn primary big setup-start" onClick={start}>
          대국 시작
        </button>
      </div>
    </div>
  );
}
