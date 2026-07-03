// データ層: localStorage への永続化・スキーマ管理・エクスポート/インポート
// 個人情報 (名前・成績) はすべてここ経由で端末内にのみ保存される。

const KEY = 'mws:v1';

export const SUBJECTS = [
  { id: 'eng',  name: '英語', color: '#e03131' },
  { id: 'math', name: '数学', color: '#4dabf7' },
  { id: 'jpn',  name: '国語', color: '#f2c14e' },
  { id: 'sci',  name: '理科', color: '#51cf66' },
  { id: 'soc',  name: '社会', color: '#cc5de8' },
];

export function subjectName(id) {
  const s = SUBJECTS.find(s => s.id === id);
  return s ? s.name : id;
}
export function subjectColor(id) {
  const s = SUBJECTS.find(s => s.id === id);
  return s ? s.color : '#aaa';
}

// 香住丘高校の目安 (フクトC判定ライン相当)。設定画面で変更可能。
export const COURSE_PRESETS = [
  { id: 'futsu',  name: '普通科',                       dev: 58, naishin: 36, score: 230 },
  { id: 'suri',   name: '普通科 数理コミュニケーション', dev: 62, naishin: 38, score: 245 },
  { id: 'eigo',   name: '英語科',                       dev: 62, naishin: 38, score: 245 },
];

function defaults() {
  return {
    version: 1,
    createdAt: Date.now(),
    profile: {
      nickname: '',
      school: '香住丘高校',
      course: 'futsu',
      examDate: '2028-03-07',      // 令和10年度は未発表のため例年並みの仮日程 (設定で変更可)
      targetDev: 58,
      targetNaishin: 36,
      targetScore: 230,            // フクト/模試 5教科300点満点での目標
      targetTeiki: 400,            // 定期テスト 5教科500点満点での目標
    },
    logs: [],       // {id, date:'YYYY-MM-DD', subject, minutes, note, source}
    cards: [],      // {id, subject, front, back, box:0-5, due:'YYYY-MM-DD', created, correct, wrong}
    tests: [],      // {id, kind:'teiki'|'moshi', name, date, scores:{eng..soc}, naishin?, dev?, judge?, memo}
    quizStats: { bySubject: {}, sessions: [] },
    game: {
      xp: 0,
      streak: { current: 0, best: 0, lastDate: '' },
      badges: {},               // id -> 取得日 'YYYY-MM-DD'
      questReward: '',          // 全クエスト達成ボーナスを付与済みの日付
      playsAvailable: 0,        // ミニゲーム残りプレイ回数
      bestGameScore: 0,
    },
    meta: { lastExportAt: 0 },
  };
}

let data = null;

export function load() {
  if (data) return data;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      data = migrate(parsed);
      return data;
    }
  } catch (e) {
    console.error('load failed, starting fresh', e);
  }
  data = defaults();
  save();
  return data;
}

// 将来スキーマを変えるときはここで version を見て変換する
function migrate(d) {
  const base = defaults();
  const merged = Object.assign(base, d);
  merged.profile = Object.assign(base.profile, d.profile || {});
  merged.game = Object.assign(base.game, d.game || {});
  merged.game.streak = Object.assign(base.game.streak, (d.game || {}).streak || {});
  merged.quizStats = Object.assign(base.quizStats, d.quizStats || {});
  merged.meta = Object.assign(base.meta, d.meta || {});
  return merged;
}

export function save() {
  if (!data) return;
  localStorage.setItem(KEY, JSON.stringify(data));
}

// ---- 日付ヘルパー (端末ローカル時刻基準) ----
export function todayStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + n);
  return todayStr(dt);
}

export function daysBetween(fromStr, toStr) {
  const [y1, m1, d1] = fromStr.split('-').map(Number);
  const [y2, m2, d2] = toStr.split('-').map(Number);
  const a = new Date(y1, m1 - 1, d1);
  const b = new Date(y2, m2 - 1, d2);
  return Math.round((b - a) / 86400000);
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ---- 集計 ----
export function minutesOn(dateStr) {
  return load().logs.filter(l => l.date === dateStr).reduce((s, l) => s + l.minutes, 0);
}

export function minutesInRange(fromStr, toStr) {
  return load().logs.filter(l => l.date >= fromStr && l.date <= toStr)
    .reduce((s, l) => s + l.minutes, 0);
}

export function minutesBySubject(fromStr, toStr) {
  const out = {};
  for (const s of SUBJECTS) out[s.id] = 0;
  for (const l of load().logs) {
    if (l.date >= fromStr && l.date <= toStr) out[l.subject] = (out[l.subject] || 0) + l.minutes;
  }
  return out;
}

// ---- バックアップ ----
export function exportJson() {
  const d = load();
  d.meta.lastExportAt = Date.now();
  save();
  return JSON.stringify(d, null, 1);
}

export function importJson(text) {
  const parsed = JSON.parse(text);
  if (typeof parsed !== 'object' || parsed === null || !Array.isArray(parsed.logs) || !Array.isArray(parsed.cards)) {
    throw new Error('MoonWalk Study のバックアップファイルではありません');
  }
  data = migrate(parsed);
  save();
  return data;
}

export function resetAll() {
  data = defaults();
  save();
}
