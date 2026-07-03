// 保護者向けレポート (読み取り専用)

import { load, todayStr, addDays, minutesInRange, minutesBySubject, SUBJECTS } from './store.js';
import { levelInfo, BADGES } from './gamify.js';
import { subjectAccuracy } from './quiz.js';
import { totalScore } from './records.js';
import { barChart } from './charts.js';
import { esc } from './app.js';

export function renderParent(view) {
  const d = load();
  const t = todayStr();
  const thisWeekFrom = addDays(t, -6);
  const lastWeekFrom = addDays(t, -13);
  const lastWeekTo = addDays(t, -7);

  const thisWeek = minutesInRange(thisWeekFrom, t);
  const lastWeek = minutesInRange(lastWeekFrom, lastWeekTo);
  const diff = thisWeek - lastWeek;

  const bySub = minutesBySubject(thisWeekFrom, t);
  const bars = barChart(SUBJECTS.map(s => ({ label: s.name, value: bySub[s.id] || 0, color: s.color })));

  const acc = subjectAccuracy();
  const accRows = SUBJECTS.map(s => {
    const a = acc[s.id];
    return `<tr><td>${s.name}</td><td>${a ? a.rate + '%' : '-'}</td><td>${a ? a.asked + '問' : '未実施'}</td></tr>`;
  }).join('');

  const latestTests = load().tests.slice(-4).reverse();
  const testRows = latestTests.length
    ? latestTests.map(x => `<tr><td>${esc(x.date)}</td><td>${esc(x.name)}</td><td>${totalScore(x)}点${x.dev ? ` / 偏差値${x.dev}` : ''}${x.judge ? ` / ${esc(x.judge)}判定` : ''}</td></tr>`).join('')
    : '<tr><td colspan="3">まだ登録がありません</td></tr>';

  const li = levelInfo();
  const badgeCount = Object.keys(d.game.badges).length;
  const dueTomorrow = d.cards.filter(c => c.due <= addDays(t, 1)).length;

  const lastExport = d.meta.lastExportAt;
  const exportWarn = (!lastExport || Date.now() - lastExport > 30 * 86400000)
    ? `<p class="warn-box">バックアップ (設定 → データを書き出す) が30日以上行われていません。データは端末内にしか無いため、月1回の書き出しをおすすめします。</p>` : '';

  view.innerHTML = `
    <section class="card">
      <h2>保護者向けレポート</h2>
      <p class="muted">この画面は見るだけです。データの変更はありません。</p>
      ${exportWarn}
    </section>
    <section class="card">
      <h3>今週の勉強時間 (直近7日)</h3>
      <p class="big-number">${Math.floor(thisWeek / 60)}時間${thisWeek % 60}分
        <span class="muted small">前の7日: ${Math.floor(lastWeek / 60)}時間${lastWeek % 60}分 (${diff >= 0 ? '+' : ''}${diff}分)</span></p>
      ${bars}
    </section>
    <section class="card">
      <h3>続いている度</h3>
      <p>連続学習 <b>${d.game.streak.current}日</b> (自己ベスト ${d.game.streak.best}日) / レベル${li.level}「${esc(li.title)}」 / バッジ ${badgeCount}/${BADGES.length}個</p>
      <p class="muted small">明日までに復習予定のカード: ${dueTomorrow}枚</p>
    </section>
    <section class="card">
      <h3>クイズの正答率</h3>
      <table class="table"><thead><tr><th>教科</th><th>正答率</th><th>回答数</th></tr></thead><tbody>${accRows}</tbody></table>
    </section>
    <section class="card">
      <h3>最近のテスト</h3>
      <table class="table"><thead><tr><th>日付</th><th>テスト</th><th>結果</th></tr></thead><tbody>${testRows}</tbody></table>
      <p class="muted small">くわしい推移グラフは「成績」タブで見られます。</p>
    </section>
    <button class="btn ghost" onclick="location.hash='#/settings'">設定にもどる</button>
  `;
}
