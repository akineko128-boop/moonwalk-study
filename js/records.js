// 成績管理: 定期テスト (5教科 各100点 + 9教科評定) と模試 (フクト等 各60点/偏差値/判定)

import { load, save, uid, SUBJECTS } from './store.js';

export const JUDGES = ['A', 'B', 'C', 'D', 'E'];

export function addTest(entry) {
  const d = load();
  const t = {
    id: uid(),
    kind: entry.kind,                 // 'teiki' | 'moshi'
    name: entry.name.trim(),
    date: entry.date,
    scores: {},                       // 教科id -> 点数 (未入力は含めない)
    naishin: entry.naishin ?? null,   // 9教科評定合計 (45点満点, 定期のみ任意)
    dev: entry.dev ?? null,           // 偏差値 (模試のみ任意)
    judge: entry.judge || '',         // 判定 (模試のみ任意)
    memo: (entry.memo || '').trim(),
  };
  for (const s of SUBJECTS) {
    const v = entry.scores[s.id];
    if (v !== '' && v != null && !Number.isNaN(Number(v))) t.scores[s.id] = Number(v);
  }
  d.tests.push(t);
  d.tests.sort((a, b) => a.date.localeCompare(b.date));
  save();
  return t;
}

export function deleteTest(id) {
  const d = load();
  d.tests = d.tests.filter(t => t.id !== id);
  save();
}

export function testsOf(kind) {
  return load().tests.filter(t => t.kind === kind);
}

export function totalScore(t) {
  return Object.values(t.scores).reduce((s, v) => s + v, 0);
}

export function maxScore(t) {
  const per = t.kind === 'teiki' ? 100 : 60;
  return Object.keys(t.scores).length * per;
}
