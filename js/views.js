// 各画面のレンダリング

import {
  load, save, todayStr, addDays, daysBetween, SUBJECTS, subjectName, subjectColor,
  minutesOn, minutesInRange, exportJson, importJson, resetAll, COURSE_PRESETS,
} from './store.js';
import { levelInfo, computeQuests, afterActivity, grantBadge, BADGES } from './gamify.js';
import * as timer from './timer.js';
import * as srs from './srs.js';
import * as quiz from './quiz.js';
import * as records from './records.js';
import { lineChart, heatmap, barChart } from './charts.js';
import { esc, toast, refreshHeader, setLeaveHandler } from './app.js';

const MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365];

function subjectChips(name, selected) {
  return `<div class="chips" data-chips="${name}">` + SUBJECTS.map(s =>
    `<button type="button" class="chip${s.id === selected ? ' on' : ''}" data-val="${s.id}" style="--c:${s.color}">${s.name}</button>`
  ).join('') + `</div>`;
}

function bindChips(root, name, onChange) {
  const box = root.querySelector(`[data-chips="${name}"]`);
  box.addEventListener('click', e => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    box.querySelectorAll('.chip').forEach(c => c.classList.remove('on'));
    btn.classList.add('on');
    if (onChange) onChange(btn.dataset.val);
  });
}

function selectedChip(root, name) {
  const on = root.querySelector(`[data-chips="${name}"] .chip.on`);
  return on ? on.dataset.val : null;
}

function notify(msgs) {
  for (const m of msgs) toast(m);
  refreshHeader();
}

// ---------------- ホーム ----------------
export function renderHome(view) {
  const d = load();
  const t = todayStr();
  const days = daysBetween(t, d.profile.examDate);
  const quests = computeQuests();
  const st = d.game.streak;
  // ストリークが途切れていても表示は「今日やれば復活」なので current をそのまま使う
  const active = st.lastDate === t || st.lastDate === addDays(t, -1) ? st.current : 0;
  const nextMile = MILESTONES.find(m => m > active) || (active + 100);
  const walkPct = Math.min(active / nextMile * 100, 100);

  const todayMin = minutesOn(t);
  const weekMin = minutesInRange(addDays(t, -6), t);
  const li = levelInfo();
  const course = COURSE_PRESETS.find(c => c.id === d.profile.course);

  const exportOld = !d.meta.lastExportAt || Date.now() - d.meta.lastExportAt > 30 * 86400000;
  const hasData = d.logs.length + d.cards.length + d.tests.length > 10;

  view.innerHTML = `
    <section class="card countdown-card">
      <div class="count-days"><span class="count-num">${days >= 0 ? days : 0}</span><span class="count-unit">日</span></div>
      <div class="count-label">${esc(d.profile.school)}${course ? ' ' + esc(course.name) : ''} 入試まで</div>
      <div class="count-date muted small">${esc(d.profile.examDate)} (目安・設定で変更できる)</div>
    </section>

    ${exportOld && hasData ? `<section class="card warn-box">データのバックアップが30日以上ない。設定から「データを書き出す」をやっておこう。</section>` : ''}

    <section class="card">
      <h3>今日のミッション</h3>
      <ul class="quests">
        ${quests.map(q => `
          <li class="quest${q.done ? ' done' : ''}">
            <span class="q-check">${q.done ? '✓' : ''}</span>
            <span class="q-label">${esc(q.label)}${q.progress && !q.done ? ` <span class="muted small">${esc(q.progress)}</span>` : ''}</span>
            ${q.done ? '' : `<button class="btn mini" data-go="${q.id}">GO</button>`}
          </li>`).join('')}
      </ul>
      <p class="muted small">3つ全部クリアで +30XP & ミニゲーム1プレイ解放</p>
    </section>

    <section class="card streak-card">
      <h3>連続学習 <span class="streak-num">${active}日</span> <span class="muted small">自己ベスト ${st.best}日</span></h3>
      <div class="walk-track">
        <div class="walker" style="left:${walkPct}%">${walkerSvg()}</div>
        <div class="walk-goal">${nextMile}日</div>
      </div>
      <p class="muted small">${st.lastDate === t ? '今日の分はクリア。その調子!' : '今日まだ勉強してない。1分でもやればつながる!'}</p>
    </section>

    <section class="card row2">
      <div><h3>今日</h3><p class="big-number">${todayMin}<span class="small">分</span></p></div>
      <div><h3>直近7日</h3><p class="big-number">${Math.floor(weekMin / 60)}<span class="small">時間</span>${weekMin % 60}<span class="small">分</span></p></div>
    </section>

    <section class="card level-card">
      <h3>Lv.${li.level} 「${esc(li.title)}」</h3>
      ${li.next ? `<p class="muted small">次の称号「${esc(li.next.title)}」まで あと${li.next.xp - li.xp}XP</p>` : '<p class="muted small">最高称号に到達!</p>'}
      <div class="badges-mini">${BADGES.map(b => `<span class="badge-dot${d.game.badges[b.id] ? ' got' : ''}" title="${esc(b.name)}: ${esc(b.desc)}">${d.game.badges[b.id] ? '★' : '☆'}</span>`).join('')}</div>
    </section>

    <button class="btn gold wide" data-nav="#/game">ミニゲーム BEAT NIGHT ${d.game.playsAvailable > 0 ? `(あと${d.game.playsAvailable}回できる)` : '(クエスト全達成で解放)'}</button>
  `;

  view.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    location.hash = { study: '#/study', review: '#/review', quiz: '#/quiz' }[b.dataset.go];
  }));
  view.querySelector('[data-nav]').addEventListener('click', e => location.hash = e.currentTarget.dataset.nav);
}

function walkerSvg() {
  // ムーンウォーク中のシルエット (オリジナルの簡略シルエット)
  return `<svg viewBox="0 0 40 48" width="34" height="40" aria-hidden="true">
    <g fill="#f2c14e">
      <rect x="12" y="2" width="16" height="3" rx="1.5"/>
      <rect x="15" y="-2" width="10" height="5" rx="1"/>
      <circle cx="20" cy="10" r="4.5"/>
      <path d="M20 15 L23 28 L31 34 L29 37 L20 31 L17 28 Z"/>
      <path d="M20 26 L12 36 L4 38 L4 41 L14 39 L21 31 Z"/>
      <path d="M22 17 L30 22 L29 25 L21 21 Z"/>
    </g>
  </svg>`;
}

// ---------------- 勉強 (タイマー・記録) ----------------
let tickId = 0;

export function renderStudy(view) {
  view.innerHTML = `
    <section class="card" id="timerCard"></section>
    <section class="card">
      <h3>手動で記録する</h3>
      ${subjectChips('manual', 'eng')}
      <div class="form-row">
        <input type="number" id="mMin" min="1" max="600" placeholder="分" inputmode="numeric">
        <input type="date" id="mDate" value="${todayStr()}" max="${todayStr()}">
      </div>
      <input type="text" id="mNote" placeholder="メモ (例: ワークp.34-36)" maxlength="60">
      <button class="btn" id="mAdd">記録する</button>
    </section>
    <section class="card">
      <h3>勉強の記録</h3>
      <div id="heatmapBox"></div>
      <ul class="log-list" id="logList"></ul>
    </section>
  `;
  bindChips(view, 'manual');
  renderTimerCard(view);
  renderLogs(view);

  view.querySelector('#mAdd').addEventListener('click', () => {
    const min = Number(view.querySelector('#mMin').value);
    const date = view.querySelector('#mDate').value;
    if (!min || min < 1) { toast('分数を入れてね'); return; }
    if (!date) { toast('日付を入れてね'); return; }
    const sub = selectedChip(view, 'manual');
    timer.addLog(sub, min, view.querySelector('#mNote').value, 'manual', date);
    toast(`${subjectName(sub)} ${min}分を記録した (+${min}XP)`);
    notify(afterActivity(min));
    renderStudy(view);
  });

  setLeaveHandler(() => clearInterval(tickId));
}

function renderTimerCard(view) {
  const box = view.querySelector('#timerCard');
  clearInterval(tickId);
  const t = timer.getTimer();

  if (!t) {
    box.innerHTML = `
      <h3>勉強タイマー</h3>
      ${subjectChips('timer', 'eng')}
      <div class="mode-row">
        <button class="btn" id="startPomo">25分集中でスタート</button>
        <button class="btn ghost" id="startFree">フリーでスタート</button>
      </div>
      <p class="muted small">1分 = 1XP。タイマー中はアプリを閉じてもOK。</p>
    `;
    bindChips(box, 'timer');
    box.querySelector('#startPomo').addEventListener('click', () => {
      timer.startTimer(selectedChip(box, 'timer'), 'pomodoro');
      renderTimerCard(view);
    });
    box.querySelector('#startFree').addEventListener('click', () => {
      timer.startTimer(selectedChip(box, 'timer'), 'free');
      renderTimerCard(view);
    });
    return;
  }

  box.innerHTML = `
    <h3>勉強中: ${subjectName(t.subject)} <span class="muted small">${t.mode === 'pomodoro' ? '25分集中' : 'フリー'}</span></h3>
    <p class="timer-display" id="timerDisp">--:--</p>
    <input type="text" id="tNote" placeholder="何をやった? (例: 数学ワークp.12)" maxlength="60">
    <div class="mode-row">
      <button class="btn" id="tFinish">終了して記録</button>
      <button class="btn ghost" id="tCancel">記録せずやめる</button>
    </div>
  `;
  const disp = box.querySelector('#timerDisp');
  const update = () => {
    const sec = timer.elapsedSec();
    if (t.mode === 'pomodoro') {
      const remain = Math.max(t.targetMin * 60 - sec, 0);
      disp.textContent = `${String(Math.floor(remain / 60)).padStart(2, '0')}:${String(remain % 60).padStart(2, '0')}`;
      if (remain === 0) { disp.textContent = '25分たっせい!'; disp.classList.add('done'); }
    } else {
      disp.textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
    }
  };
  update();
  tickId = setInterval(update, 1000);

  box.querySelector('#tFinish').addEventListener('click', () => {
    const log = timer.finishTimer(box.querySelector('#tNote').value);
    clearInterval(tickId);
    if (log) {
      toast(`${subjectName(log.subject)} ${log.minutes}分を記録した (+${log.minutes}XP)`);
      notify(afterActivity(log.minutes));
    } else {
      toast('1分未満だったので記録なし');
    }
    renderStudy(view);
  });
  box.querySelector('#tCancel').addEventListener('click', () => {
    timer.cancelTimer();
    clearInterval(tickId);
    renderStudy(view);
  });
}

function renderLogs(view) {
  const d = load();
  const byDate = {};
  for (const l of d.logs) byDate[l.date] = (byDate[l.date] || 0) + l.minutes;
  view.querySelector('#heatmapBox').innerHTML = heatmap(byDate);

  const recent = d.logs.slice(-15).reverse();
  view.querySelector('#logList').innerHTML = recent.length
    ? recent.map(l => `
      <li>
        <span class="log-dot" style="background:${subjectColor(l.subject)}"></span>
        <span>${esc(l.date.slice(5))} ${subjectName(l.subject)} ${l.minutes}分${l.note ? ` <span class="muted small">${esc(l.note)}</span>` : ''}</span>
        <button class="x" data-del="${l.id}" aria-label="削除">×</button>
      </li>`).join('')
    : '<li class="muted">まだ記録がない。タイマーか手動で記録しよう。</li>';

  view.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
    if (!confirm('この記録を削除する?')) return;
    timer.deleteLog(b.dataset.del);
    renderLogs(view);
  }));
}

// ---------------- 復習 ----------------
export function renderReview(view) {
  const d = load();
  const due = srs.dueCards();
  view.innerHTML = `
    <section class="card">
      <h3>今日の復習</h3>
      <p class="big-number">${due.length}<span class="small">枚</span> <span class="muted small">/ 全${d.cards.length}枚</span></p>
      ${due.length ? `<button class="btn gold wide" id="startReview">復習スタート</button>`
                   : `<p class="muted">今日の分は完了! 明日また出てくる。</p>`}
    </section>
    <section class="card">
      <h3>まちがえた問題・覚えたいことを登録</h3>
      ${subjectChips('card', 'eng')}
      <textarea id="cFront" placeholder="おもて (問題)  例: like の過去形は?" rows="2" maxlength="300"></textarea>
      <textarea id="cBack" placeholder="うら (答え)  例: liked" rows="2" maxlength="300"></textarea>
      <button class="btn" id="cAdd">カードを追加 (+2XP)</button>
      <p class="muted small">正解すると 翌日→3日後→1週間後→2週間後→1ヶ月後 と間かくが伸びる。まちがえると翌日に戻る (忘却曲線)。</p>
    </section>
    <section class="card">
      <h3>カード一覧 <span class="muted small">新しい順</span></h3>
      <ul class="card-list" id="cardList"></ul>
    </section>
  `;
  bindChips(view, 'card');
  renderCardList(view);

  view.querySelector('#cAdd').addEventListener('click', () => {
    const front = view.querySelector('#cFront').value.trim();
    const back = view.querySelector('#cBack').value.trim();
    if (!front || !back) { toast('おもてと うら 両方書いてね'); return; }
    srs.addCard(selectedChip(view, 'card'), front, back);
    toast('カードを追加した (+2XP)');
    notify(afterActivity(2));
    renderReview(view);
  });

  const startBtn = view.querySelector('#startReview');
  if (startBtn) startBtn.addEventListener('click', () => runReviewSession(view));
}

function renderCardList(view) {
  const d = load();
  const list = d.cards.slice(-20).reverse();
  view.querySelector('#cardList').innerHTML = list.length
    ? list.map(c => `
      <li>
        <span class="log-dot" style="background:${subjectColor(c.subject)}"></span>
        <div class="card-text"><b>${esc(c.front)}</b><br><span class="muted">${esc(c.back)}</span>
          <span class="muted small">次: ${esc(c.due)} (○${c.correct || 0} ×${c.wrong || 0})</span></div>
        <button class="x" data-del="${c.id}" aria-label="削除">×</button>
      </li>`).join('')
    : '<li class="muted">まだカードがない。テストや宿題でまちがえた問題を入れよう。</li>';
  view.querySelectorAll('#cardList [data-del]').forEach(b => b.addEventListener('click', () => {
    if (!confirm('このカードを削除する?')) return;
    srs.deleteCard(b.dataset.del);
    renderReview(view);
  }));
}

function runReviewSession(view) {
  const queue = srs.dueCards();
  let i = 0, correct = 0, wrong = 0;

  const step = () => {
    if (i >= queue.length) {
      const xp = correct * 3 + wrong;
      const hour = new Date().getHours();
      view.innerHTML = `
        <section class="card center">
          <h2>復習完了!</h2>
          <p class="big-number">${correct}<span class="small">/${queue.length}枚 覚えてた</span></p>
          <p>+${xp}XP</p>
          <button class="btn gold wide" id="backBtn">もどる</button>
        </section>`;
      if (hour >= 21) {
        const b = grantBadge('thriller-night');
        if (b) toast(`バッジ獲得: ${b.name}`);
      }
      notify(afterActivity(xp));
      view.querySelector('#backBtn').addEventListener('click', () => renderReview(view));
      return;
    }
    const c = queue[i];
    view.innerHTML = `
      <section class="card review-session">
        <p class="muted small">${i + 1} / ${queue.length}  [${subjectName(c.subject)}]</p>
        <div class="rv-front">${esc(c.front)}</div>
        <div class="rv-back hidden" id="rvBack">${esc(c.back)}</div>
        <button class="btn gold wide" id="showBtn">答えを見る</button>
        <div class="mode-row hidden" id="judgeRow">
          <button class="btn" id="okBtn">○ 覚えてた (${srs.nextIntervalDays(c, true)}日後)</button>
          <button class="btn ghost" id="ngBtn">× まだ (明日また)</button>
        </div>
        <button class="btn ghost small-btn" id="quitBtn">中断する</button>
      </section>`;
    view.querySelector('#showBtn').addEventListener('click', () => {
      view.querySelector('#rvBack').classList.remove('hidden');
      view.querySelector('#judgeRow').classList.remove('hidden');
      view.querySelector('#showBtn').classList.add('hidden');
    });
    view.querySelector('#okBtn').addEventListener('click', () => { srs.answer(c, true); correct++; i++; step(); });
    view.querySelector('#ngBtn').addEventListener('click', () => { srs.answer(c, false); wrong++; i++; step(); });
    view.querySelector('#quitBtn').addEventListener('click', () => renderReview(view));
  };
  step();
}

// ---------------- クイズ ----------------
export function renderQuiz(view) {
  const acc = quiz.subjectAccuracy();
  view.innerHTML = `
    <section class="card">
      <h3>5教科クイズ <span class="muted small">中1〜中2の基本 (1セット10問)</span></h3>
      <div class="chips" data-chips="quiz">
        ${SUBJECTS.map(s => `<button type="button" class="chip" data-val="${s.id}" style="--c:${s.color}">${s.name} <span class="small">${quiz.questionCount(s.id)}問</span></button>`).join('')}
        <button type="button" class="chip on" data-val="mix" style="--c:#f2c14e">ミックス</button>
      </div>
      <button class="btn gold wide" id="startQuiz">スタート (正解 +2XP)</button>
    </section>
    <section class="card">
      <h3>これまでの正答率</h3>
      ${barChart(SUBJECTS.map(s => ({ label: s.name, value: acc[s.id] ? acc[s.id].rate : 0, color: s.color })), '%')}
      <p class="muted small">にがて教科こそやろう。正答率80% (20問以上) で「Beat It」バッジ!</p>
    </section>
  `;
  bindChips(view, 'quiz');
  view.querySelector('#startQuiz').addEventListener('click', () => {
    const sub = selectedChip(view, 'quiz') || 'mix';
    runQuizSession(view, sub);
  });
}

function runQuizSession(view, subject) {
  const session = quiz.buildSession(subject);
  if (!session.length) { toast('この教科の問題がまだない'); return; }
  let i = 0, correct = 0;

  const step = () => {
    if (i >= session.length) {
      quiz.recordSession(subject, correct, session.length);
      let xp = correct * 2;
      let perfectMsg = '';
      if (correct === session.length && session.length >= quiz.SESSION_SIZE) {
        xp += 5;
        const b = grantBadge('smooth-criminal');
        if (b) perfectMsg = `バッジ獲得: ${b.name}`;
      }
      view.innerHTML = `
        <section class="card center">
          <h2>${correct === session.length ? 'PERFECT!' : 'おつかれ!'}</h2>
          <p class="big-number">${correct}<span class="small">/${session.length}問 正解</span></p>
          <p>+${xp}XP</p>
          <div class="mode-row">
            <button class="btn gold" id="againBtn">もう1セット</button>
            <button class="btn ghost" id="backBtn">もどる</button>
          </div>
        </section>`;
      if (perfectMsg) toast(perfectMsg);
      notify(afterActivity(xp));
      view.querySelector('#againBtn').addEventListener('click', () => runQuizSession(view, subject));
      view.querySelector('#backBtn').addEventListener('click', () => renderQuiz(view));
      return;
    }
    const q = session[i];
    view.innerHTML = `
      <section class="card">
        <p class="muted small">${i + 1} / ${session.length}  [${subjectName(q.subject)}]  正解 ${correct}</p>
        <div class="quiz-q">${esc(q.q)}</div>
        <div class="quiz-choices">
          ${q.choices.map((c, idx) => `<button class="btn choice" data-i="${idx}">${esc(c)}</button>`).join('')}
        </div>
        <div id="quizExp" class="hidden"></div>
        <button class="btn gold wide hidden" id="nextBtn">次へ</button>
      </section>`;
    view.querySelectorAll('.choice').forEach(btn => btn.addEventListener('click', () => {
      const picked = Number(btn.dataset.i);
      const ok = picked === q.answer;
      quiz.recordAnswer(q.subject, ok);
      if (ok) correct++;
      view.querySelectorAll('.choice').forEach((b, idx) => {
        b.disabled = true;
        if (idx === q.answer) b.classList.add('right');
        else if (idx === picked) b.classList.add('wrongc');
      });
      const expBox = view.querySelector('#quizExp');
      expBox.className = 'quiz-exp ' + (ok ? 'ok' : 'ng');
      expBox.innerHTML = `${ok ? '正解!' : 'ざんねん…'} ${q.exp ? esc(q.exp) : ''}` +
        (!ok ? `<br><button class="btn mini" id="toCard">この問題を復習カードにする</button>` : '');
      view.querySelector('#nextBtn').classList.remove('hidden');
      const toCard = view.querySelector('#toCard');
      if (toCard) toCard.addEventListener('click', () => {
        srs.addCard(q.subject, q.q, q.choices[q.answer] + (q.exp ? ` (${q.exp})` : ''));
        toCard.disabled = true;
        toCard.textContent = 'カードにした!';
      });
    }));
    view.querySelector('#nextBtn').addEventListener('click', () => { i++; step(); });
  };
  step();
}

// ---------------- 成績 ----------------
let recKind = 'teiki';

export function renderRecords(view) {
  const d = load();
  const p = d.profile;
  const list = records.testsOf(recKind);

  let charts = '';
  if (list.length) {
    if (recKind === 'moshi') {
      const pts = list.map(x => ({ label: x.name.slice(0, 6), value: records.totalScore(x) }));
      charts += `<h4>5教科合計 (300点満点)</h4>` + lineChart(pts, { max: 300, min: 0, target: { value: p.targetScore, label: `目標${p.targetScore}` }, color: '#f2c14e' });
      const devPts = list.filter(x => x.dev != null).map(x => ({ label: x.name.slice(0, 6), value: x.dev }));
      if (devPts.length) charts += `<h4>偏差値</h4>` + lineChart(devPts, { max: 75, min: 35, target: { value: p.targetDev, label: `目標${p.targetDev}` }, color: '#4dabf7' });
    } else {
      const pts = list.map(x => ({ label: x.name.slice(0, 6), value: records.totalScore(x) }));
      charts += `<h4>5教科合計 (500点満点)</h4>` + lineChart(pts, { max: 500, min: 0, target: { value: p.targetTeiki, label: `目標${p.targetTeiki}` }, color: '#f2c14e' });
      const naiPts = list.filter(x => x.naishin != null).map(x => ({ label: x.name.slice(0, 6), value: x.naishin }));
      if (naiPts.length) charts += `<h4>内申 (9教科評定合計 / 45)</h4>` + lineChart(naiPts, { max: 45, min: 9, target: { value: p.targetNaishin, label: `目安${p.targetNaishin}` }, color: '#51cf66' });
    }
  }

  view.innerHTML = `
    <div class="seg">
      <button class="seg-btn${recKind === 'teiki' ? ' on' : ''}" data-kind="teiki">定期テスト</button>
      <button class="seg-btn${recKind === 'moshi' ? ' on' : ''}" data-kind="moshi">模試 (フクト等)</button>
    </div>
    <section class="card">
      ${charts || `<p class="muted">まだ登録がない。下のフォームから追加しよう。</p>`}
      <p class="muted small">目標ライン: ${esc(p.school)} ${recKind === 'moshi' ? `偏差値${p.targetDev} / ${p.targetScore}点` : `合計${p.targetTeiki}点 / 内申${p.targetNaishin}`} (目安。設定で変更できる)</p>
    </section>
    <section class="card">
      <h3>${recKind === 'teiki' ? '定期テストを登録' : '模試を登録'}</h3>
      <div class="form-row">
        <input type="text" id="rName" placeholder="${recKind === 'teiki' ? '例: 1学期期末' : '例: フクト7月'}" maxlength="20">
        <input type="date" id="rDate" value="${todayStr()}">
      </div>
      <div class="score-grid">
        ${SUBJECTS.map(s => `<label>${s.name}<input type="number" class="rScore" data-sub="${s.id}" min="0" max="${recKind === 'teiki' ? 100 : 60}" inputmode="numeric" placeholder="${recKind === 'teiki' ? '/100' : '/60'}"></label>`).join('')}
      </div>
      ${recKind === 'teiki'
        ? `<div class="form-row"><label class="inline-label">内申(45)<input type="number" id="rNaishin" min="9" max="45" inputmode="numeric" placeholder="任意"></label></div>`
        : `<div class="form-row">
             <label class="inline-label">偏差値<input type="number" id="rDev" min="20" max="80" step="0.1" inputmode="decimal" placeholder="任意"></label>
             <label class="inline-label">判定<select id="rJudge"><option value="">-</option>${records.JUDGES.map(j => `<option>${j}</option>`).join('')}</select></label>
           </div>`}
      <input type="text" id="rMemo" placeholder="メモ (順位・反省など)" maxlength="80">
      <button class="btn" id="rAdd">登録する (+10XP)</button>
    </section>
    <section class="card">
      <h3>一覧</h3>
      <ul class="test-list">
        ${list.slice().reverse().map(x => `
          <li>
            <div><b>${esc(x.name)}</b> <span class="muted small">${esc(x.date)}</span><br>
              <span class="small">${SUBJECTS.filter(s => x.scores[s.id] != null).map(s => `${s.name}${x.scores[s.id]}`).join(' / ')}
              = <b>${records.totalScore(x)}点</b>${x.dev != null ? ` 偏差値${x.dev}` : ''}${x.judge ? ` ${esc(x.judge)}判定` : ''}${x.naishin != null ? ` 内申${x.naishin}` : ''}</span>
              ${x.memo ? `<br><span class="muted small">${esc(x.memo)}</span>` : ''}</div>
            <button class="x" data-del="${x.id}" aria-label="削除">×</button>
          </li>`).join('') || '<li class="muted">まだ登録がない</li>'}
      </ul>
    </section>
  `;

  view.querySelectorAll('.seg-btn').forEach(b => b.addEventListener('click', () => {
    recKind = b.dataset.kind;
    renderRecords(view);
  }));

  view.querySelector('#rAdd').addEventListener('click', () => {
    const name = view.querySelector('#rName').value.trim();
    const date = view.querySelector('#rDate').value;
    if (!name || !date) { toast('テスト名と日付を入れてね'); return; }
    const scores = {};
    view.querySelectorAll('.rScore').forEach(inp => scores[inp.dataset.sub] = inp.value);
    if (!Object.values(scores).some(v => v !== '')) { toast('点数を1教科以上入れてね'); return; }
    const entry = { kind: recKind, name, date, scores, memo: view.querySelector('#rMemo').value };
    if (recKind === 'teiki') {
      const n = view.querySelector('#rNaishin').value;
      if (n !== '') entry.naishin = Number(n);
    } else {
      const dv = view.querySelector('#rDev').value;
      if (dv !== '') entry.dev = Number(dv);
      entry.judge = view.querySelector('#rJudge').value;
    }
    records.addTest(entry);
    toast('テスト結果を登録した (+10XP)');
    notify(afterActivity(10));
    renderRecords(view);
  });

  view.querySelectorAll('.test-list [data-del]').forEach(b => b.addEventListener('click', () => {
    if (!confirm('このテスト結果を削除する?')) return;
    records.deleteTest(b.dataset.del);
    renderRecords(view);
  }));
}

// ---------------- ミニゲーム ----------------
export function renderGame(view) {
  const d = load();
  const plays = d.game.playsAvailable;

  if (plays <= 0) {
    view.innerHTML = `
      <section class="card center">
        <h2>BEAT NIGHT</h2>
        <p class="muted">今日のミッションを3つ全部クリアすると1プレイ解放!</p>
        <p class="muted small">ベストスコア: ${d.game.bestGameScore}</p>
        <button class="btn gold" onclick="location.hash='#/home'">ミッションを見る</button>
      </section>`;
    return;
  }

  view.innerHTML = `
    <section class="card center">
      <h2>BEAT NIGHT</h2>
      <p class="muted">リングが赤い円にピッタリ重なった瞬間にタップ! 全20ビート。</p>
      <p class="muted small">ベストスコア: ${d.game.bestGameScore} / 残りプレイ: ${plays}回</p>
      <button class="btn gold wide" id="playBtn">プレイ (1回消費)</button>
    </section>`;

  view.querySelector('#playBtn').addEventListener('click', async () => {
    const mg = await import('./minigame.js');
    if (!mg.consumePlay()) { renderGame(view); return; }
    view.innerHTML = `<div class="game-stage" id="stage"></div>`;
    const stage = view.querySelector('#stage');
    const abort = mg.startGame(stage, (result) => {
      setLeaveHandler(null);
      refreshHeader();
      view.innerHTML = `
        <section class="card center">
          <h2>RANK ${result.rank}</h2>
          <p class="big-number">${result.score}<span class="small">点</span></p>
          <p>最大コンボ ${result.maxCombo} / +${result.xp}XP ${result.isBest ? '<b class="gold-text">自己ベスト更新!</b>' : ''}</p>
          ${result.leveledUp ? `<p class="gold-text">レベルアップ! 「${esc(result.newTitle)}」</p>` : ''}
          <button class="btn gold wide" id="againBtn">${playsAfter() > 0 ? 'もう一度' : 'ホームへ'}</button>
        </section>`;
      view.querySelector('#againBtn').addEventListener('click', () => {
        if (playsAfter() > 0) renderGame(view); else location.hash = '#/home';
      });
    });
    setLeaveHandler(abort);
  });

  function playsAfter() { return load().game.playsAvailable; }
}

// ---------------- 設定 ----------------
export function renderSettings(view) {
  const d = load();
  const p = d.profile;
  view.innerHTML = `
    <section class="card">
      <h3>プロフィール・目標</h3>
      <label class="fld">ニックネーム<input type="text" id="sNick" value="${esc(p.nickname)}" maxlength="20" placeholder="任意"></label>
      <label class="fld">志望校<input type="text" id="sSchool" value="${esc(p.school)}" maxlength="30"></label>
      <label class="fld">学科・コース
        <select id="sCourse">${COURSE_PRESETS.map(c => `<option value="${c.id}"${p.course === c.id ? ' selected' : ''}>${c.name}</option>`).join('')}</select>
      </label>
      <p class="muted small">コースを変えると下の目標が目安値 (フクトC判定ライン相当) に更新される。自分で書きかえてもOK。</p>
      <label class="fld">入試の日<input type="date" id="sExam" value="${esc(p.examDate)}"></label>
      <div class="form-row">
        <label class="inline-label">目標偏差値<input type="number" id="sDev" value="${p.targetDev}" min="30" max="75"></label>
        <label class="inline-label">目標内申<input type="number" id="sNaishin" value="${p.targetNaishin}" min="9" max="45"></label>
      </div>
      <div class="form-row">
        <label class="inline-label">模試目標点(300)<input type="number" id="sScore" value="${p.targetScore}" min="0" max="300"></label>
        <label class="inline-label">定期目標点(500)<input type="number" id="sTeiki" value="${p.targetTeiki}" min="0" max="500"></label>
      </div>
      <button class="btn" id="sSave">保存する</button>
    </section>

    <section class="card">
      <h3>保護者向けレポート</h3>
      <button class="btn ghost wide" onclick="location.hash='#/parent'">レポートを開く</button>
    </section>

    <section class="card">
      <h3>データのバックアップ</h3>
      <p class="muted small">データはこの端末のブラウザ内にだけ保存されている。月1回は書き出してファイルを残しておこう (家の人に送ってもOK)。</p>
      <div class="mode-row">
        <button class="btn" id="expBtn">データを書き出す</button>
        <button class="btn ghost" id="impBtn">読み込む</button>
      </div>
      <input type="file" id="impFile" accept=".json,application/json" class="hidden">
    </section>

    <section class="card">
      <h3 class="danger-text">危険ゾーン</h3>
      <button class="btn danger" id="resetBtn">全データを削除する</button>
    </section>

    <p class="muted small center">MoonWalk Study v1.0 — データは端末内のみ。サーバーには何も送らない。<br>
    ホーム画面に追加して使うとデータが消えにくく、アプリのように使える。</p>
  `;

  view.querySelector('#sCourse').addEventListener('change', e => {
    const c = COURSE_PRESETS.find(x => x.id === e.target.value);
    if (!c) return;
    view.querySelector('#sDev').value = c.dev;
    view.querySelector('#sNaishin').value = c.naishin;
    view.querySelector('#sScore').value = c.score;
  });

  view.querySelector('#sSave').addEventListener('click', () => {
    p.nickname = view.querySelector('#sNick').value.trim();
    p.school = view.querySelector('#sSchool').value.trim() || '志望校';
    p.course = view.querySelector('#sCourse').value;
    p.examDate = view.querySelector('#sExam').value || p.examDate;
    p.targetDev = Number(view.querySelector('#sDev').value) || p.targetDev;
    p.targetNaishin = Number(view.querySelector('#sNaishin').value) || p.targetNaishin;
    p.targetScore = Number(view.querySelector('#sScore').value) || p.targetScore;
    p.targetTeiki = Number(view.querySelector('#sTeiki').value) || p.targetTeiki;
    save();
    toast('保存した');
    refreshHeader();
  });

  view.querySelector('#expBtn').addEventListener('click', () => {
    const json = exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `moonwalk-study-backup-${todayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('バックアップファイルを書き出した');
  });

  const impFile = view.querySelector('#impFile');
  view.querySelector('#impBtn').addEventListener('click', () => impFile.click());
  impFile.addEventListener('change', () => {
    const f = impFile.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (!confirm('今のデータをバックアップの内容で上書きする。いい?')) return;
      try {
        importJson(reader.result);
        toast('読み込んだ');
        refreshHeader();
        renderSettings(view);
      } catch (e) {
        toast('読み込めなかった: ' + e.message);
      }
    };
    reader.readAsText(f);
  });

  view.querySelector('#resetBtn').addEventListener('click', () => {
    if (!confirm('本当に全データを削除する? もどせないよ。')) return;
    if (!confirm('最終確認: レベル・記録・カード・成績が全部消える。OK?')) return;
    resetAll();
    toast('全データを削除した');
    refreshHeader();
    location.hash = '#/home';
  });
}
