import type { Color } from 'chess.js';
import type { Score } from '../engine/stockfish';

/** 백 기준 기대 점수(0~1). 공개 데이터로 맞춘 로지스틱 곡선 */
export function winWhite(s: Score): number {
  if (s.mate !== undefined) {
    if (s.mate > 0) return 1;
    if (s.mate < 0) return 0;
    return 0.5;
  }
  const cp = Math.max(-1500, Math.min(1500, s.cp ?? 0));
  return 1 / (1 + Math.exp(-0.00368208 * cp));
}

export function winFor(s: Score, color: Color): number {
  const w = winWhite(s);
  return color === 'w' ? w : 1 - w;
}

/** 수 하나의 정확도(0~100). Δ는 승률 % 단위 */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  const d = Math.max(0, (winBefore - winAfter) * 100);
  const a = 103.1668100711649 * Math.exp(-0.04354415386753951 * d) - 3.166924740191411;
  return Math.max(0, Math.min(100, a));
}

/** 게임 정확도: 산술평균과 조화평균의 평균(큰 실수에 더 민감) */
export function gameAccuracy(accs: number[]): number {
  if (accs.length === 0) return 0;
  const mean = accs.reduce((a, b) => a + b, 0) / accs.length;
  const harm = accs.length / accs.reduce((a, b) => a + 1 / Math.max(1, b), 0);
  return (mean + harm) / 2;
}

/**
 * 한 게임 정확도 → chess.com 래피드 레이팅 추정(참고용).
 * Lichess 래피드·클래식 실제 대국 2,256판(2026-11, 같은 레이팅끼리)을 깊이 12로 분석해
 * 정확도 구간별 레이팅 중앙값을 구하고, lucb3(2025) 래피드 변환식으로 chess.com 값으로 바꾼 표.
 * 한 판의 정확도는 실력과 상관이 약해 가운데로 모이는 것이 정상(scripts/calibrate/accuracy_table.py).
 */
export function estimateRating(acc: number, moves: number): number {
  const pts: [number, number][] = [
    [30, 250],
    [46, 390],
    [53, 520],
    [58, 560],
    [63, 600],
    [68, 750],
    [72, 870],
    [76, 1030],
    [80, 1180],
    [83.5, 1290],
    [86.4, 1470],
    [89.4, 1570],
    [92.5, 1660],
    [95.4, 1720],
    [99, 1950],
  ];
  let r = pts[0][1];
  if (acc >= pts[pts.length - 1][0]) r = pts[pts.length - 1][1];
  else
    for (let i = 0; i < pts.length - 1; i++) {
      const [a0, r0] = pts[i];
      const [a1, r1] = pts[i + 1];
      if (acc >= a0 && acc < a1) {
        r = r0 + ((acc - a0) / (a1 - a0)) * (r1 - r0);
        break;
      }
    }
  // 짧은 게임은 신뢰도가 낮으므로 표본 중앙값(1000) 쪽으로 당김
  const w = Math.min(1, moves / 25);
  return Math.round((r * w + 1000 * (1 - w)) / 50) * 50;
}

/** 평가값 표시: +1.25 / -0.40 / M3 / -M2 (백 기준) */
export function formatScore(s: Score | undefined): string {
  if (!s) return '–';
  if (s.mate !== undefined) {
    if (s.mate === 0) return '#';
    // 체크메이트로 끝난 최종 포지션은 ±0.5로 표현(analyzeGame 참고)
    if (Math.abs(s.mate) < 1) return s.mate > 0 ? '1-0' : '0-1';
    return (s.mate > 0 ? 'M' : '-M') + Math.abs(s.mate);
  }
  const v = (s.cp ?? 0) / 100;
  return (v > 0 ? '+' : '') + v.toFixed(2);
}

/** 평가 막대용 0~1 (백 쪽 비율) */
export function evalBarRatio(s: Score | undefined): number {
  if (!s) return 0.5;
  if (s.mate !== undefined) return s.mate > 0 ? 1 : s.mate < 0 ? 0 : 0.5;
  const cp = Math.max(-1000, Math.min(1000, s.cp ?? 0));
  return 1 / (1 + Math.exp(-0.004 * cp));
}
