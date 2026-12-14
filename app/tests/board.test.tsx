// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import Board, { premoveTargets } from '../src/chess/Board';
import { Chess } from 'chess.js';

// jsdom에는 레이아웃이 없으므로 보드를 800×800으로 가정(칸 = 100px)
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    left: 0, top: 0, width: 800, height: 800, right: 800, bottom: 800, x: 0, y: 0, toJSON: () => ({}),
  } as DOMRect);
  // jsdom에 없는 포인터 캡처
  (HTMLElement.prototype as unknown as { setPointerCapture: () => void }).setPointerCapture = () => {};
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** 백 기준 화면 좌표(칸 중앙) */
function at(sq: string, flipped = false) {
  const f = 'abcdefgh'.indexOf(sq[0]);
  const r = +sq[1] - 1;
  const fx = flipped ? 7 - f : f;
  const fy = flipped ? r : 7 - r;
  return { clientX: fx * 100 + 50, clientY: fy * 100 + 50, pointerId: 1, button: 0 };
}

function board(container: HTMLElement) {
  return container.querySelector('.board') as HTMLElement;
}

function tap(el: HTMLElement, sq: string, flipped = false) {
  fireEvent.pointerDown(el, at(sq, flipped));
  fireEvent.pointerUp(el, at(sq, flipped));
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('Board', () => {
  it('탭-탭으로 합법수를 두고, 선택하면 갈 수 있는 칸을 점으로 표시', () => {
    const onMove = vi.fn();
    const { container } = render(<Board fen={START} orientation="w" interactive onMove={onMove} />);
    const el = board(container);
    tap(el, 'e2');
    expect(container.querySelectorAll('.sq-dot').length).toBe(2); // e3, e4
    tap(el, 'e4');
    expect(onMove).toHaveBeenCalledWith('e2e4');
  });

  it('불법 수·상대 기물·비활성 보드는 무시', () => {
    const onMove = vi.fn();
    const { container, rerender } = render(<Board fen={START} orientation="w" interactive onMove={onMove} />);
    const el = board(container);
    tap(el, 'e2');
    tap(el, 'e5'); // 불법
    tap(el, 'e7'); // 상대 기물 선택 불가
    expect(onMove).not.toHaveBeenCalled();
    rerender(<Board fen={START} orientation="w" interactive={false} onMove={onMove} />);
    tap(el, 'e2');
    tap(el, 'e4');
    expect(onMove).not.toHaveBeenCalled();
  });

  it('moveColor가 둘 차례와 다르면 움직일 수 없음', () => {
    const onMove = vi.fn();
    const { container } = render(<Board fen={START} orientation="w" interactive moveColor="b" onMove={onMove} />);
    tap(board(container), 'e2');
    tap(board(container), 'e4');
    expect(onMove).not.toHaveBeenCalled();
  });

  it('드래그로 두기', () => {
    const onMove = vi.fn();
    const { container } = render(<Board fen={START} orientation="w" interactive onMove={onMove} />);
    const el = board(container);
    fireEvent.pointerDown(el, at('g1'));
    fireEvent.pointerMove(el, at('g2'));
    expect(container.querySelector('.drag-ghost')).not.toBeNull();
    fireEvent.pointerMove(el, at('f3'));
    fireEvent.pointerUp(el, at('f3'));
    expect(onMove).toHaveBeenCalledWith('g1f3');
  });

  it('회귀: 천천히 조금씩 끌어도(이벤트마다 2px) 드래그로 인식되어 수가 두어짐', () => {
    const onMove = vi.fn();
    const { container } = render(<Board fen={START} orientation="w" interactive onMove={onMove} />);
    const el = board(container);
    const s = at('e2');
    fireEvent.pointerDown(el, s);
    for (let dy = 2; dy <= 200; dy += 2) fireEvent.pointerMove(el, { ...s, clientY: s.clientY - dy });
    fireEvent.pointerUp(el, at('e4'));
    expect(onMove).toHaveBeenCalledWith('e2e4');
  });

  it('짧게 움직여 바로 옆 칸에 놓아도 수가 두어짐', () => {
    const onMove = vi.fn();
    const { container } = render(<Board fen={START} orientation="w" interactive onMove={onMove} />);
    const el = board(container);
    // e2 칸 위쪽 끝에서 눌러 e3 칸 아래쪽 끝에 놓기(약 3px 이동)
    fireEvent.pointerDown(el, { clientX: 450, clientY: 601, pointerId: 1, button: 0 });
    fireEvent.pointerMove(el, { clientX: 450, clientY: 599, pointerId: 1, button: 0 });
    fireEvent.pointerUp(el, { clientX: 450, clientY: 598, pointerId: 1, button: 0 });
    expect(onMove).toHaveBeenCalledWith('e2e3');
  });

  it('흑 시점(뒤집힌 보드)에서도 좌표 변환이 맞음', () => {
    const onMove = vi.fn();
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    const { container } = render(<Board fen={fen} orientation="b" interactive onMove={onMove} />);
    tap(board(container), 'e7', true);
    tap(board(container), 'e5', true);
    expect(onMove).toHaveBeenCalledWith('e7e5');
  });

  it('승격: 선택 창에서 기물을 고름(나이트 승격)', () => {
    const onMove = vi.fn();
    const { container, getByLabelText } = render(<Board fen="7k/P7/8/8/8/8/8/K7 w - - 0 1" orientation="w" interactive onMove={onMove} />);
    tap(board(container), 'a7');
    tap(board(container), 'a8');
    expect(onMove).not.toHaveBeenCalled(); // 아직 고르기 전
    fireEvent.pointerDown(getByLabelText('n'));
    expect(onMove).toHaveBeenCalledWith('a7a8n');
  });

  it('캐슬링과 앙파상도 합법수로 표시', () => {
    const onMove = vi.fn();
    const castle = 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1';
    const { container, unmount } = render(<Board fen={castle} orientation="w" interactive onMove={onMove} />);
    tap(board(container), 'e1');
    tap(board(container), 'g1');
    expect(onMove).toHaveBeenLastCalledWith('e1g1');
    unmount();
    const ep = 'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3';
    const r2 = render(<Board fen={ep} orientation="w" interactive onMove={onMove} />);
    tap(board(r2.container), 'e5');
    tap(board(r2.container), 'f6');
    expect(onMove).toHaveBeenLastCalledWith('e5f6');
  });

  it('체크 표시, 직전 수 강조, 화살표, 분류 배지', () => {
    const fen = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    const { container } = render(
      <Board fen={fen} orientation="w" lastMove={['d8', 'h4']} arrows={[{ from: 'e2', to: 'e4', color: '#0a0' }]} badge={{ square: 'h4', cls: 'brilliant' }} />,
    );
    expect(container.querySelector('[data-square="e1"] .sq-check')).not.toBeNull();
    expect(container.querySelectorAll('.sq-last').length).toBe(2);
    expect(container.querySelectorAll('.arrows g').length).toBe(1);
    expect(container.querySelector('.board-badge')?.textContent).toBe('!!');
  });

  it('새 포지션이 오면 둔 기물이 미끄러지는 애니메이션(드래그로 둔 수는 제외)', () => {
    const onMove = vi.fn();
    const { container, rerender } = render(<Board fen={START} orientation="w" interactive onMove={onMove} />);
    const after = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    act(() => rerender(<Board fen={after} orientation="w" lastMove={['e2', 'e4']} interactive onMove={onMove} />));
    const slid = container.querySelector('.piece.slide') as HTMLElement;
    expect(slid?.parentElement?.dataset.square).toBe('e4');
    expect(slid.style.getPropertyValue('--dy')).toBe('200%');
    // 뒤로 가기 등 animate=false
    act(() => rerender(<Board fen={START} orientation="w" lastMove={null} animate={false} onMove={onMove} />));
    expect(container.querySelector('.piece.slide')).toBeNull();
  });

  describe('미리 두기', () => {
    // 백이 e4를 둔 뒤, 흑(봇) 차례
    const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

    it('상대 차례에 내 기물을 탭-탭하면 수를 예약하고, 칸을 표시', () => {
      const onPremove = vi.fn();
      const onMove = vi.fn();
      const { container, rerender } = render(<Board fen={AFTER_E4} orientation="w" interactive moveColor="w" onMove={onMove} onPremove={onPremove} />);
      const el = board(container);
      tap(el, 'g1');
      tap(el, 'f3');
      expect(onPremove).toHaveBeenCalledWith('g1f3');
      expect(onMove).not.toHaveBeenCalled();
      rerender(<Board fen={AFTER_E4} orientation="w" interactive moveColor="w" premove="g1f3" onMove={onMove} onPremove={onPremove} />);
      expect(container.querySelectorAll('.sq-pre').length).toBe(2);
    });

    it('드래그로도 예약되고, 지금은 막혀 있어도 길이 열릴 수 있는 칸(비숍 대각선)도 허용', () => {
      const onPremove = vi.fn();
      const { container } = render(<Board fen={AFTER_E4} orientation="w" interactive moveColor="w" onPremove={onPremove} />);
      const el = board(container);
      fireEvent.pointerDown(el, at('f1'));
      fireEvent.pointerMove(el, at('c4'));
      fireEvent.pointerUp(el, at('c4'));
      expect(onPremove).toHaveBeenLastCalledWith('f1c4');
      // 폰 대각선(지금은 잡을 기물이 없어도) 예약 가능, 모양이 안 맞는 칸은 불가
      tap(el, 'd2');
      tap(el, 'e3');
      expect(onPremove).toHaveBeenLastCalledWith('d2e3');
      onPremove.mockClear();
      tap(el, 'g1');
      tap(el, 'g3');
      expect(onPremove).not.toHaveBeenCalled();
    });

    it('빈 곳을 누르거나 우클릭하면 예약 취소', () => {
      const onPremove = vi.fn();
      const { container } = render(<Board fen={AFTER_E4} orientation="w" interactive moveColor="w" premove="g1f3" onPremove={onPremove} />);
      const el = board(container);
      tap(el, 'd5');
      expect(onPremove).toHaveBeenLastCalledWith(null);
      onPremove.mockClear();
      fireEvent.pointerDown(el, { ...at('a6'), button: 2 });
      expect(onPremove).toHaveBeenLastCalledWith(null);
    });

    it('승격 칸으로 예약하면 퀸 승격', () => {
      const onPremove = vi.fn();
      const { container } = render(<Board fen="7k/P7/8/8/8/8/8/K7 b - - 0 1" orientation="w" interactive moveColor="w" onPremove={onPremove} />);
      const el = board(container);
      tap(el, 'a7');
      tap(el, 'a8');
      expect(onPremove).toHaveBeenCalledWith('a7a8q');
    });

    it('premoveTargets: 나이트·킹(캐슬링)·상대 기물은 계산 안 함', () => {
      const c = new Chess(AFTER_E4);
      expect(premoveTargets(c, 'g1', 'w').sort()).toEqual(['e2', 'f3', 'h3']);
      expect(premoveTargets(c, 'e7', 'w')).toEqual([]);
      const castle = new Chess('r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R b KQkq - 0 1');
      expect(premoveTargets(castle, 'e1', 'w')).toEqual(expect.arrayContaining(['g1', 'c1']));
    });
  });
});
