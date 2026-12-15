// 앱 업데이트
// - 새 서비스워커는 받자마자 스스로 활성화(skipWaiting·clientsClaim): 예전 버전 화면에서도 새 버전으로 넘어가게.
// - 이 페이지는 제어권이 바뀌면(controllerchange) 대국 중이 아니면 바로 새로고침, 대국 중이면 버튼으로 알림.
// - 홈 화면 앱(iOS)은 켜 둔 채로 다시 열면 새 버전을 확인하지 않으므로, 다시 볼 때마다·30분마다 확인.
import { useSyncExternalStore } from 'react';

let ready = false;
let registration: ServiceWorkerRegistration | null = null;
/** 새로고침하면 안 되는 이유들(대국 중, 리뷰 분석 중 등) */
const busyKeys = new Set<string>();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const reload = () => window.location.reload();

export function initPwa() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) {
      hadController = true; // 처음 설치: 새로고침할 필요 없음
      return;
    }
    ready = true;
    if (!busyKeys.size) reload();
    else emit();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
      .then((reg) => {
        // 강력 새로고침 뒤에는 controller가 없어도 이미 설치된 서비스워커가 있으면 다음 교체는 '업데이트'
        registration = reg;
        if (reg.active) hadController = true;
        const check = () => void reg.update().catch(() => {});
        setInterval(check, 30 * 60 * 1000);
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) check();
        });
      })
      .catch(() => {});
  });
}

/**
 * 새로고침되면 안 되는 상태 표시(key별). 바쁠 때 온 업데이트는 '새 버전이 있어요' 버튼으로만 알리고,
 * 나중에 한가해져도 갑자기 새로고침하지 않음(사용자가 누르거나 다음에 앱을 열 때 적용)
 */
export function setBusy(v: boolean, key = 'play') {
  if (v) busyKeys.add(key);
  else busyKeys.delete(key);
}

export function useUpdateReady(): { ready: boolean; apply: () => void } {
  const r = useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => ready,
  );
  return { ready: r, apply: reload };
}

/** 설정 화면의 '업데이트 확인': 새 버전이 있으면 받는 중(받고 나면 저절로 새로고침), 없으면 최신 */
export async function checkForUpdate(): Promise<'latest' | 'updating' | 'ready' | 'offline'> {
  if (ready) return 'ready';
  if (!registration) return 'latest';
  try {
    await registration.update();
  } catch {
    return 'offline';
  }
  return registration.installing || registration.waiting ? 'updating' : 'latest';
}

/** 빌드 버전(설정 화면 표시용) */
export const BUILD = `${__BUILD_DATE__} · ${__BUILD_COMMIT__}`;
