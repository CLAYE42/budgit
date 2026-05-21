// ── DATA ─────────────────────────────────────────────────────────────────────

const COLORS = ['#7fffa4','#7eb8ff','#ffd166','#c084fc','#5eead4','#ff6b6b','#fb923c','#e879f9'];

const DEFAULT_DATA = {
  me: {
    name: 'Alex',
    takeHome: 2350,
    expenses: [
      { id: 1, name: 'Joint account contribution', amount: 750, category: 'Housing' },
      { id: 2, name: 'Train season ticket', amount: 148, category: 'Transport' },
      { id: 3, name: 'Gym membership', amount: 35, category: 'Health' },
      { id: 4, name: 'Spotify / Netflix', amount: 22, category: 'Subscriptions' },
      { id: 5, name: 'Phone bill', amount: 18, category: 'Utilities' },
    ],
    savings: [
      { id: 1, name: 'Cash ISA', contribution: 250, rate: 4.1, period: 'yearly', currentlySaved: 6200 },
      { id: 2, name: 'Lifetime ISA', contribution: 333, rate: 3.8, period: 'yearly', currentlySaved: 4000, lisaBonus: true },
      { id: 3, name: 'Emergency fund', contribution: 100, rate: 0, period: 'yearly', currentlySaved: 1500 },
    ]
  },
  partner: {
    name: 'Sam',
    takeHome: 1975,
    expenses: [
      { id: 1, name: 'Joint account contribution', amount: 750, category: 'Housing' },
      { id: 2, name: 'Bus pass', amount: 62, category: 'Transport' },
      { id: 3, name: 'Health insurance', amount: 29, category: 'Health' },
      { id: 4, name: 'Subscriptions', amount: 15, category: 'Subscriptions' },
    ],
    savings: [
      { id: 1, name: 'Lifetime ISA', contribution: 333, rate: 3.8, period: 'yearly', currentlySaved: 2800, lisaBonus: true },
      { id: 2, name: 'Holiday fund', contribution: 150, rate: 2.5, period: 'yearly', currentlySaved: 920 },
    ]
  },
  joint: {
    name: 'Joint Account',
    takeHome: 1500,
    expenses: [
      { id: 1, name: 'Rent', amount: 1100, category: 'Housing' },
      { id: 2, name: 'Gas & electricity', amount: 98, category: 'Utilities' },
      { id: 3, name: 'Groceries', amount: 210, category: 'Food' },
      { id: 4, name: 'Internet', amount: 32, category: 'Utilities' },
      { id: 5, name: 'Council tax', amount: 145, category: 'Housing' },
    ],
    savings: [
      { id: 1, name: 'House deposit', contribution: 400, rate: 4.5, period: 'yearly', currentlySaved: 11500 },
    ]
  }
};

function loadData() {
  const saved = localStorage.getItem('budgit-data');
  return saved ? JSON.parse(saved) : JSON.parse(JSON.stringify(DEFAULT_DATA));
}

function saveData() {
  localStorage.setItem('budgit-data', JSON.stringify(data));
}

let data = loadData();
let nextId = Date.now();

// ── UTILS ─────────────────────────────────────────────────────────────────────

function fmt(n) {
  return '£' + Math.abs(n).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtK(n) {
  if (n >= 1000) return '£' + (n/1000).toFixed(1) + 'k';
  return '£' + Math.round(n);
}

function monthlyRate(rate, period) {
  if (!rate || rate === 0) return 0;
  const p = (period || 'yearly').toLowerCase().trim();
  if (p === 'yearly')  return rate / 100 / 12;
  if (p === 'monthly') return rate / 100;
  if (p === 'daily')   return rate / 100 / 365 * 30.4375;
  return rate / 100 / 12;
}

function projectedValue(contribution, rate, period, months) {
  if (months === 0) return 0;
  const r = monthlyRate(rate, period);
  if (r === 0) return contribution * months;
  return contribution * ((Math.pow(1 + r, months) - 1) / r);
}

// LISA government bonus: 25% on contributions up to £4,000/yr (max £1,000 bonus/yr)
// Effective monthly bonus = 25% of contribution, capped at £83.33/mo
function lisaMonthlyBonus(s) {
  if (!s.lisaBonus) return 0;
  const cap = 4000 / 12; // £333.33/mo max eligible contribution
  return Math.min(s.contribution, cap) * 0.25;
}

function projectedTotal(s, months) {
  const saved = s.currentlySaved || 0;
  const r = monthlyRate(s.rate, s.period);
  const compoundedSaved = saved * Math.pow(1 + r, months);
  const effectiveContribution = s.contribution + lisaMonthlyBonus(s);
  const contributions = projectedValue(effectiveContribution, s.rate, s.period, months);
  return compoundedSaved + contributions;
}

function getTotals(profile) {
  const expenses = profile.expenses.reduce((a, e) => a + e.amount, 0);
  const savings = profile.savings.reduce((a, s) => a + s.contribution, 0);
  const remainder = profile.takeHome - expenses - savings;
  return { expenses, savings, remainder };
}

// ── RENDER ────────────────────────────────────────────────────────────────────

function renderAll() {
  renderProfile('me');
  renderProfile('partner');
  renderProfile('joint');
  renderCombined();
}

function renderProfile(who) {
  const p = data[who];
  const { expenses, savings, remainder } = getTotals(p);

  // Name / takehome
  document.getElementById(`${who}-name-display`).childNodes[0].textContent = p.name;
  document.getElementById(`${who}-takehome-display`).textContent = fmt(p.takeHome) + ' / month';
  const tabIdx = { me: 0, partner: 1, joint: 2 };
  if (tabIdx[who] !== undefined) {
    document.querySelectorAll('.tab')[tabIdx[who]].textContent = p.name;
  }

  // Stats
  const statsEl = document.getElementById(`${who}-stats`);
  const remainPct = Math.max(0, (remainder / p.takeHome) * 100);
  const incomeLabel = who === 'joint' ? 'Monthly budget' : 'Take-home';
  const incomeSub   = who === 'joint' ? 'combined contributions' : 'per month';
  statsEl.innerHTML = `
    ${statCard(incomeLabel, fmt(p.takeHome), incomeSub, 'var(--green)')}
    ${statCard('Expenses', fmt(expenses), `${p.expenses.length} items`, 'var(--red)')}
    ${statCard('Savings', fmt(savings), `${p.savings.length} pots`, 'var(--blue)')}
    ${statCard('Remaining', fmt(remainder), `${remainPct.toFixed(0)}% of budget`, remainder >= 0 ? 'var(--green)' : 'var(--red)')}
  `;

  // Expenses
  const expEl = document.getElementById(`${who}-expenses`);
  if (p.expenses.length === 0) {
    expEl.innerHTML = '<div class="empty-state">No expenses yet</div>';
  } else {
    expEl.innerHTML = p.expenses.map((e, i) =>
      `<div class="expense-item">
        <div class="expense-dot" style="background:${COLORS[i % COLORS.length]}"></div>
        <div class="expense-info">
          <div class="expense-name">${e.name}</div>
          <div class="expense-cat">${e.category}</div>
        </div>
        <div class="expense-amount">${fmt(e.amount)}</div>
        <div class="expense-actions">
          <button class="icon-btn" onclick="openEditExpense('${who}',${e.id})" title="Edit">✎</button>
          <button class="icon-btn danger" onclick="deleteExpense('${who}',${e.id})" title="Delete">✕</button>
        </div>
      </div>`
    ).join('');
  }

  // Donut
  drawDonut(who, p, expenses, savings, remainder);

  // Remainder bar — spent (red) + remaining (green)
  const spentPct = Math.max(0, Math.min(100, 100 - remainPct));
  const spentEl = document.getElementById(`${who}-remainder-spent`);
  if (spentEl) spentEl.style.width = spentPct + '%';

  // Savings
  renderSavings(who, p);
}

function statCard(label, value, sub, accent) {
  return `<div class="stat-card" style="--card-accent:${accent}">
    <div class="stat-label">${label}</div>
    <div class="stat-value">${value}</div>
    <div class="stat-sub">${sub}</div>
  </div>`;
}

function renderSavings(who, p) {
  const savEl = document.getElementById(`${who}-savings`);
  const chartWrap = document.getElementById(`${who}-chart-wrap`);

  if (p.savings.length === 0) {
    savEl.innerHTML = '<div class="empty-state">No savings pots yet</div>';
    chartWrap.style.display = 'none';
    return;
  }

  savEl.innerHTML = p.savings.map((s, i) => {
    const saved = s.currentlySaved || 0;
    const sliderYears = parseInt(document.getElementById(`${who}-slider`)?.value || 3);
    const sliderMonths = sliderYears * 12;
    const v6  = projectedTotal(s, 6);
    const v12 = projectedTotal(s, 12);
    const vSlider = projectedTotal(s, sliderMonths);
    const sliderLabel = sliderYears === 1 ? '1 year' : sliderYears + ' years';
    const period = (s.period || 'yearly').toLowerCase();
    const badge = s.rate > 0 ? `<span class="pot-badge">${s.rate}% ${period}</span>` : '';
    const bonus = lisaMonthlyBonus(s);
    const lisaBadge = bonus > 0 ? `<span class="pot-badge" style="background:rgba(255,209,102,0.15);color:var(--amber)">+${fmt(bonus)}/mo govt bonus</span>` : '';
    const effectiveMo = s.contribution + bonus;
    return `<div class="pot-item">
      <div class="pot-header">
        <div class="pot-name">
          <span style="width:8px;height:8px;border-radius:50%;background:${COLORS[i % COLORS.length]};display:inline-block"></span>
          ${s.name} ${badge} ${lisaBadge}
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="font-family:'DM Mono',monospace;font-size:12px;color:var(--text2)">${fmt(effectiveMo)}/mo</span>
          <div class="pot-actions">
            <button class="icon-btn" onclick="openEditSavings('${who}',${s.id})">✎</button>
            <button class="icon-btn danger" onclick="deleteSavings('${who}',${s.id})">✕</button>
          </div>
        </div>
      </div>
      <div class="pot-projections" style="grid-template-columns:repeat(4,1fr)">
        <div class="pot-proj">
          <div class="pot-proj-label">Currently saved</div>
          <div class="pot-proj-value" style="color:var(--green)">${fmtK(saved)}</div>
        </div>
        <div class="pot-proj">
          <div class="pot-proj-label">6 months</div>
          <div class="pot-proj-value">${fmtK(v6)}</div>
        </div>
        <div class="pot-proj">
          <div class="pot-proj-label">1 year</div>
          <div class="pot-proj-value">${fmtK(v12)}</div>
        </div>
        <div class="pot-proj">
          <div class="pot-proj-label">${sliderLabel}</div>
          <div class="pot-proj-value" style="color:var(--blue)">${fmtK(vSlider)}</div>
        </div>
      </div>
    </div>`;
  }).join('');

  chartWrap.style.display = 'block';
  const sliderMonths = parseInt(document.getElementById(`${who}-slider`)?.value || 3) * 12;
  drawLineChart(`${who}-chart`, p.savings, COLORS, sliderMonths);
}

// ── CHARTS ────────────────────────────────────────────────────────────────────

function drawDonut(who, p, expenses, savings, remainder) {
  const canvas = document.getElementById(`${who}-donut`);
  const tip = document.getElementById(`${who}-donut-tip`);
  const dpr = window.devicePixelRatio || 1;
  const SIZE = 160; // CSS size in px — change this one number to resize
  canvas.width = SIZE * dpr;
  canvas.height = SIZE * dpr;
  canvas.style.width = SIZE + 'px';
  canvas.style.height = SIZE + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const cx = SIZE / 2, cy = SIZE / 2;
  const r = SIZE / 2 - 10;
  const inner = SIZE / 2 - 38;
  const gap = 0.025; // gap between segments in radians
  const total = p.takeHome;

  const segments = [
    ...p.expenses.map((e, i) => ({ label: e.name, value: e.amount, color: COLORS[i % COLORS.length] })),
    { label: 'Savings', value: Math.max(0, savings), color: '#7eb8ff' },
    { label: 'Remaining', value: Math.max(0, remainder), color: 'rgba(255,255,255,0.06)' }
  ].filter(s => s.value > 0);

  const arcs = [];

  function draw(highlightIdx = -1) {
    ctx.clearRect(0, 0, SIZE, SIZE);
    let angle = -Math.PI / 2;
    arcs.length = 0;

    segments.forEach((seg, i) => {
      const sweep = (seg.value / total) * Math.PI * 2 - gap;
      if (sweep <= 0) return;
      const isHovered = i === highlightIdx;
      const rOuter = isHovered ? r + 5 : r;

      // Shadow glow on hover
      if (isHovered) {
        ctx.shadowColor = seg.color;
        ctx.shadowBlur = 12;
      }

      ctx.beginPath();
      ctx.arc(cx, cy, rOuter, angle, angle + sweep);
      ctx.arc(cx, cy, inner, angle + sweep, angle, true);
      ctx.closePath();
      ctx.fillStyle = seg.color;
      ctx.globalAlpha = highlightIdx >= 0 && !isHovered ? 0.35 : 1;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;

      arcs.push({ startAngle: angle, endAngle: angle + sweep, seg, idx: i });
      angle += sweep + gap;
    });

    // Center label
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const seg = highlightIdx >= 0 ? segments[highlightIdx] : null;
    if (seg) {
      const pct = ((seg.value / total) * 100).toFixed(0);
      ctx.fillStyle = '#f0efe8';
      ctx.font = `500 16px 'DM Mono', monospace`;
      ctx.fillText(pct + '%', cx, cy - 9);
      ctx.fillStyle = '#9998a0';
      ctx.font = `400 10px 'DM Sans', sans-serif`;
      const label = seg.label.length > 11 ? seg.label.slice(0, 11) + '…' : seg.label;
      ctx.fillText(label, cx, cy + 9);
    } else {
      const remPct = Math.max(0, (remainder / total) * 100).toFixed(0);
      ctx.fillStyle = '#f0efe8';
      ctx.font = `500 20px 'DM Mono', monospace`;
      ctx.fillText(remPct + '%', cx, cy - 10);
      ctx.fillStyle = '#5c5b63';
      ctx.font = `400 10px 'DM Sans', sans-serif`;
      ctx.fillText('remaining', cx, cy + 10);
    }
  }

  draw();

  function getHoveredSegment(mx, my) {
    const dx = mx - cx, dy = my - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < inner || dist > r + 6) return -1;
    let a = Math.atan2(dy, dx);
    if (a < -Math.PI / 2) a += Math.PI * 2;
    for (const arc of arcs) {
      if (a >= arc.startAngle && a <= arc.endAngle) return arc.idx;
    }
    return -1;
  }

  canvas.onmousemove = (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = SIZE / rect.width;
    const scaleY = SIZE / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;
    const idx = getHoveredSegment(mx, my);
    draw(idx);
    if (idx >= 0 && segments[idx]) {
      const seg = segments[idx];
      const pct = ((seg.value / total) * 100).toFixed(1);
      tip.innerHTML = `<span style="color:${seg.color};font-weight:600">${seg.label}</span><br>
        <span style="font-family:'DM Mono',monospace">${fmt(seg.value)}</span>
        <span style="color:var(--text3);font-size:11px"> · ${pct}%</span>`;
      tip.classList.add('visible');
      tip.style.left = (e.clientX + 14) + 'px';
      tip.style.top = (e.clientY - 10) + 'px';
    } else {
      tip.classList.remove('visible');
    }
  };

  canvas.onmouseleave = () => {
    draw();
    tip.classList.remove('visible');
  };

  // Legend
  const legendEl = document.getElementById(`${who}-legend`);
  legendEl.innerHTML = segments.map(item => {
    const pct = ((item.value / total) * 100).toFixed(0);
    return `<div class="legend-item">
      <div class="legend-dot" style="background:${item.color}"></div>
      <div class="legend-label">${item.label}</div>
      <div class="legend-value">${fmt(item.value)}<span class="legend-pct"> ${pct}%</span></div>
    </div>`;
  }).join('');
}

function drawLineChart(canvasId, savings, colors, months) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  if (months === undefined || months === null) months = 36;
  const tipId = canvasId.replace('-chart', '-chart-tip');
  const tip = document.getElementById(tipId);
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.parentElement.clientWidth || 600;
  const H = 240;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const pad = { top: 20, right: 20, bottom: 36, left: 52 };
  const w = W - pad.left - pad.right;
  const h = H - pad.top - pad.bottom;

  const lines = savings.map((s, i) => ({
    label: s.name,
    color: colors[i % colors.length],
    values: Array.from({ length: months + 1 }, (_, m) => projectedTotal(s, m))
  }));

  const combined = Array.from({ length: months + 1 }, (_, m) =>
    savings.reduce((a, s) => a + projectedTotal(s, m), 0)
  );
  lines.push({ label: 'Total', color: '#ffffff', values: combined, dashed: true });

  const maxVal = Math.max(...combined, 1);

  // Build smart x-axis tick marks: always include 0 and end, fill middle sensibly
  function getXTicks(totalMonths) {
    if (totalMonths <= 24) {
      // Every 3 months
      const ticks = [];
      for (let m = 0; m <= totalMonths; m += 3) ticks.push(m);
      if (ticks[ticks.length - 1] !== totalMonths) ticks.push(totalMonths);
      return ticks;
    }
    // For longer ranges, use ~6 evenly spaced ticks
    const step = Math.ceil(totalMonths / 6 / 6) * 6;
    const ticks = [];
    for (let m = 0; m <= totalMonths; m += step) ticks.push(m);
    if (ticks[ticks.length - 1] !== totalMonths) ticks.push(totalMonths);
    return ticks;
  }

  function xLabel(m, totalMonths) {
    if (m === 0) return 'now';
    if (m % 12 === 0) return (m / 12) + 'yr';
    return m + 'mo';
  }

  function drawChart(hoverMonth = -1) {
    ctx.clearRect(0, 0, W, H);

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + h - (i / 4) * h;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + w, y);
      ctx.stroke();
      ctx.fillStyle = '#5c5b63';
      ctx.font = `400 10px 'DM Mono', monospace`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(fmtK((i / 4) * maxVal), pad.left - 6, y);
    }

    // X labels
    ctx.fillStyle = '#5c5b63';
    ctx.font = `400 10px 'DM Mono', monospace`;
    ctx.textAlign = 'center';
    getXTicks(months).forEach(m => {
      const x = pad.left + (m / months) * w;
      ctx.fillText(xLabel(m, months), x, pad.top + h + 20);
    });

    // Lines
    lines.forEach(line => {
      ctx.beginPath();
      ctx.strokeStyle = line.color;
      ctx.lineWidth = line.dashed ? 1.5 : 2;
      ctx.globalAlpha = line.dashed ? 0.25 : 0.9;
      if (line.dashed) ctx.setLineDash([4, 4]);
      else ctx.setLineDash([]);
      line.values.forEach((v, m) => {
        const x = pad.left + (m / months) * w;
        const y = pad.top + h - (v / maxVal) * h;
        m === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.setLineDash([]);
    });

    // Hover crosshair
    if (hoverMonth >= 0) {
      const hx = pad.left + (hoverMonth / months) * w;
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, pad.top);
      ctx.lineTo(hx, pad.top + h);
      ctx.stroke();
      ctx.setLineDash([]);

      // Dots on each line
      lines.forEach(line => {
        const v = line.values[hoverMonth];
        const y = pad.top + h - (v / maxVal) * h;
        ctx.beginPath();
        ctx.arc(hx, y, 4, 0, Math.PI * 2);
        ctx.fillStyle = line.color;
        ctx.fill();
      });
    }
  }

  drawChart();

  canvas.onmousemove = (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const hoverMonth = Math.round(((mx - pad.left) / w) * months);
    if (hoverMonth < 0 || hoverMonth > months) {
      drawChart();
      tip && tip.classList.remove('visible');
      return;
    }
    drawChart(hoverMonth);

    if (tip) {
      const rows = lines.map(line => {
        const v = line.values[hoverMonth];
        return `<div class="chart-tooltip-row">
          <div class="chart-tooltip-dot" style="background:${line.color}"></div>
          <div class="chart-tooltip-label">${line.label}</div>
          <div class="chart-tooltip-val">${fmtK(v)}</div>
        </div>`;
      }).join('');
      tip.innerHTML = `<div class="chart-tooltip-month">${hoverMonth === 0 ? 'Now' : 'Month ' + hoverMonth}</div>${rows}`;
      tip.classList.add('visible');
      tip.style.left = (e.clientX + 16) + 'px';
      tip.style.top = (e.clientY - 10) + 'px';
    }
  };

  canvas.onmouseleave = () => {
    drawChart();
    tip && tip.classList.remove('visible');
  };
}

// ── COMBINED ──────────────────────────────────────────────────────────────────

function renderCombined() {
  const me = data.me, pa = data.partner;
  const meT = getTotals(me), paT = getTotals(pa);
  const totalIncome = me.takeHome + pa.takeHome;
  const totalExp = meT.expenses + paT.expenses;
  const totalSav = meT.savings + paT.savings;
  const totalRem = meT.remainder + paT.remainder;

  document.getElementById('combined-takehome-display').textContent = fmt(totalIncome) + ' / month';

  const statsEl = document.getElementById('combined-stats');
  statsEl.innerHTML = `
    ${statCard('Combined income', fmt(totalIncome), 'household', 'var(--green)')}
    ${statCard('Total expenses', fmt(totalExp), 'all outgoings', 'var(--red)')}
    ${statCard('Total savings', fmt(totalSav), 'across all pots', 'var(--blue)')}
    ${statCard('Remaining', fmt(totalRem), ((totalRem/totalIncome)*100).toFixed(0)+'% of income', totalRem >= 0 ? 'var(--green)' : 'var(--red)')}
  `;

  // Profile strips
  const stripsEl = document.getElementById('combined-strips');
  stripsEl.innerHTML = [
    { p: me, t: meT },
    { p: pa, t: paT }
  ].map(({ p, t }) => `
    <div class="profile-strip-card">
      <div class="profile-strip-name">${p.name}</div>
      <div class="strip-row"><span class="strip-key">Take-home</span><span class="strip-val">${fmt(p.takeHome)}</span></div>
      <div class="strip-row"><span class="strip-key">Expenses</span><span class="strip-val" style="color:var(--red)">${fmt(t.expenses)}</span></div>
      <div class="strip-row"><span class="strip-key">Savings</span><span class="strip-val" style="color:var(--blue)">${fmt(t.savings)}</span></div>
      <div class="strip-row"><span class="strip-key">Remaining</span><span class="strip-val" style="color:${t.remainder >= 0 ? 'var(--green)' : 'var(--red)'}">${fmt(t.remainder)}</span></div>
    </div>
  `).join('');

  // All savings pots — includes joint account pots
  const jo = data.joint;
  const allSavings = [
    ...me.savings.map(s => ({ ...s, owner: me.name })),
    ...pa.savings.map(s => ({ ...s, owner: pa.name })),
    ...jo.savings.map(s => ({ ...s, owner: jo.name }))
  ];
  const combinedSavEl = document.getElementById('combined-savings');
  const combinedChartWrap = document.getElementById('combined-chart-wrap');

  if (allSavings.length === 0) {
    combinedSavEl.innerHTML = '<div class="empty-state">No savings pots yet</div>';
    combinedChartWrap.style.display = 'none';
    return;
  }

  const sliderYears = parseInt(document.getElementById('combined-slider')?.value || 3);
  const sliderMonths = sliderYears * 12;
  const sliderLabel = sliderYears === 1 ? '1 year' : sliderYears + ' years';

  combinedSavEl.innerHTML = allSavings.map((s, i) => {
    const v6  = projectedTotal(s, 6);
    const v12 = projectedTotal(s, 12);
    const vSlider = projectedTotal(s, sliderMonths);
    const badge = s.rate > 0 ? `<span class="pot-badge">${s.rate}% ${s.period}</span>` : '';
    const bonus = lisaMonthlyBonus(s);
    const lisaBadge = bonus > 0 ? `<span class="pot-badge" style="background:rgba(255,209,102,0.15);color:var(--amber)">+${fmt(bonus)}/mo govt bonus</span>` : '';
    return `<div class="pot-item">
      <div class="pot-header">
        <div class="pot-name">
          <span style="width:8px;height:8px;border-radius:50%;background:${COLORS[i % COLORS.length]};display:inline-block"></span>
          ${s.name} ${badge} ${lisaBadge}
          <span style="font-size:10px;color:var(--text3);font-weight:400">${s.owner}</span>
        </div>
        <span style="font-family:'DM Mono',monospace;font-size:12px;color:var(--text2)">${fmt(s.contribution + bonus)}/mo</span>
      </div>
      <div class="pot-projections" style="grid-template-columns:repeat(3,1fr)">
        <div class="pot-proj"><div class="pot-proj-label">6 months</div><div class="pot-proj-value">${fmtK(v6)}</div></div>
        <div class="pot-proj"><div class="pot-proj-label">1 year</div><div class="pot-proj-value">${fmtK(v12)}</div></div>
        <div class="pot-proj"><div class="pot-proj-label">${sliderLabel}</div><div class="pot-proj-value" style="color:var(--blue)">${fmtK(vSlider)}</div></div>
      </div>
    </div>`;
  }).join('');

  combinedChartWrap.style.display = 'block';
  drawLineChart('combined-chart', allSavings, COLORS, sliderMonths);
}

// ── MODALS ────────────────────────────────────────────────────────────────────

let modalAction = null;

function openModal(title, body, action) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = body;
  modalAction = action;
  document.getElementById('modal').classList.add('open');
}

function closeModal() {
  document.getElementById('modal').classList.remove('open');
  modalAction = null;
}

function confirmModal() {
  if (modalAction) modalAction();
}

function handleOverlayClick(e) {
  if (e.target === document.getElementById('modal')) closeModal();
}

// Edit profile
function openEditProfile(who) {
  const p = data[who];
  const isJoint = who === 'joint';
  openModal(isJoint ? 'Edit joint account' : 'Edit profile', `
    <div class="form-group">
      <label class="form-label">${isJoint ? 'Account name' : 'Name'}</label>
      <input class="form-input" id="f-name" value="${p.name}">
    </div>
    <div class="form-group">
      <label class="form-label">${isJoint ? 'Monthly budget (£)' : 'Monthly take-home (£)'}</label>
      ${isJoint ? '<div style="font-size:11px;color:var(--text3);margin-bottom:6px">Total of both contributions to the joint account</div>' : ''}
      <input class="form-input" id="f-takehome" type="number" value="${p.takeHome}">
    </div>
  `, () => {
    const name = document.getElementById('f-name').value.trim();
    const takeHome = parseFloat(document.getElementById('f-takehome').value);
    if (!name || isNaN(takeHome)) return;
    data[who].name = name;
    data[who].takeHome = takeHome;
    saveData(); renderAll(); closeModal();
  });
}

// Add expense
function openAddExpense(who) {
  const cats = ['Housing','Food','Transport','Utilities','Subscriptions','Health','Entertainment','General'];
  openModal('Add expense', `
    <div class="form-group">
      <label class="form-label">Name</label>
      <input class="form-input" id="f-ename" placeholder="e.g. Rent">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Amount (£/mo)</label>
        <input class="form-input" id="f-eamt" type="number" placeholder="0.00">
      </div>
      <div class="form-group">
        <label class="form-label">Category</label>
        <select class="form-select" id="f-ecat">
          ${cats.map(c => `<option>${c}</option>`).join('')}
        </select>
      </div>
    </div>
  `, () => {
    const name = document.getElementById('f-ename').value.trim();
    const amount = parseFloat(document.getElementById('f-eamt').value);
    const category = document.getElementById('f-ecat').value;
    if (!name || isNaN(amount)) return;
    data[who].expenses.push({ id: ++nextId, name, amount, category });
    saveData(); renderAll(); closeModal();
  });
}

// Edit expense
function openEditExpense(who, id) {
  const e = data[who].expenses.find(x => x.id === id);
  if (!e) return;
  const cats = ['Housing','Food','Transport','Utilities','Subscriptions','Health','Entertainment','General'];
  openModal('Edit expense', `
    <div class="form-group">
      <label class="form-label">Name</label>
      <input class="form-input" id="f-ename" value="${e.name}">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Amount (£/mo)</label>
        <input class="form-input" id="f-eamt" type="number" value="${e.amount}">
      </div>
      <div class="form-group">
        <label class="form-label">Category</label>
        <select class="form-select" id="f-ecat">
          ${cats.map(c => `<option${c === e.category ? ' selected' : ''}>${c}</option>`).join('')}
        </select>
      </div>
    </div>
  `, () => {
    const name = document.getElementById('f-ename').value.trim();
    const amount = parseFloat(document.getElementById('f-eamt').value);
    const category = document.getElementById('f-ecat').value;
    if (!name || isNaN(amount)) return;
    const idx = data[who].expenses.findIndex(x => x.id === id);
    data[who].expenses[idx] = { id, name, amount, category };
    saveData(); renderAll(); closeModal();
  });
}

function deleteExpense(who, id) {
  data[who].expenses = data[who].expenses.filter(e => e.id !== id);
  saveData(); renderAll();
}

// Add savings
function openAddSavings(who) {
  openModal('Add savings pot', `
    <div class="form-group">
      <label class="form-label">Pot name</label>
      <input class="form-input" id="f-sname" placeholder="e.g. Holiday, ISA, Emergency">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Currently saved (£)</label>
        <input class="form-input" id="f-ssaved" type="number" placeholder="0.00" value="0">
      </div>
      <div class="form-group">
        <label class="form-label">Monthly contribution (£)</label>
        <input class="form-input" id="f-scon" type="number" placeholder="0.00" oninput="updateProjPreview()">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Interest rate % <span style="color:var(--text3)">(optional)</span></label>
        <input class="form-input" id="f-srate" type="number" placeholder="e.g. 4.5" step="0.1" oninput="updateProjPreview()">
      </div>
      <div class="form-group">
        <label class="form-label">Period</label>
        <select class="form-select" id="f-speriod" onchange="updateProjPreview()">
          <option value="yearly">Yearly</option>
          <option value="monthly">Monthly</option>
          <option value="daily">Daily</option>
        </select>
      </div>
    </div>
    <div class="form-group" style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--surface2);border:1px solid var(--border);border-radius:var(--radius-sm)">
      <input type="checkbox" id="f-slisa" onchange="updateProjPreview()" style="width:16px;height:16px;accent-color:var(--amber);cursor:pointer;flex-shrink:0">
      <div>
        <label for="f-slisa" style="font-size:13px;color:var(--text);cursor:pointer;font-weight:500">LISA government bonus</label>
        <div style="font-size:11px;color:var(--text3);margin-top:2px">Adds 25% bonus on up to £4,000/yr contributions (max £1,000/yr)</div>
      </div>
    </div>
      <div class="projection-preview-label">Projected growth</div>
      <div class="projection-preview-grid">
        <div><div class="proj-pre-label">6 months</div><div class="proj-pre-value" id="pv-6">—</div></div>
        <div><div class="proj-pre-label">1 year</div><div class="proj-pre-value" id="pv-12">—</div></div>
        <div><div class="proj-pre-label">3 years</div><div class="proj-pre-value" id="pv-36">—</div></div>
      </div>
    </div>
  `, () => {
    const name = document.getElementById('f-sname').value.trim();
    const currentlySaved = parseFloat(document.getElementById('f-ssaved').value) || 0;
    const contribution = parseFloat(document.getElementById('f-scon').value);
    const rate = parseFloat(document.getElementById('f-srate').value) || 0;
    const period = document.getElementById('f-speriod').value;
    const lisaBonus = document.getElementById('f-slisa').checked;
    if (!name || isNaN(contribution)) return;
    data[who].savings.push({ id: ++nextId, name, contribution, rate, period, currentlySaved, lisaBonus });
    saveData(); renderAll(); closeModal();
  });
}

// Edit savings
function openEditSavings(who, id) {
  const s = data[who].savings.find(x => x.id === id);
  if (!s) return;
  openModal('Edit savings pot', `
    <div class="form-group">
      <label class="form-label">Pot name</label>
      <input class="form-input" id="f-sname" value="${s.name}">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Currently saved (£)</label>
        <input class="form-input" id="f-ssaved" type="number" value="${s.currentlySaved || 0}">
      </div>
      <div class="form-group">
        <label class="form-label">Monthly contribution (£)</label>
        <input class="form-input" id="f-scon" type="number" value="${s.contribution}" oninput="updateProjPreview()">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Interest rate % <span style="color:var(--text3)">(optional)</span></label>
        <input class="form-input" id="f-srate" type="number" value="${s.rate || ''}" step="0.1" oninput="updateProjPreview()">
      </div>
      <div class="form-group">
        <label class="form-label">Period</label>
        <select class="form-select" id="f-speriod" onchange="updateProjPreview()">
          <option value="yearly"${s.period==='yearly'?' selected':''}>Yearly</option>
          <option value="monthly"${s.period==='monthly'?' selected':''}>Monthly</option>
          <option value="daily"${s.period==='daily'?' selected':''}>Daily</option>
        </select>
      </div>
    </div>
    <div class="form-group" style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--surface2);border:1px solid var(--border);border-radius:var(--radius-sm)">
      <input type="checkbox" id="f-slisa" onchange="updateProjPreview()" ${s.lisaBonus ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--amber);cursor:pointer;flex-shrink:0">
      <div>
        <label for="f-slisa" style="font-size:13px;color:var(--text);cursor:pointer;font-weight:500">LISA government bonus</label>
        <div style="font-size:11px;color:var(--text3);margin-top:2px">Adds 25% bonus on up to £4,000/yr contributions (max £1,000/yr)</div>
      </div>
    </div>
    <div class="projection-preview visible" id="proj-preview">
      <div class="projection-preview-label">Projected growth</div>
      <div class="projection-preview-grid">
        <div><div class="proj-pre-label">6 months</div><div class="proj-pre-value" id="pv-6">—</div></div>
        <div><div class="proj-pre-label">1 year</div><div class="proj-pre-value" id="pv-12">—</div></div>
        <div><div class="proj-pre-label">3 years</div><div class="proj-pre-value" id="pv-36">—</div></div>
      </div>
    </div>
  `, () => {
    const name = document.getElementById('f-sname').value.trim();
    const currentlySaved = parseFloat(document.getElementById('f-ssaved').value) || 0;
    const contribution = parseFloat(document.getElementById('f-scon').value);
    const rate = parseFloat(document.getElementById('f-srate').value) || 0;
    const period = document.getElementById('f-speriod').value;
    const lisaBonus = document.getElementById('f-slisa').checked;
    if (!name || isNaN(contribution)) return;
    const idx = data[who].savings.findIndex(x => x.id === id);
    data[who].savings[idx] = { id, name, contribution, rate, period, currentlySaved, lisaBonus };
    saveData(); renderAll(); closeModal();
  });
  setTimeout(updateProjPreview, 50);
}

function deleteSavings(who, id) {
  data[who].savings = data[who].savings.filter(s => s.id !== id);
  saveData(); renderAll();
}

function updateProjPreview() {
  const con = parseFloat(document.getElementById('f-scon')?.value) || 0;
  const rate = parseFloat(document.getElementById('f-srate')?.value) || 0;
  const period = document.getElementById('f-speriod')?.value || 'yearly';
  const lisaBonus = document.getElementById('f-slisa')?.checked || false;
  const preview = document.getElementById('proj-preview');
  if (!preview) return;
  if (con > 0) {
    preview.classList.add('visible');
    const s = { contribution: con, rate, period, currentlySaved: 0, lisaBonus };
    document.getElementById('pv-6').textContent  = fmtK(projectedTotal(s, 6));
    document.getElementById('pv-12').textContent = fmtK(projectedTotal(s, 12));
    document.getElementById('pv-36').textContent = fmtK(projectedTotal(s, 36));
  } else {
    preview.classList.remove('visible');
  }
}

// ── SLIDER ────────────────────────────────────────────────────────────────────

function onSlider(who, years) {
  const label = document.getElementById(`${who}-slider-val`);
  if (label) label.textContent = years + (years == 1 ? ' year' : ' years');
  if (who === 'combined') {
    renderCombined();
  } else {
    renderSavings(who, data[who]);
  }
}

// ── NAV ───────────────────────────────────────────────────────────────────────

function switchView(who) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.getElementById(`view-${who}`).classList.add('active');
  const idx = { me: 0, partner: 1, joint: 2, combined: 3 }[who];
  document.querySelectorAll('.tab')[idx].classList.add('active');

  // Redraw charts after view becomes visible
  setTimeout(() => {
    if (who === 'me') {
      const m = parseInt(document.getElementById('me-slider')?.value || 3) * 12;
      drawLineChart('me-chart', data.me.savings, COLORS, m);
    }
    if (who === 'partner') {
      const m = parseInt(document.getElementById('partner-slider')?.value || 3) * 12;
      drawLineChart('partner-chart', data.partner.savings, COLORS, m);
    }
    if (who === 'joint') {
      const m = parseInt(document.getElementById('joint-slider')?.value || 3) * 12;
      drawLineChart('joint-chart', data.joint.savings, COLORS, m);
    }
    if (who === 'combined') {
      const all = [...data.me.savings, ...data.partner.savings, ...data.joint.savings];
      const m = parseInt(document.getElementById('combined-slider')?.value || 3) * 12;
      drawLineChart('combined-chart', all, COLORS, m);
    }
  }, 50);
}

// ── INIT ──────────────────────────────────────────────────────────────────────

document.getElementById('currentMonth').textContent =
  new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

renderAll();