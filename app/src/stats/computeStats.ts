// 누적 통계(순수 함수) — 기록 탭과 테스트가 사용
import type { GameRecord } from '../store/db';
import { TAG_INFO, type Tag } from '../review/types';
import { estimateRating } from '../review/winprob';

export type PhaseKey = 'opening' | 'middlegame' | 'endgame';
export const PHASE_KO: Record<PhaseKey, string> = { opening: '오프닝', middlegame: '미들게임', endgame: '엔드게임' };

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

function won(g: GameRecord) {
  return (g.result === '1-0' && g.userColor === 'w') || (g.result === '0-1' && g.userColor === 'b');
}

export function computeStats(games: GameRecord[]) {
  const rev = games.filter((g) => g.summary).sort((a, b) => a.createdAt - b.createdAt);
  let wins = 0,
    draws = 0,
    losses = 0;
  for (const g of rev) {
    if (g.result === '1/2-1/2') draws++;
    else if (won(g)) wins++;
    else if (g.result !== '*') losses++;
  }
  // 몇 수 만에 끝난 게임의 정확도(대개 100)는 추세를 왜곡하므로 8수 이상만
  const accs = rev.filter((g) => (g.summary!.userMoves ?? 30) >= 8).map((g) => g.summary!.accuracy);
  const recent = accs.slice(-10);
  const prev = accs.slice(-20, -10);
  const recentAcc = avg(recent);
  const trend: number | null = prev.length ? recentAcc - avg(prev) : null;
  // 저장된 값 대신 현재 보정표로 다시 계산(예전에 리뷰한 게임도 같은 기준)
  // 내 수가 8수 미만인 짧은 게임은 레이팅 추정에서 뺌
  const rated = rev.filter((g) => (g.summary!.userMoves ?? 30) >= 8);
  const recentRating = rated.length
    ? Math.round(avg(rated.slice(-10).map((g) => estimateRating(g.summary!.accuracy, g.summary!.userMoves ?? 30))) / 50) * 50
    : 0;

  const phaseAvg = (k: PhaseKey) => {
    const v = rev.map((g) => g.summary!.phase[k]).filter((x): x is number => x !== null);
    return v.length ? avg(v) : null;
  };
  const phase: Record<PhaseKey, number | null> = {
    opening: phaseAvg('opening'),
    middlegame: phaseAvg('middlegame'),
    endgame: phaseAvg('endgame'),
  };

  const totalMoves = rev.reduce((a, g) => a + g.summary!.userMoves, 0) || 1;
  const tagSum: Partial<Record<Tag, number>> = {};
  for (const g of rev) for (const [t, c] of Object.entries(g.summary!.tags)) tagSum[t as Tag] = (tagSum[t as Tag] ?? 0) + (c ?? 0);
  const weak = (Object.entries(tagSum) as [Tag, number][])
    .map(([tag, c]) => ({ tag, rate: (c / totalMoves) * 100 }))
    .filter((w) => w.rate > 0)
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 6);

  const plan: string[] = [];
  for (const w of weak.slice(0, 2)) plan.push(`${TAG_INFO[w.tag].ko}: ${TAG_INFO[w.tag].tip}`);
  const weakest = (Object.entries(phase) as [PhaseKey, number | null][])
    .filter((e): e is [PhaseKey, number] => e[1] !== null)
    .sort((a, b) => a[1] - b[1])[0];
  if (weakest) plan.push(`가장 약한 단계는 ${PHASE_KO[weakest[0]]}(${weakest[1].toFixed(0)})예요. 리뷰에서 이 단계의 실수를 골라 다시 두어 보세요.`);
  plan.push('하루 10분: 내 실수 퍼즐 → 봇과 1게임 → 바로 리뷰. 이 루틴을 일주일 반복하세요.');
  if (recentAcc >= 85) plan.push('정확도가 높아요. 한 단계 강한 봇에 도전할 때예요.');

  const om = new Map<string, { n: number; pts: number; acc: number }>();
  for (const g of rev) {
    const name = g.summary!.opening;
    if (!name || (g.summary!.userMoves ?? 30) === 0) continue;
    const fam = name.split(':')[0];
    const o = om.get(fam) ?? { n: 0, pts: 0, acc: 0 };
    o.n++;
    o.acc += g.summary!.accuracy;
    o.pts += g.result === '1/2-1/2' ? 0.5 : won(g) ? 1 : 0;
    om.set(fam, o);
  }
  const openings = [...om.entries()]
    .map(([name, o]) => ({ name, n: o.n, score: (o.pts / o.n) * 100, acc: o.acc / o.n }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 8);

  return { reviewed: rev.length, wins, draws, losses, recentAcc, trend, recentRating, accSeries: accs.slice(-20), phase, weak, plan, openings };
}
