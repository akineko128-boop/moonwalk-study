// 勉強タイマー: タイムスタンプ基準で計測するのでバックグラウンドでも狂わない。
// 実行中の状態は localStorage に持ち、アプリを閉じても復帰できる。

import { load, save, todayStr, uid } from './store.js';

const TKEY = 'mws:timer';

export function getTimer() {
  try {
    const raw = localStorage.getItem(TKEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function startTimer(subject, mode) {
  // mode: 'pomodoro' (25分) | 'free'
  const t = { subject, mode, startTs: Date.now(), targetMin: mode === 'pomodoro' ? 25 : 0 };
  localStorage.setItem(TKEY, JSON.stringify(t));
  return t;
}

export function cancelTimer() {
  localStorage.removeItem(TKEY);
}

export function elapsedSec(t = getTimer()) {
  if (!t) return 0;
  return Math.floor((Date.now() - t.startTs) / 1000);
}

// タイマーを終了して学習ログに記録する。1分未満は記録しない。
export function finishTimer(note = '') {
  const t = getTimer();
  if (!t) return null;
  localStorage.removeItem(TKEY);
  let minutes = Math.floor((Date.now() - t.startTs) / 60000);
  if (t.mode === 'pomodoro') minutes = Math.min(minutes, t.targetMin);
  if (minutes < 1) return null;
  return addLog(t.subject, minutes, note, 'timer');
}

export function addLog(subject, minutes, note = '', source = 'manual', date = todayStr()) {
  const d = load();
  const log = { id: uid(), date, subject, minutes: Math.round(minutes), note: note.trim(), source };
  d.logs.push(log);
  save();
  return log;
}

export function deleteLog(id) {
  const d = load();
  d.logs = d.logs.filter(l => l.id !== id);
  save();
}
