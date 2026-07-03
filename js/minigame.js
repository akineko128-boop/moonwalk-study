// ご褒美ミニゲーム「BEAT NIGHT」: リズムタップゲーム
// 縮んでくるリングが中央のターゲットに重なった瞬間にタップ。
// デイリークエスト全達成で1プレイ解放される。

import { load, save } from './store.js';
import { addXP, levelInfo } from './gamify.js';

const BEATS = 20;
const APPROACH = 1100;   // リング出現からヒットまでのms
const PERFECT = 80, GOOD = 170, MISS_AFTER = 220;

export function playsAvailable() {
  return load().game.playsAvailable;
}

export function consumePlay() {
  const d = load();
  if (d.game.playsAvailable <= 0) return false;
  d.game.playsAvailable--;
  save();
  return true;
}

export function startGame(stage, onEnd) {
  stage.innerHTML = `
    <div class="game-hud">
      <span class="game-score">0</span>
      <span class="game-combo"></span>
    </div>
    <div class="game-target"></div>
    <div class="game-judge"></div>
  `;
  const scoreEl = stage.querySelector('.game-score');
  const comboEl = stage.querySelector('.game-combo');
  const judgeEl = stage.querySelector('.game-judge');

  // ビートのスケジュールを作る (だんだん速くなる)
  const t0 = performance.now() + 1200;
  const beats = [];
  let t = t0;
  for (let i = 0; i < BEATS; i++) {
    const interval = Math.max(650, 1050 - i * 22);
    t += interval;
    beats.push({ hitTime: t, el: null, resolved: false });
  }

  let score = 0, combo = 0, maxCombo = 0, judged = 0;
  let rafId = 0, ended = false;

  const maxScore = BEATS * 100 + BEATS * 10; // コンボボーナス込みの概算上限

  function setJudge(text, cls) {
    judgeEl.textContent = text;
    judgeEl.className = 'game-judge ' + cls;
    judgeEl.style.animation = 'none';
    void judgeEl.offsetWidth; // アニメーション再トリガー
    judgeEl.style.animation = '';
  }

  function resolve(beat, judgement) {
    beat.resolved = true;
    judged++;
    if (beat.el) { beat.el.remove(); beat.el = null; }
    if (judgement === 'perfect') {
      combo++; score += 100 + Math.min(combo * 2, 20);
      setJudge('PERFECT!', 'j-perfect');
    } else if (judgement === 'good') {
      combo++; score += 50 + Math.min(combo, 10);
      setJudge('GOOD', 'j-good');
    } else {
      combo = 0;
      setJudge('MISS', 'j-miss');
    }
    maxCombo = Math.max(maxCombo, combo);
    scoreEl.textContent = String(score);
    comboEl.textContent = combo >= 2 ? `${combo} COMBO` : '';
    if (judged >= BEATS) finish();
  }

  function onTap(e) {
    e.preventDefault();
    const now = performance.now();
    // 未解決で判定範囲内の一番早いビートを探す
    let best = null;
    for (const b of beats) {
      if (b.resolved) continue;
      const dt = now - b.hitTime;
      if (dt < -GOOD) break; // まだ早すぎる → それ以降も早い
      if (Math.abs(dt) <= GOOD) { best = b; break; }
    }
    if (!best) return; // 空振りはノーカウント
    const adt = Math.abs(now - best.hitTime);
    resolve(best, adt <= PERFECT ? 'perfect' : 'good');
  }
  stage.addEventListener('pointerdown', onTap);

  function frame() {
    if (ended) return;
    const now = performance.now();
    for (const b of beats) {
      if (b.resolved) continue;
      const dt = b.hitTime - now;
      if (dt <= APPROACH && !b.el) {
        const el = document.createElement('div');
        el.className = 'game-ring';
        stage.appendChild(el);
        b.el = el;
      }
      if (b.el) {
        const p = Math.max(dt / APPROACH, -0.2); // 1 -> 0 でターゲットに重なる
        const scale = 1 + p * 1.8;
        b.el.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;
        b.el.style.opacity = p < 0 ? String(1 + p * 3) : '1';
      }
      if (now - b.hitTime > MISS_AFTER) resolve(b, 'miss');
    }
    rafId = requestAnimationFrame(frame);
  }
  rafId = requestAnimationFrame(frame);

  function finish() {
    ended = true;
    cancelAnimationFrame(rafId);
    stage.removeEventListener('pointerdown', onTap);
    const d = load();
    const isBest = score > d.game.bestGameScore;
    if (isBest) { d.game.bestGameScore = score; save(); }
    const ratio = score / maxScore;
    const rank = ratio >= 0.92 ? 'S' : ratio >= 0.75 ? 'A' : ratio >= 0.55 ? 'B' : ratio >= 0.3 ? 'C' : 'D';
    const xp = Math.max(5, Math.round(ratio * 20));
    const leveledUp = addXP(xp);
    onEnd({ score, maxCombo, rank, xp, isBest, leveledUp, newTitle: levelInfo().title });
  }

  // 中断用
  return () => {
    ended = true;
    cancelAnimationFrame(rafId);
    stage.removeEventListener('pointerdown', onTap);
  };
}
