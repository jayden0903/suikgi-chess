// 앱 업데이트: 홈 화면 앱(iOS PWA)은 켜 둔 채로 다시 열면 새 버전을 확인하지 않으므로
// 다시 볼 때마다·30분마다 확인. 대국 중이면 자동 새로고침 대신 버튼으로 알림.
import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';

let ready = false;
let busy = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

let apply: (reload?: boolean) => Promise<void> = async () => {};

export function initPwa() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  apply = registerSW({
    immediate: true,
    onNeedRefresh() {
      ready = true;
      if (!busy) void apply(true);
      else emit();
    },
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      const check = () => void reg.update().catch(() => {});
      setInterval(check, 30 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) check();
      });
    },
  });
}

/** 대국처럼 새로고침되면 안 되는 상태 표시 */
export function setBusy(v: boolean) {
  busy = v;
  if (!v && ready) void apply(true);
}

export function useUpdateReady(): { ready: boolean; apply: () => void } {
  const r = useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => ready,
  );
  return { ready: r, apply: () => void apply(true) };
}

/** 빌드 버전(설정 화면 표시용) */
export const BUILD = `${__BUILD_DATE__} · ${__BUILD_COMMIT__}`;
