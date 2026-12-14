// WebAudio로 합성한 효과음(에셋 불필요). iOS는 첫 터치 후에만 소리가 나므로 unlock 처리.
import { getSettings } from '../store/settings';

let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  // iOS는 'suspended' 외에 'interrupted'(통화·백그라운드 후) 상태도 있음
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  return ctx;
}

export function unlockAudio() {
  ac();
}

/** 사용자 제스처(손을 뗄 때)와 앱 복귀 때마다 오디오를 깨움 — 앱 시작 시 한 번 호출 */
export function installAudioUnlock() {
  const wake = () => {
    if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => {});
    else if (!ctx) ac();
  };
  window.addEventListener('pointerup', wake, { passive: true });
  window.addEventListener('touchend', wake, { passive: true });
  window.addEventListener('keydown', wake);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && ctx && ctx.state !== 'running') void ctx.resume().catch(() => {});
  });
}

function knock(freq: number, dur: number, gain: number, when = 0) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + when;
  // 짧은 노이즈 + 저역 통과 = 나무 두드리는 소리
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  f.Q.value = 6;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}

function tone(freq: number, dur: number, gain: number, when = 0) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + when;
  const o = a.createOscillator();
  o.type = 'sine';
  o.frequency.value = freq;
  const g = a.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export type SoundKind = 'move' | 'capture' | 'check' | 'end' | 'good' | 'bad';

export function play(kind: SoundKind) {
  if (!getSettings().sound) return;
  try {
    switch (kind) {
      case 'move':
        knock(1800, 0.07, 1.4);
        break;
      case 'capture':
        knock(1100, 0.1, 1.8);
        knock(2400, 0.05, 0.8, 0.03);
        break;
      case 'check':
        knock(1600, 0.07, 1.4);
        tone(880, 0.15, 0.12, 0.02);
        break;
      case 'end':
        tone(523, 0.25, 0.12);
        tone(659, 0.25, 0.12, 0.12);
        tone(784, 0.4, 0.12, 0.24);
        break;
      case 'good':
        tone(660, 0.12, 0.1);
        tone(990, 0.2, 0.1, 0.08);
        break;
      case 'bad':
        tone(330, 0.2, 0.1);
        tone(247, 0.3, 0.1, 0.12);
        break;
    }
  } catch {
    /* ignore */
  }
}

export function playForSan(san: string) {
  if (san.includes('#')) play('end');
  else if (san.includes('+')) play('check');
  else if (san.includes('x')) play('capture');
  else play('move');
}
