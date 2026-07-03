// 復習システム: 簡易ライトナー方式 (忘却曲線ベース)
// box 0=新規, 1=翌日, 2=3日後, 3=1週間後, 4=2週間後, 5=1ヶ月後
// 正解で次の箱へ (最大 box5 のまま30日周期)、不正解で box1 に戻して翌日再出題。

import { load, save, todayStr, addDays, uid } from './store.js';

const INTERVALS = [0, 1, 3, 7, 14, 30]; // box -> 次回までの日数

export function addCard(subject, front, back) {
  const d = load();
  const t = todayStr();
  const card = {
    id: uid(), subject,
    front: front.trim(), back: back.trim(),
    box: 0, due: t, created: t, lastReviewed: '',
    correct: 0, wrong: 0,
  };
  d.cards.push(card);
  save();
  return card;
}

export function deleteCard(id) {
  const d = load();
  d.cards = d.cards.filter(c => c.id !== id);
  save();
}

export function dueCards(dateStr = todayStr()) {
  return load().cards.filter(c => c.due <= dateStr)
    .sort((a, b) => a.due.localeCompare(b.due));
}

export function answer(card, ok) {
  const d = load();
  const c = d.cards.find(x => x.id === card.id);
  if (!c) return;
  const t = todayStr();
  if (ok) {
    c.box = Math.min(c.box + 1, INTERVALS.length - 1);
    c.correct = (c.correct || 0) + 1;
  } else {
    c.box = 1;
    c.wrong = (c.wrong || 0) + 1;
  }
  c.due = addDays(t, INTERVALS[c.box]);
  c.lastReviewed = t;
  save();
}

// 次にこのカードが何日後に出るか (UI 表示用)
export function nextIntervalDays(card, ok) {
  const box = ok ? Math.min(card.box + 1, INTERVALS.length - 1) : 1;
  return INTERVALS[box];
}
