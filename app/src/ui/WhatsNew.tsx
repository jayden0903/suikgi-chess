// 업데이트 뒤 한 번 보여주는 "새 기능" 카드(확인을 누르면 다시 안 보임)
import { useState } from 'react';

const ID = '2026-12-15c';
const KEY = 'suikgi:whatsnew';
const ITEMS = [
  '대국 화면과 리뷰 화면을 새로 디자인했어요. 폰에서는 보드가 화면 끝까지 차고, 리뷰는 보드를 고정한 채 설명만 넘겨 볼 수 있어요.',
  '탭을 5개로 정리했어요: 분석 보드는 리뷰 탭 오른쪽 위, 설정은 나 탭의 톱니 버튼에 있어요.',
  '봇이 사람처럼 둬요: 실제 사람 대국으로 학습한 신경망(Maia)으로, 레이팅도 사람 데이터로 다시 맞췄어요.',
  '미리 두기: 봇이 생각하는 동안 내 수를 예약할 수 있어요.',
  '리뷰 설명 강화: 무엇이 공격받고 있었는지, 최선 수가 무엇을 하는지, 놓친 기회가 무엇이었는지 알려줘요. 큰 실수로 보이는 수는 더 깊게 다시 확인해서 잘못 판정하는 일을 줄였어요.',
  '학습 탭: 전술·메이트 패턴 강의 9개와 오프닝 8개를 더했어요.',
  '퍼즐 러시: 3분 동안 최대한 많이 푸는 모드가 생겼어요(퍼즐 탭).',
];

export default function WhatsNew() {
  const [show, setShow] = useState(() => {
    try {
      if (localStorage.getItem(KEY) === ID) return false;
      // 처음 설치한 사용자(설정 기록 없음)에게는 보이지 않음
      if (!localStorage.getItem('suikgi:settings')) {
        localStorage.setItem(KEY, ID);
        return false;
      }
      return true;
    } catch {
      return false;
    }
  });
  if (!show) return null;
  const close = () => {
    try {
      localStorage.setItem(KEY, ID);
    } catch {
      /* 저장 못 해도 닫기 */
    }
    setShow(false);
  };
  return (
    <div className="whats-new" role="dialog" aria-label="새 기능">
      <b>새로워진 점</b>
      <ul>
        {ITEMS.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <button className="btn sm primary" onClick={close}>
        확인
      </button>
    </div>
  );
}
