import { it, expect } from 'vitest';
import { isHanging } from '../src/chess/util';
it('isHanging: 배터리·되잡기 교환 계산', () => {
  expect(isHanging('r5k1/R4ppp/2q1p3/n3P3/8/4P1P1/3Q1PP1/R5K1 w - - 0 1', 'a5')).not.toBeNull();
  // 지켜진 나이트를 같은 값 나이트로 잡을 수 있을 뿐이면 무방비 아님
  expect(isHanging('4k3/8/8/3n4/4P3/2N5/8/4K3 w - - 0 1', 'd5')).not.toBeNull(); // 폰이 잡음
  expect(isHanging('4k3/4p3/3n4/8/4N3/8/8/4K3 w - - 0 1', 'd6')).toBeNull(); // Nxd6 exd6
});
