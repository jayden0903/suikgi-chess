// 짧은 알림(복사됨 등)
import { useEffect, useState } from 'react';

let push: ((msg: string) => void) | null = null;

export function toast(msg: string) {
  push?.(msg);
}

export async function copyText(text: string, done = '복사했어요') {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    toast('복사하지 못했어요');
  }
}

export function Toaster() {
  const [msg, setMsg] = useState<{ text: string; id: number } | null>(null);
  useEffect(() => {
    push = (text) => setMsg({ text, id: Date.now() });
    return () => {
      push = null;
    };
  }, []);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 1800);
    return () => clearTimeout(t);
  }, [msg]);
  return msg ? (
    <div className="toast" key={msg.id} role="status">
      {msg.text}
    </div>
  ) : null;
}
