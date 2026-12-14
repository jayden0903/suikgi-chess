import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { expected, judgeTacticMove, parseTactics, pickTactic, shownThemes, startOf, updateRating, type Tactic } from '../src/tactics/tactics';
import { getTactics, recordTactic } from '../src/store/tactics';

const all: Tactic[] = parseTactics(JSON.parse(readFileSync(new URL('../public/puzzles/tactics.json', import.meta.url), 'utf8')));

describe('퍼즐 데이터', () => {
  it('충분한 문제가 레이팅 전 구간에 고르게 있음', () => {
    expect(all.length).toBeGreaterThan(4000);
    for (let r = 500; r <= 2600; r += 300) expect(all.filter((t) => Math.abs(t.rating - r) <= 100).length).toBeGreaterThan(100);
  });
  it('모든 문제: 시작 후 내 차례, 정답 수순을 따라가면 전부 정답 판정으로 끝남', () => {
    for (const t of all) {
      const s = startOf(t);
      const c = new Chess(s.fen);
      expect(c.turn()).toBe(s.color);
      for (let i = 1; i < t.moves.length; i++) {
        if (i % 2 === 1) {
          const v = judgeTacticMove(t, i, c.fen(), t.moves[i]);
          expect(v).toBe(i === t.moves.length - 1 ? 'solved' : 'correct');
        }
        c.move({ from: t.moves[i].slice(0, 2), to: t.moves[i].slice(2, 4), promotion: t.moves[i][4] as 'q' | undefined });
      }
    }
  });
});

describe('풀이 판정', () => {
  it('틀린 수는 오답, 마지막 수에서 다른 체크메이트는 정답', () => {
    // 백 룩 두 개가 모두 8랭크 메이트를 걸 수 있는 포지션
    const t: Tactic = { id: 'x', fen: '6k1/6pp/8/8/8/8/8/RR4K1 b - - 0 1', moves: ['g8h8', 'a1a8'], rating: 800, themes: ['mateIn1'] };
    const s = startOf(t);
    expect(judgeTacticMove(t, 1, s.fen, 'a1a8')).toBe('solved');
    expect(judgeTacticMove(t, 1, s.fen, 'b1b8')).toBe('solved'); // 다른 메이트도 정답
    expect(judgeTacticMove(t, 1, s.fen, 'a1a7')).toBe('wrong');
  });
});

describe('퍼즐 레이팅', () => {
  it('기대 점수와 갱신', () => {
    expect(expected(1500, 1500)).toBeCloseTo(0.5);
    const win = updateRating(1500, 1500, true, 100);
    const loss = updateRating(1500, 1500, false, 100);
    expect(win.delta).toBe(10);
    expect(loss.delta).toBe(-10);
    expect(updateRating(1200, 1200, true, 0).delta).toBeGreaterThan(win.delta); // 초반엔 크게
    expect(updateRating(1500, 2400, true, 100).delta).toBeGreaterThan(updateRating(1500, 1000, true, 100).delta); // 어려운 문제 성공이 더 큼
    expect(updateRating(405, 405, false, 5).rating).toBe(400); // 하한
  });
  it('내 레이팅 근처에서, 테마 필터와 최근 본 문제 제외를 지켜 출제', () => {
    let i = 0;
    const rand = () => ((i = (i * 9301 + 49297) % 233280) / 233280);
    for (const r of [600, 1200, 1800, 2400]) {
      const t = pickTactic(all, { rating: r, seen: {}, rand })!;
      expect(Math.abs(t.rating - r)).toBeLessThanOrEqual(250);
    }
    const fork = pickTactic(all, { rating: 1500, seen: {}, theme: 'fork', rand })!;
    expect(fork.themes).toContain('fork');
    const near = all.filter((t) => Math.abs(t.rating - 1500) <= 100);
    const seen = Object.fromEntries(near.slice(1).map((t) => [t.id, Date.now()]));
    const only = pickTactic(all, { rating: 1500, seen, rand })!;
    expect(seen[only.id]).toBeUndefined();
  });
  it('테마 표시는 한국어, 분류용 태그는 숨김', () => {
    const t: Tactic = { id: 'y', fen: '', moves: [], rating: 1000, themes: ['fork', 'short', 'crushing', 'middlegame'] };
    expect(shownThemes(t)).toEqual(['포크', '미들게임']);
  });
  it('결과 저장: 레이팅·연속 정답·본 문제 기록', async () => {
    const a = await recordTactic('p1', 1200, true);
    expect(a.state.rating).toBeGreaterThan(1200);
    expect(a.state.streak).toBe(1);
    const b = await recordTactic('p2', 1200, false);
    expect(b.delta).toBeLessThan(0);
    expect(b.state.streak).toBe(0);
    const s = await getTactics();
    expect(s.games).toBe(2);
    expect(s.solved).toBe(1);
    expect(Object.keys(s.seen)).toEqual(['p1', 'p2']);
    expect(s.history.map((h) => h.ok)).toEqual([true, false]);
  });
});

describe('퍼즐 러시', async () => {
  const { pickRush, rushTarget } = await import('../src/screens/puzzles/PuzzleRush');
  const mk = (id: string, rating: number): import('../src/tactics/tactics').Tactic => ({ id, fen: '8/8/8/8/8/8/8/8 w - - 0 1', moves: ['a1a2', 'a2a3'], rating, themes: [] });
  const pool = Array.from({ length: 300 }, (_, i) => mk('p' + i, 400 + i * 8));
  it('뒤로 갈수록 어려워지고, 쓴 문제는 다시 안 나옴', () => {
    expect(rushTarget(0)).toBeLessThan(rushTarget(10));
    const used = new Set<string>();
    let prev = 0;
    for (let n = 0; n < 20; n++) {
      const p = pickRush(pool, n, used, () => 0.5)!;
      expect(used.has(p.id)).toBe(false);
      used.add(p.id);
      expect(Math.abs(p.rating - rushTarget(n))).toBeLessThanOrEqual(150);
      if (n % 5 === 4) {
        expect(p.rating).toBeGreaterThan(prev);
        prev = p.rating;
      }
    }
  });
});
