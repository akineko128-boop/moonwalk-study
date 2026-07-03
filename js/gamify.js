// ゲーミフィケーション: XP・レベル称号・ストリーク・バッジ・デイリークエスト
// 称号やバッジ名は MJ の曲/アルバム名のオマージュ (楽曲・歌詞・画像は使わない)

import { load, save, todayStr, addDays, minutesOn, SUBJECTS } from './store.js';

export const LEVELS = [
  { xp: 0,     title: 'Got to Be There' },
  { xp: 100,   title: 'Music & Me' },
  { xp: 250,   title: 'Forever, Study' },
  { xp: 500,   title: 'Off the Wall' },
  { xp: 900,   title: 'Thriller' },
  { xp: 1400,  title: 'Bad' },
  { xp: 2100,  title: 'Dangerous' },
  { xp: 3000,  title: 'HIStory' },
  { xp: 4200,  title: 'Invincible' },
  { xp: 5600,  title: 'This Is It' },
  { xp: 7500,  title: 'King of Study' },
];

export const BADGES = [
  { id: 'rock-with-you',   name: 'Rock With You',    desc: 'はじめて勉強を記録した' },
  { id: 'moonwalker',      name: 'Moonwalker',       desc: '7日連続で勉強した' },
  { id: 'bad-tour',        name: 'BAD Tour',         desc: '30日連続で勉強した' },
  { id: 'dont-stop',       name: "Don't Stop",       desc: '1日のクエストを全部クリアした' },
  { id: 'smooth-criminal', name: 'Smooth Criminal',  desc: 'クイズ1セットを全問正解した' },
  { id: 'beat-it',         name: 'Beat It',          desc: 'どれかの教科で正答率80%を達成 (20問以上)' },
  { id: 'thriller-night',  name: 'Thriller Night',   desc: '21時以降に復習をやりきった' },
  { id: 'heal-the-world',  name: 'Heal the World',   desc: '5教科すべてを記録した' },
  { id: 'mirror',          name: 'Man in the Mirror',desc: '復習カードに合計100回正解した' },
  { id: 'history-100h',    name: 'HIStory 100h',     desc: '勉強時間が合計100時間をこえた' },
];

export function levelInfo() {
  const xp = load().game.xp;
  let idx = 0;
  for (let i = 0; i < LEVELS.length; i++) if (xp >= LEVELS[i].xp) idx = i;
  const cur = LEVELS[idx];
  const next = LEVELS[idx + 1] || null;
  const span = next ? next.xp - cur.xp : 1;
  const progress = next ? (xp - cur.xp) / span : 1;
  return { level: idx + 1, title: cur.title, xp, next, progress };
}

// XP を加算し、レベルアップしたら true を返す
export function addXP(n) {
  const d = load();
  const before = levelInfo().level;
  d.game.xp += n;
  save();
  return levelInfo().level > before;
}

// なにか学習アクティビティがあった日にストリークを更新する
export function touchStreak() {
  const d = load();
  const t = todayStr();
  const st = d.game.streak;
  if (st.lastDate === t) return;
  st.current = (st.lastDate === addDays(t, -1)) ? st.current + 1 : 1;
  st.best = Math.max(st.best, st.current);
  st.lastDate = t;
  save();
}

export function grantBadge(id) {
  const d = load();
  if (d.game.badges[id]) return null;
  d.game.badges[id] = todayStr();
  save();
  return BADGES.find(b => b.id === id) || null;
}

// 現在の状態から新たに条件を満たしたバッジを付与し、付与リストを返す
export function checkBadges() {
  const d = load();
  const got = [];
  const tryGrant = (cond, id) => { if (cond) { const b = grantBadge(id); if (b) got.push(b); } };

  tryGrant(d.logs.length >= 1, 'rock-with-you');
  tryGrant(d.game.streak.current >= 7, 'moonwalker');
  tryGrant(d.game.streak.current >= 30, 'bad-tour');

  const usedSubjects = new Set(d.logs.map(l => l.subject));
  tryGrant(SUBJECTS.every(s => usedSubjects.has(s.id)), 'heal-the-world');

  const totalMin = d.logs.reduce((s, l) => s + l.minutes, 0);
  tryGrant(totalMin >= 100 * 60, 'history-100h');

  const totalCorrect = d.cards.reduce((s, c) => s + (c.correct || 0), 0);
  tryGrant(totalCorrect >= 100, 'mirror');

  for (const sid of Object.keys(d.quizStats.bySubject)) {
    const st = d.quizStats.bySubject[sid];
    tryGrant(st.asked >= 20 && st.correct / st.asked >= 0.8, 'beat-it');
  }
  return got;
}

// ---- デイリークエスト ----
export function computeQuests() {
  const d = load();
  const t = todayStr();
  const min = minutesOn(t);

  const dueCards = d.cards.filter(c => c.due <= t);
  const reviewedToday = d.cards.filter(c => c.lastReviewed === t).length;
  const addedToday = d.cards.filter(c => c.created === t).length;

  let reviewQuest;
  if (dueCards.length > 0) {
    reviewQuest = { id: 'review', label: `今日の復習をぜんぶ終わらせる (残り${dueCards.length}枚)`, done: false };
  } else if (reviewedToday > 0 || (d.cards.length > 0 && addedToday > 0)) {
    reviewQuest = { id: 'review', label: '今日の復習をぜんぶ終わらせる', done: true };
  } else if (d.cards.length === 0) {
    reviewQuest = { id: 'review', label: '復習カードを1枚つくる', done: addedToday > 0 };
  } else {
    reviewQuest = { id: 'review', label: '復習カードを1枚追加 or 復習する', done: false };
  }

  const sessionsToday = d.quizStats.sessions.filter(s => s.date === t).length;

  return [
    { id: 'study', label: '25分以上勉強する', done: min >= 25, progress: `${min}/25分` },
    reviewQuest,
    { id: 'quiz', label: 'クイズを1セットやる (10問)', done: sessionsToday >= 1 },
  ];
}

// 全クエスト達成なら1回だけボーナス (XP + ミニゲーム1プレイ) を付与
export function grantQuestRewardIfDone() {
  const d = load();
  const t = todayStr();
  if (d.game.questReward === t) return null;
  const quests = computeQuests();
  if (!quests.every(q => q.done)) return null;
  d.game.questReward = t;
  d.game.playsAvailable += 1;
  save();
  addXP(30);
  const badge = grantBadge('dont-stop');
  return { xp: 30, badge };
}

// 学習アクティビティ後にまとめて呼ぶ共通処理。通知メッセージの配列を返す。
export function afterActivity(xp) {
  const msgs = [];
  touchStreak();
  if (xp > 0 && addXP(xp)) {
    msgs.push(`レベルアップ! 「${levelInfo().title}」になった!`);
  }
  for (const b of checkBadges()) msgs.push(`バッジ獲得: ${b.name}`);
  const reward = grantQuestRewardIfDone();
  if (reward) {
    msgs.push('デイリークエスト全達成! +30XP & ミニゲーム1プレイ解放!');
    if (reward.badge) msgs.push(`バッジ獲得: ${reward.badge.name}`);
  }
  return msgs;
}
