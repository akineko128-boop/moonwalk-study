// アプリ本体: ルーティング・ヘッダー・トースト通知

import { load } from './store.js';
import { levelInfo } from './gamify.js';
import { renderHome, renderStudy, renderReview, renderQuiz, renderRecords, renderGame, renderSettings } from './views.js';
import { renderParent } from './parent.js';

export function esc(s) {
  return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

// ---- トースト通知 ----
export function toast(msg) {
  const box = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.classList.add('show'), 20);
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 400);
  }, 3200);
}

// ---- 画面を離れるときの後始末 (タイマー表示の interval、ミニゲームの中断など) ----
let leaveHandler = null;
export function setLeaveHandler(fn) { leaveHandler = fn; }

// ---- ヘッダー ----
export function refreshHeader() {
  const d = load();
  const li = levelInfo();
  document.getElementById('hdrLevel').textContent = `Lv.${li.level}`;
  document.getElementById('hdrTitle').textContent = li.title;
  document.getElementById('hdrXpFill').style.width = `${Math.round(li.progress * 100)}%`;
  const st = d.game.streak;
  document.getElementById('hdrStreak').textContent = st.current > 0 ? `${st.current}日連続` : '';
}

// ---- ルーティング ----
const routes = {
  home: renderHome,
  study: renderStudy,
  review: renderReview,
  quiz: renderQuiz,
  records: renderRecords,
  game: renderGame,
  settings: renderSettings,
  parent: renderParent,
};

function currentRoute() {
  const h = location.hash.replace(/^#\//, '');
  return routes[h] ? h : 'home';
}

function render() {
  if (leaveHandler) { try { leaveHandler(); } catch {} leaveHandler = null; }
  const route = currentRoute();
  const view = document.getElementById('view');
  view.scrollTop = 0;
  window.scrollTo(0, 0);
  routes[route](view);
  document.querySelectorAll('#tabbar .tab').forEach(t =>
    t.classList.toggle('on', t.dataset.route === route));
  refreshHeader();
}

window.addEventListener('hashchange', render);

document.getElementById('tabbar').addEventListener('click', e => {
  const tab = e.target.closest('.tab');
  if (tab) location.hash = '#/' + tab.dataset.route;
});
document.getElementById('gearBtn').addEventListener('click', () => location.hash = '#/settings');

load();
render();

// ---- PWA ----
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('./sw.js').catch(e => console.warn('SW登録失敗', e));
}
