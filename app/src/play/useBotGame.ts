// 봇 대국의 모든 규칙·비동기 처리. 화면(PlayScreen)은 이 훅의 상태를 그리기만 합니다.
//
// 비동기 결과(봇 수, 힌트, 코칭)는 "어느 게임의 어느 포지션을 위한 것인지"를 함께 기억했다가,
// 도착했을 때 그 포지션이 아직 그대로일 때만 반영합니다(무르기·재대국·종료 후 늦게 온 결과 무시).
import { useCallback, useEffect, useRef, useState } from 'react';
import { Chess, type Color, type Move } from 'chess.js';
import { BOT_TAG, chooseBotMove, say, type Bot } from '../engine/bots';
import { thinkTime } from '../engine/humanize';
import { getSettings } from '../store/settings';
import { engine, isCancel, type AnalysisResult } from '../engine/stockfish';
import { tryMove, uciToMove } from '../chess/util';
import { play, playForSan, unlockAudio } from '../chess/sound';
import { newId, saveGame, type Result } from '../store/db';
import { judgeMove } from '../review/attempt';
import { describeMove } from '../review/purpose';
import { VALUE } from '../chess/util';

const BAD = ['inaccuracy', 'mistake', 'blunder', 'miss'];
import type { Cls } from '../review/types';

export interface TimeControl {
  key: string;
  label: string;
  base: number;
  inc: number;
}

export const TIME_CONTROLS: TimeControl[] = [
  { key: 'none', label: '제한 없음', base: 0, inc: 0 },
  { key: '3+2', label: '3+2', base: 180_000, inc: 2000 },
  { key: '5+3', label: '5+3', base: 300_000, inc: 3000 },
  { key: '10+0', label: '10분', base: 600_000, inc: 0 },
  { key: '15+10', label: '15+10', base: 900_000, inc: 10_000 },
  { key: '30+0', label: '30분', base: 1_800_000, inc: 0 },
];

export interface GameConfig {
  bot: Bot;
  userColor: Color;
  time: TimeControl;
  coach: boolean;
  /** 특정 장면에서 시작(리뷰의 "이 장면부터 두기") */
  startFen?: string;
}

export interface Over {
  result: Result;
  reason: string;
  winner: Color | null;
}

export interface CoachNote {
  cls: Cls;
  san: string;
  bestSan: string | null;
  reply: string | null;
  ply: number;
  square: string;
  /** 최선 수가 하는 일(나쁜 수일 때) */
  why?: string;
  /** 상대 다음 수가 노리는 것 */
  replyWhy?: string;
}

export type Phase = 'setup' | 'playing' | 'over';

const COACH_TAG = 'coach';
const COACH_DEPTH = 11;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 남은 기물로 체크메이트가 불가능한가(시간패 대신 무승부 판정용) */
export function cannotMate(chess: Chess, color: Color): boolean {
  const pcs: string[] = [];
  for (const row of chess.board()) for (const p of row) if (p && p.color === color && p.type !== 'k') pcs.push(p.type);
  return pcs.length === 0 || (pcs.length === 1 && (pcs[0] === 'n' || pcs[0] === 'b'));
}

export function useBotGame(active: boolean) {
  const [phase, setPhase] = useState<Phase>('setup');
  const [config, setConfig] = useState<GameConfig | null>(null);
  const [fen, setFen] = useState(new Chess().fen());
  const [moves, setMoves] = useState<Move[]>([]);
  const [speech, setSpeech] = useState('');
  const [thinking, setThinking] = useState(false);
  const [over, setOver] = useState<Over | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [hint, setHint] = useState<{ stage: 0 | 1 | 2; uci?: string }>({ stage: 0 });
  const [coach, setCoach] = useState<CoachNote | null>(null);
  const [clock, setClock] = useState<{ w: number; b: number } | null>(null);
  const clockRef = useRef(clock);
  clockRef.current = clock;
  // 미리 두기: 봇이 생각하는 동안 예약한 내 수. 봇이 두면 합법일 때 바로 둠
  const [premove, setPremoveState] = useState<string | null>(null);
  const premoveRef = useRef<string | null>(null);
  const setPremove = useCallback((u: string | null) => {
    premoveRef.current = u;
    setPremoveState(u);
  }, []);
  const userMoveRef = useRef<(uci: string) => void>(() => {});

  const game = useRef(new Chess());
  const cfg = useRef<GameConfig | null>(null);
  const phaseRef = useRef<Phase>('setup');
  const gameId = useRef(''); // 게임마다 새 값 → 이전 게임의 늦은 결과 무시
  const cache = useRef(new Map<string, Promise<AnalysisResult>>());

  const setPhaseBoth = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  const sync = useCallback(() => {
    const g = game.current;
    setFen(g.fen());
    setMoves(g.history({ verbose: true }));
  }, []);

  /** 같은 포지션 분석은 진행 중인 것도 공유 */
  const quick = useCallback((f: string) => {
    let p = cache.current.get(f);
    if (!p) {
      p = engine.analyze(f, { depth: COACH_DEPTH, multipv: 1, tag: COACH_TAG, priority: 5 });
      cache.current.set(f, p);
      p.catch(() => cache.current.delete(f));
    }
    return p;
  }, []);

  const finish = useCallback(async (result: Result, reason: string) => {
    if (phaseRef.current !== 'playing') return;
    const c = cfg.current!;
    const id = gameId.current;
    engine.cancel(BOT_TAG);
    premoveRef.current = null;
    setPremoveState(null);
    setPhaseBoth('over');
    setThinking(false);
    const winner: Color | null = result === '1-0' ? 'w' : result === '0-1' ? 'b' : null;
    setOver({ result, reason, winner });
    play('end');
    setSpeech(say(c.bot, winner === null ? 'draw' : winner === c.userColor ? 'lose' : 'win'));
    const g = game.current;
    if (g.history().length === 0) return; // 한 수도 두지 않은 게임은 저장·리뷰할 것이 없음
    const me = '나';
    const botName = `${c.bot.name} (${c.bot.id === 'engine' ? '최강' : c.bot.elo})`;
    const white = c.userColor === 'w' ? me : botName;
    const black = c.userColor === 'b' ? me : botName;
    g.setHeader('Event', '수읽기 봇 대국');
    g.setHeader('Site', '수읽기');
    g.setHeader('Date', localDate().replace(/-/g, '.'));
    g.setHeader('White', white);
    g.setHeader('Black', black);
    g.setHeader('Result', result);
    g.setHeader('Termination', reason);
    if (c.time.base) g.setHeader('TimeControl', `${c.time.base / 1000}+${c.time.inc / 1000}`);
    await saveGame({
      id,
      createdAt: Date.now(),
      pgn: g.pgn(),
      white,
      black,
      result,
      userColor: c.userColor,
      source: 'bot',
      botId: c.bot.id,
      termination: reason,
      timeControl: c.time.base ? c.time.label : undefined,
      plies: g.history().length,
    });
    if (gameId.current === id) setSavedId(id);
  }, []);

  const checkEnd = useCallback((): boolean => {
    const g = game.current;
    if (g.isCheckmate()) void finish(g.turn() === 'w' ? '0-1' : '1-0', '체크메이트');
    else if (g.isStalemate()) void finish('1/2-1/2', '스테일메이트');
    else if (g.isInsufficientMaterial()) void finish('1/2-1/2', '기물 부족');
    else if (g.isThreefoldRepetition()) void finish('1/2-1/2', '3회 동형 반복');
    else if (g.isDrawByFiftyMoves()) void finish('1/2-1/2', '50수 규칙');
    else return false;
    return true;
  }, [finish]);

  const increment = useCallback((color: Color) => {
    const inc = cfg.current?.time.inc ?? 0;
    if (inc) setClock((c) => (c ? { ...c, [color]: c[color] + inc } : c));
  }, []);

  const botTurn = useCallback(async () => {
    const id = gameId.current;
    const g = game.current;
    const fenAt = g.fen();
    const c = cfg.current!;
    if (g.isGameOver()) return;
    setThinking(true);
    const t0 = Date.now();
    let uci: string;
    let delay: number;
    try {
      const hist = g.history({ verbose: true });
      const fens = hist.length ? [hist[0].before, ...hist.map((m) => m.after)] : [fenAt];
      const choice = await chooseBotMove(c.bot, fenAt, Math.random, fens);
      uci = choice.uci;
      const last = g.history({ verbose: true }).at(-1);
      // 사람처럼 생각하는 시간: 오프닝·외길·되잡기는 빠르게, 비슷한 후보가 많으면 오래
      delay = thinkTime({
        fen: fenAt,
        lastMove: last ? { to: last.to, captured: last.captured } : null,
        move: uci,
        legalCount: g.moves().length,
        gap: choice.gap,
        base: c.bot.tempo,
        clockMs: clockRef.current ? clockRef.current[g.turn()] : null,
        incMs: c.time.inc,
      });
    } catch (e) {
      if (gameId.current === id && g.fen() === fenAt) setThinking(false);
      if (!isCancel(e)) console.error(e);
      return;
    }
    if (getSettings().quickBot) delay = 250 + Math.random() * 350;
    if (Date.now() - t0 < delay) await sleep(delay - (Date.now() - t0));
    // 그 사이 무르기·종료·재대국이 있었으면 버림
    if (gameId.current !== id || phaseRef.current !== 'playing' || g.fen() !== fenAt) return;
    const m = tryMove(g, uci);
    setThinking(false);
    if (!m) return;
    increment(m.color);
    playForSan(m.san);
    if (m.captured && Math.random() < 0.3) setSpeech(say(c.bot, 'capture'));
    else if (m.san.includes('+') && Math.random() < 0.5) setSpeech(say(c.bot, 'check'));
    sync();
    setHint({ stage: 0 });
    if (checkEnd()) return setPremove(null);
    const pm = premoveRef.current;
    if (pm) {
      setPremove(null);
      const legal = g.moves({ verbose: true }).some((x) => x.from === pm.slice(0, 2) && x.to === pm.slice(2, 4));
      // 봇 수 애니메이션이 보이도록 아주 잠깐 뒤에 둠
      // 그 사이 무르기·새 대국이 있었으면 두지 않음
      const gid = gameId.current,
        at = g.fen();
      if (legal) return void setTimeout(() => gameId.current === gid && game.current.fen() === at && userMoveRef.current(pm), 120);
    }
    quick(g.fen()).catch(() => {}); // 사용자가 생각하는 동안 미리 분석
  }, [sync, checkEnd, increment, quick, setPremove]);

  const runCoach = useCallback(
    async (fenBefore: string, uci: string, ply: number) => {
      const id = gameId.current;
      try {
        const j = await judgeMove(fenBefore, uci, { analyze: (f) => quick(f), depth: COACH_DEPTH });
        if (!j) return;
        // 무르기로 사라진 수에 대한 결과는 버림(게임이 끝난 뒤 마지막 수의 평가는 보여줌)
        const h = game.current.history({ verbose: true });
        if (gameId.current !== id || h[ply - 1]?.lan !== uci) return;
        if (j.cls === 'inaccuracy' || j.cls === 'mistake' || j.cls === 'blunder') play('bad');
        // 나쁜 수면 최선 수가 하는 일과 상대 다음 수가 노리는 것도(분석은 캐시에서 재사용)
        let why: string | undefined;
        let replyWhy: string | undefined;
        if (BAD.includes(j.cls)) {
          const [a, b] = await Promise.all([quick(fenBefore), j.fenAfter ? quick(j.fenAfter).catch(() => null) : null]);
          if (gameId.current !== id) return;
          const hist = game.current.history({ verbose: true });
          const prevMv = hist[ply - 2];
          const retake = prevMv?.captured ? { sq: prevMv.to, value: VALUE[prevMv.captured] } : undefined;
          if (a.lines[0]?.pv.length && j.bestUci !== uci) why = describeMove(fenBefore, a.lines[0].pv, 4, undefined, retake).text;
          if (b?.lines[0]?.pv.length) {
            const rw = describeMove(j.fenAfter, b.lines[0].pv, 4).text;
            if (/잡아|노려|포크|체크|메이트|승격/.test(rw)) replyWhy = rw;
          }
        }
        setCoach({ cls: j.cls, san: j.san, bestSan: j.bestSan, reply: j.reply[0] ?? null, ply, square: uci.slice(2, 4), why, replyWhy });
      } catch (e) {
        if (!isCancel(e)) console.error(e);
      }
    },
    [quick],
  );

  const userMove = useCallback(
    (uci: string) => {
      const g = game.current;
      const c = cfg.current;
      if (!c || phaseRef.current !== 'playing' || g.turn() !== c.userColor) return;
      const before = g.fen();
      const m = tryMove(g, uci);
      if (!m) return;
      unlockAudio();
      playForSan(m.san);
      increment(m.color);
      sync();
      setHint({ stage: 0 });
      setCoach(null);
      if (c.coach) void runCoach(before, uci, g.history().length);
      if (!checkEnd()) void botTurn();
    },
    [sync, checkEnd, botTurn, runCoach, increment],
  );
  userMoveRef.current = userMove;

  const start = useCallback(
    (c: GameConfig) => {
      engine.cancel(BOT_TAG);
      engine.cancel(COACH_TAG);
      cfg.current = c;
      gameId.current = newId();
      setPremove(null);
      game.current = c.startFen ? new Chess(c.startFen) : new Chess();
      cache.current.clear();
      setConfig(c);
      setOver(null);
      setSavedId(null);
      setCoach(null);
      setThinking(false);
      setHint({ stage: 0 });
      setClock(c.time.base ? { w: c.time.base, b: c.time.base } : null);
      setSpeech(say(c.bot, 'start'));
      sync();
      setPhaseBoth('playing');
      unlockAudio();
      // 이미 끝난 국면(메이트·스테일메이트)에서 시작하면 바로 결과로
      if (checkEnd()) return;
      if (game.current.turn() !== c.userColor) void botTurn();
      else quick(game.current.fen()).catch(() => {});
    },
    [sync, botTurn, quick, checkEnd],
  );

  const takeback = useCallback(() => {
    const g = game.current;
    const c = cfg.current;
    if (!c || phaseRef.current !== 'playing') return;
    if (g.turn() === c.userColor) {
      if (g.history().length < 2) return;
      g.undo();
      g.undo();
    } else {
      if (g.history().length < 1) return;
      g.undo();
    }
    engine.cancel(BOT_TAG);
    engine.cancel(COACH_TAG);
    cache.current.clear();
    setPremove(null);
    setThinking(false);
    setCoach(null);
    setHint({ stage: 0 });
    sync();
    if (g.turn() !== c.userColor) void botTurn();
  }, [sync, botTurn]);

  const resign = useCallback(() => {
    const c = cfg.current;
    if (c) void finish(c.userColor === 'w' ? '0-1' : '1-0', '기권');
  }, [finish]);

  const requestHint = useCallback(async () => {
    const g = game.current;
    const c = cfg.current;
    if (!c || phaseRef.current !== 'playing' || g.turn() !== c.userColor) return;
    const id = gameId.current;
    const at = g.fen();
    try {
      const r = await quick(at);
      if (gameId.current !== id || game.current.fen() !== at) return; // 늦게 온 힌트 무시
      const uci = r.lines[0]?.uci ?? r.bestmove;
      if (uci) setHint((h) => ({ stage: h.stage === 0 ? 1 : 2, uci }));
    } catch {
      /* cancelled */
    }
  }, [quick]);

  const toSetup = useCallback(() => {
    engine.cancel(BOT_TAG);
    engine.cancel(COACH_TAG);
    gameId.current = '';
    setPremove(null);
    setThinking(false);
    setPhaseBoth('setup');
  }, []);

  const setCoachEnabled = useCallback((v: boolean) => {
    if (cfg.current) cfg.current = { ...cfg.current, coach: v };
    setConfig((c) => (c ? { ...c, coach: v } : c));
  }, []);

  // 시계: 대국 탭이 보일 때만 흐름. 앱이 백그라운드면(document.hidden) 매 틱에서 건너뜀
  const ticking = phase === 'playing' && !!clock && active;
  useEffect(() => {
    if (!ticking) return;
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(1000, now - last); // 타이머가 멈췄다 돌아와도 한 번에 크게 빠지지 않게
      last = now;
      if (document.hidden) return;
      const turn = game.current.turn();
      setClock((c) => (c ? { ...c, [turn]: Math.max(0, c[turn] - dt) } : c));
    }, 100);
    return () => clearInterval(timer);
  }, [ticking]);
  // 시간 초과 판정(렌더 밖 부수효과)
  useEffect(() => {
    if (!clock || phaseRef.current !== 'playing') return;
    for (const side of ['w', 'b'] as Color[]) {
      if (clock[side] <= 0) {
        const opp: Color = side === 'w' ? 'b' : 'w';
        if (cannotMate(game.current, opp)) void finish('1/2-1/2', '시간 초과(상대 메이트 불가)');
        else void finish(side === 'w' ? '0-1' : '1-0', '시간 초과');
        return;
      }
    }
  }, [clock, finish]);

  useEffect(
    () => () => {
      engine.cancel(BOT_TAG);
      engine.cancel(COACH_TAG);
    },
    [],
  );

  const hintArrow = hint.stage === 2 && hint.uci ? uciToMove(hint.uci) : null;

  return {
    phase,
    config,
    fen,
    moves,
    speech,
    thinking,
    premove,
    setPremove,
    over,
    savedId,
    hint,
    hintArrow,
    coach,
    clock,
    turn: game.current.turn(),
    start,
    userMove,
    takeback,
    resign,
    requestHint,
    toSetup,
    setCoachEnabled,
  };
}

/** 로컬 날짜(YYYY-MM-DD) — toISOString은 UTC라 한국 새벽에 하루 밀림 */
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
