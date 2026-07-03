// 5教科クイズ: 内蔵問題バンクから10問のセッションを作り、成績を記録する

import { load, save, todayStr } from './store.js';
import { QUESTIONS } from '../data/questions.js';

export const SESSION_SIZE = 10;

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// subject: 教科id または 'mix'
export function buildSession(subject) {
  const pool = subject === 'mix' ? QUESTIONS : QUESTIONS.filter(q => q.s === subject);
  const picked = shuffle(pool).slice(0, SESSION_SIZE);
  // 選択肢の順番もシャッフルして正解位置を覚えられないようにする
  return picked.map(q => {
    const order = shuffle(q.c.map((_, i) => i));
    return {
      subject: q.s,
      q: q.q,
      choices: order.map(i => q.c[i]),
      answer: order.indexOf(q.a),
      exp: q.e || '',
    };
  });
}

export function recordAnswer(subject, ok) {
  const d = load();
  const st = d.quizStats.bySubject[subject] || { asked: 0, correct: 0 };
  st.asked++;
  if (ok) st.correct++;
  d.quizStats.bySubject[subject] = st;
  save();
}

export function recordSession(subject, score, total) {
  const d = load();
  d.quizStats.sessions.push({ date: todayStr(), subject, score, total });
  if (d.quizStats.sessions.length > 300) d.quizStats.sessions.splice(0, d.quizStats.sessions.length - 300);
  save();
}

export function subjectAccuracy() {
  const d = load();
  const out = {};
  for (const [sid, st] of Object.entries(d.quizStats.bySubject)) {
    out[sid] = { asked: st.asked, rate: st.asked ? Math.round(st.correct / st.asked * 100) : 0 };
  }
  return out;
}

export function questionCount(subject) {
  return subject === 'mix' ? QUESTIONS.length : QUESTIONS.filter(q => q.s === subject).length;
}
