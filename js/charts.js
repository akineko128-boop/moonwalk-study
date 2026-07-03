// 依存ゼロの軽量 SVG チャート (折れ線・ヒートマップ・横棒)

import { todayStr, addDays } from './store.js';

function esc(s) {
  return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

// points: [{label, value}], targetLine: {value, label} | null
export function lineChart(points, { max = 100, min = 0, target = null, color = '#f2c14e', height = 180 } = {}) {
  const W = 340, H = height, padL = 34, padR = 10, padT = 14, padB = 26;
  const iw = W - padL - padR, ih = H - padT - padB;
  const n = points.length;
  const x = i => n <= 1 ? padL + iw / 2 : padL + (iw * i) / (n - 1);
  const y = v => padT + ih - (ih * (v - min)) / (max - min || 1);

  let grid = '';
  for (let g = 0; g <= 4; g++) {
    const v = min + ((max - min) * g) / 4;
    grid += `<line x1="${padL}" y1="${y(v)}" x2="${W - padR}" y2="${y(v)}" stroke="#2a2a33" stroke-width="1"/>` +
            `<text x="${padL - 6}" y="${y(v) + 4}" text-anchor="end" font-size="9" fill="#8a8a95">${Math.round(v)}</text>`;
  }

  let targetEl = '';
  if (target != null && target.value >= min && target.value <= max) {
    targetEl = `<line x1="${padL}" y1="${y(target.value)}" x2="${W - padR}" y2="${y(target.value)}" stroke="#e03131" stroke-width="1.5" stroke-dasharray="5 4"/>` +
      `<text x="${W - padR}" y="${y(target.value) - 5}" text-anchor="end" font-size="9" fill="#e03131">${esc(target.label || '目標')}</text>`;
  }

  let path = '', dots = '', labels = '';
  points.forEach((p, i) => {
    const px = x(i), py = y(Math.max(min, Math.min(max, p.value)));
    path += (i === 0 ? 'M' : 'L') + px.toFixed(1) + ' ' + py.toFixed(1) + ' ';
    dots += `<circle cx="${px}" cy="${py}" r="3.5" fill="${color}"/>` +
            `<text x="${px}" y="${py - 8}" text-anchor="middle" font-size="9" fill="#ddd">${p.value}</text>`;
    labels += `<text x="${px}" y="${H - 8}" text-anchor="middle" font-size="8.5" fill="#8a8a95">${esc(p.label)}</text>`;
  });

  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img">
    ${grid}${targetEl}
    <path d="${path}" fill="none" stroke="${color}" stroke-width="2"/>
    ${dots}${labels}
  </svg>`;
}

// 直近 weeks 週の学習時間ヒートマップ (GitHub の草風)
export function heatmap(minutesByDate, weeks = 15) {
  const cell = 13, gap = 3;
  const today = todayStr();
  const dow = new Date().getDay(); // 0=日
  const days = weeks * 7 - (6 - dow);
  const start = addDays(today, -(days - 1));
  const W = weeks * (cell + gap) + 30, H = 7 * (cell + gap) + 18;

  const colorFor = m => m <= 0 ? '#22222a' : m < 30 ? '#3d2b12' : m < 60 ? '#8a6114' : m < 120 ? '#c8961e' : '#f2c14e';

  const startDow = new Date(start + 'T00:00').getDay();
  let cells = '';
  let d = start;
  let i = 0;
  while (d <= today) {
    const [, mon, dayNum] = d.split('-').map(Number);
    const row = (startDow + i) % 7;
    const c = Math.floor((startDow + i) / 7);
    const m = minutesByDate[d] || 0;
    const x = 26 + c * (cell + gap), yy = 14 + row * (cell + gap);
    cells += `<rect x="${x}" y="${yy}" width="${cell}" height="${cell}" rx="3" fill="${colorFor(m)}"><title>${d}: ${m}分</title></rect>`;
    if (dayNum === 1) {
      cells += `<text x="${x}" y="10" font-size="8.5" fill="#8a8a95">${mon}月</text>`;
    }
    d = addDays(d, 1);
    i++;
  }
  const dowLabels = ['日', '月', '火', '水', '木', '金', '土']
    .map((s, r) => (r % 2 === 1 ? `<text x="2" y="${14 + r * (cell + gap) + 10}" font-size="8.5" fill="#8a8a95">${s}</text>` : ''))
    .join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="chart heatmap" role="img">${dowLabels}${cells}</svg>`;
}

// 教科別の横棒グラフ items: [{label, value, color}]
export function barChart(items, unit = '分') {
  const max = Math.max(...items.map(i => i.value), 1);
  return `<div class="bars">` + items.map(i => `
    <div class="bar-row">
      <span class="bar-label">${esc(i.label)}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${(i.value / max * 100).toFixed(1)}%;background:${i.color}"></div></div>
      <span class="bar-val">${i.value}${unit}</span>
    </div>`).join('') + `</div>`;
}
