// ── CHARTS ──
function rCharts(){
  const { fn, esc, fmtWeek } = window.Utils || {};
  State.chartInstances.forEach(c => c.destroy()); State.chartInstances = [];
  const container = document.getElementById('chartsCont'); if(!State.data.master.length) return;
  const hm = State.analytics.current.openHeatmap; let maxOpen = 0; hm.forEach(row => row.forEach(val => { if(val > maxOpen) maxOpen = val; }));
  const daysLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  
  const heatmapHTML = `
    <div class="chart-card" style="grid-column: 1 / -1">
      <h3>Open Activity Heatmap</h3>
      <div class="hm-wrap">
        <div class="hm-grid">
          <div class="hm-corner"></div>
          ${Array.from({ length: 24 }, (_, i) => `<div class="hm-label-h">${i}h</div>`).join('')}
          ${daysLabels.map((day, dIdx) => `
            <div class="hm-label-v">${day}</div>
            ${hm[dIdx].map((val, hIdx) => {
              const alpha = maxOpen ? Math.max(0.05, (val / maxOpen)).toFixed(2) : 0;
              const color = val > 0 ? `rgba(22, 163, 74, ${alpha})` : 'var(--bg)';
              return `<div class="hm-cell" style="background: ${color}" title="${val} opens at ${hIdx}:00 on ${day}"></div>`;
            }).join('')}
          `).join('')}
        </div>
      </div>
    </div>`;

  container.innerHTML = `
    <div class="sec-hd">
      <h2>Performance Visualizations</h2>
    </div>
    <div class="charts-grid">
      <div class="chart-card">
        <h3>Time to Open (TTO) Distribution</h3>
        <div class="chart-container">
          <canvas id="ttoChart"></canvas>
        </div>
      </div>
      <div class="chart-card">
        <h3>Volume Funnel</h3>
        <div class="chart-container">
          <canvas id="funnelChart"></canvas>
        </div>
      </div>
      <div class="chart-card">
        <h3>Daily Efficiency (Volume vs. Rate)</h3>
        <div class="chart-container">
          <canvas id="dailyBarChart"></canvas>
        </div>
      </div>
      <div class="chart-card">
        <h3>Weekly Performance</h3>
        <div class="chart-container">
          <canvas id="weeklyBarChart"></canvas>
        </div>
      </div>
      <div class="chart-card">
        <h3>Performance by Day of Week</h3>
        <div class="chart-container">
          <canvas id="dailyTrendChart"></canvas>
        </div>
      </div>
      <div class="chart-card">
        <h3>Outcome Distribution</h3>
        <div class="chart-container">
          <canvas id="outcomePieChart"></canvas>
        </div>
      </div>
      <div class="chart-card">
        <h3>Open Rates by Subject</h3>
        <div class="chart-container">
          <canvas id="subjectChart"></canvas>
        </div>
      </div>
      <div class="chart-card" style="grid-column: 1 / -1">
        <h3>Engagement Latency Distribution</h3>
        <div class="chart-container" style="height: 400px">
          <canvas id="latencyChart"></canvas>
        </div>
      </div>
      ${heatmapHTML}
    </div>`;

  const o = State.analytics.current.overall;
  const days = Object.values(State.analytics.current.byD).filter(d => d.sent > 0).sort((a,b)=>a.date.localeCompare(b.date));
  const weeks = Object.values(State.analytics.current.byW).filter(w => w.sent > 0).sort((a,b)=>a.week.localeCompare(b.week));
  const dowData = Object.values(State.analytics.current.byDoW).sort((a,b) => a.dow - b.dow);
  const subjects = Object.values(State.analytics.current.byS).filter(s => s.sent > 0).sort((a,b)=> b.processed - a.processed).slice(0,10);

  State.chartInstances.push(new Chart(document.getElementById('funnelChart'), {
    type: 'bar', data: { labels: ['Sent', 'Processed', 'Delivered', 'Opened'], datasets: [{ data: [o.sent, o.processed, o.delivered, o.opened], backgroundColor: ['#64748b', '#d97706', '#2563eb', '#16a34a'], borderRadius: 6 }] },
    options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, onClick: (e, el) => { if(!el.length) return; const idx = el[0].index; const labels = ['Sent', 'Processed', 'Delivered', 'Opened']; const vals = [o.sent, o.processed, o.delivered, o.opened]; const exp = ["Total blast records.", "Gateway accepted.", "Successful delivery.", "Engaged users."]; showChartDetail(labels[idx], vals[idx], exp[idx]); } }
  }));

  const tDist = State.analytics.current.ttoDist;
  State.chartInstances.push(new Chart(document.getElementById('ttoChart'), {
    type: 'bar', data: { labels: Object.keys(tDist), datasets: [{ label: 'Messages Opened', data: Object.values(tDist), backgroundColor: '#d97706', borderRadius: 4 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
  }));

  State.chartInstances.push(new Chart(document.getElementById('dailyBarChart'), {
    data: {
      labels: days.map(d => d.date),
      datasets: [
        { label: 'Processed Volume', type: 'bar', data: days.map(d => d.processed), backgroundColor: '#dbeafe', borderRadius: 4, yAxisID: 'y', order: 2 },
        { label: 'Open Rate %', type: 'line', data: days.map(d => (d.opened/d.delivered*100 || 0).toFixed(1)), borderColor: '#16a34a', backgroundColor: '#16a34a', tension: 0.3, yAxisID: 'y1', order: 1 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        y: { type: 'linear', display: true, position: 'left', beginAtZero: true, title: { display: true, text: 'Volume', font: { size: 10, weight: 'bold' } } },
        y1: { type: 'linear', display: true, position: 'right', min: 0, max: 100, grid: { drawOnChartArea: false }, title: { display: true, text: 'Open Rate %', font: { size: 10, weight: 'bold' } } }
      },
      plugins: { legend: { position: 'bottom' } },
      onClick: (e, el) => { if(!el.length) return; const dayData = days[el[0].index]; showChartDetail(`Activity: ${dayData.date}`, dayData.sent, `Activity on ${dayData.date}.`, dayData.date); }
    }
  }));

  State.chartInstances.push(new Chart(document.getElementById('dailyTrendChart'), {
    type: 'bar', 
    data: {
      labels: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      datasets: [
        { label: 'Delivery Rate %', data: dowData.map(d => (d.delivered/d.processed*100 || 0).toFixed(1)), backgroundColor: '#2563eb' },
        { label: 'Open Rate %', data: dowData.map(d => (d.opened/d.delivered*100 || 0).toFixed(1)), backgroundColor: '#16a34a' }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, scales: { y: { min: 0, max: 100 } }, plugins: { legend: { position: 'bottom' } } }
  }));

  State.chartInstances.push(new Chart(document.getElementById('weeklyBarChart'), {
    data: {
      labels: weeks.map(w => fmtWeek(w.week)),
      datasets: [
        { label: 'Delivered Volume', type: 'bar', data: weeks.map(w => w.delivered), backgroundColor: '#dbeafe', borderRadius: 4, yAxisID: 'y', order: 2 },
        { label: 'Open Rate %', type: 'line', data: weeks.map(w => (w.opened/w.delivered*100 || 0).toFixed(1)), borderColor: '#16a34a', backgroundColor: '#16a34a', tension: 0.3, yAxisID: 'y1', order: 1 }
      ]
    },
    options: {
      responsive: true, 
      maintainAspectRatio: false,
      scales: {
        y: { type: 'linear', display: true, position: 'left', beginAtZero: true, title: { display: true, text: 'Volume', font: { size: 10, weight: 'bold' } } },
        y1: { type: 'linear', display: true, position: 'right', min: 0, max: 100, grid: { drawOnChartArea: false }, title: { display: true, text: 'Open Rate %', font: { size: 10, weight: 'bold' } } }
      },
      plugins: { 
        legend: { position: 'bottom' },
        tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${ctx.formattedValue}${ctx.datasetIndex === 1 ? '%' : ''}` } }
      }
    }
  }));

  const incl = document.getElementById('inclOrphans')?.checked ?? true;
  const filtered = incl ? State.data.master : State.data.master.filter(r => r.processed === 'YES' || r.dropped === 'YES');
  const outMap = {}; 
  filtered.forEach(r => outMap[r.outcome] = (outMap[r.outcome] || 0) + 1);
  State.chartInstances.push(new Chart(document.getElementById('outcomePieChart'), {
    type: 'doughnut', data: { labels: Object.keys(outMap), datasets: [{ data: Object.values(outMap), backgroundColor: ['#16a34a', '#2563eb', '#d97706', '#dc2626', '#9333ea', '#be123c', '#64748b'] }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right' } }, cutout: '65%', onClick: (e, el) => { if(!el.length) return; const label = Object.keys(outMap)[el[0].index]; const val = Object.values(outMap)[el[0].index]; showChartDetail(`Outcome: ${label}`, val, `Status: ${label}`, label); } }
  }));

  State.chartInstances.push(new Chart(document.getElementById('subjectChart'), {
    data: {
      labels: subjects.map(s => s.subject.substring(0, 20) + '...'),
      datasets: [
        { label: 'Processed Volume', type: 'bar', data: subjects.map(s => s.processed), backgroundColor: '#dbeafe', borderRadius: 4, yAxisID: 'y', order: 2 },
        { label: 'Open Rate %', type: 'line', data: subjects.map(s => (s.opened/s.delivered*100).toFixed(1)), borderColor: '#16a34a', backgroundColor: '#16a34a', tension: 0.3, yAxisID: 'y1', order: 1 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        y: { type: 'linear', display: true, position: 'left', beginAtZero: true, title: { display: true, text: 'Volume', font: { size: 10, weight: 'bold' } } },
        y1: { type: 'linear', display: true, position: 'right', min: 0, max: 100, grid: { drawOnChartArea: false }, title: { display: true, text: 'Open Rate %', font: { size: 10, weight: 'bold' } } }
      },
      plugins: { legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11 } } } },
      onClick: (e, el) => { if(!el.length) return; const s = subjects[el[0].index]; showChartDetail("Subject Detail", s.sent, `Subject: "${s.subject}"`, s.subject); }
    }
  }));

  // REFINED: Engagement Latency Distribution Bar Chart
  const buckets = {
    '0–5 mins': 0, '5–30 mins': 0, '30–60 mins': 0, '1–3 hours': 0, 
    '3–12 hours': 0, '12–24 hours': 0, '1–3 days': 0, '> 3 days': 0
  };
  
  State.data.master.forEach(r => {
    if (r.opened === 'YES' && r.tto !== null) {
      const t = r.tto; // in minutes
      if (t <= 5) buckets['0–5 mins']++;
      else if (t <= 30) buckets['5–30 mins']++;
      else if (t <= 60) buckets['30–60 mins']++;
      else if (t <= 180) buckets['1–3 hours']++;
      else if (t <= 720) buckets['3–12 hours']++;
      else if (t <= 1440) buckets['12–24 hours']++;
      else if (t <= 4320) buckets['1–3 days']++;
      else buckets['> 3 days']++;
    }
  });

  State.chartInstances.push(new Chart(document.getElementById('latencyChart'), {
    type: 'bar',
    data: {
      labels: Object.keys(buckets),
      datasets: [{
        label: 'Message Count',
        data: Object.values(buckets),
        backgroundColor: 'rgba(219, 0, 17, 0.75)',
        borderColor: '#db0011',
        borderWidth: 1,
        borderRadius: 6
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, title: { display: true, text: 'Volume of Opens', font: { weight: 'bold' } } },
        x: { title: { display: true, text: 'Time from Sent to First Open', font: { weight: 'bold' } } }
      }
    }
  }));
}

function rMonthlyCharts() {
  const cont = document.getElementById('monthlyCharts');
  if (!cont) return;

  // Visibility Guard: Abort if the container is hidden (offsetParent is null)
  if (cont.offsetParent === null) return;

  // Robust Cleanup: Specifically target monthly charts for destruction 
  // before re-rendering. This prevents "Canvas already in use" errors.
  State.chartInstances = State.chartInstances.filter(c => {
    if (c.canvas && (c.canvas.id === 'mVolChart' || c.canvas.id === 'mRateChart')) {
      c.destroy(); return false;
    }
    return true;
  });

  const months = Object.values(State.analytics.current.byM).sort((a,b) => a.month.localeCompare(b.month));
  
  cont.innerHTML = `
    <div class="charts-grid">
      <div class="chart-card">
        <h3>Monthly Volume Trend</h3>
        <div class="chart-container"><canvas id="mVolChart"></canvas></div>
      </div>
      <div class="chart-card">
        <h3>Monthly Rate Trends (MoM)</h3>
        <div class="chart-container"><canvas id="mRateChart"></canvas></div>
      </div>
    </div>`;

  State.chartInstances.push(new Chart(document.getElementById('mVolChart'), {
    type: 'bar',
    data: {
      labels: months.map(m => m.month),
      datasets: [
        { label: 'Sent', data: months.map(m => m.sent), backgroundColor: '#64748b' },
        { label: 'Processed', data: months.map(m => m.processed), backgroundColor: '#d97706' }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false }
  }));

  State.chartInstances.push(new Chart(document.getElementById('mRateChart'), {
    type: 'line',
    data: {
      labels: months.map(m => m.month),
      datasets: [
        { label: 'Delivery Rate %', data: months.map(m => (m.delivered/m.processed*100||0).toFixed(1)), borderColor: '#2563eb', tension: 0.3 },
        { label: 'Open Rate %', data: months.map(m => (m.opened/m.delivered*100||0).toFixed(1)), borderColor: '#16a34a', tension: 0.3 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, scales: { y: { min: 0, max: 100 } } }
  }));
}

function rSubjectInsightsCharts() {
  const cont = document.getElementById('siCharts');
  if (!cont || cont.offsetParent === null) return;

  // Cleanup specific SI charts
  State.chartInstances = State.chartInstances.filter(c => {
    if (c.canvas && (c.canvas.id === 'siScatterChart' || c.canvas.id === 'siTrendChart' || c.canvas.id === 'siMtdChart' || c.canvas.id === 'siDailyTrendChart')) {
      c.destroy(); return false;
    }
    return true;
  });

  // Define colors at the top to avoid ReferenceErrors in subsequent chart initializations
  const colors = ['#2563eb', '#16a34a', '#d97706', '#9333ea', '#db0011'];

  const byDS = State.analytics.current.byDS || {};
  const subjects = {};
  const months = [...new Set(Object.values(byDS).map(d => d.date.slice(0,7)))].sort();
  const allDates = [...new Set(Object.values(byDS).map(d => d.date))].sort();

  // Aggregate Subject data by Month
  Object.values(byDS).forEach(r => {
    const m = r.date.slice(0, 7);
    if (!subjects[r.subject]) subjects[r.subject] = { name: r.subject, monthly: {}, totalSent: 0, totalDel: 0, totalOp: 0 };
    if (!subjects[r.subject].monthly[m]) subjects[r.subject].monthly[m] = { sent: 0, del: 0, op: 0 };
    
    subjects[r.subject].monthly[m].sent += r.sent;
    subjects[r.subject].monthly[m].del += r.delivered;
    subjects[r.subject].monthly[m].op += r.opened;
    subjects[r.subject].totalSent += r.sent;
    subjects[r.subject].totalDel += r.delivered;
    subjects[r.subject].totalOp += r.opened;
  });

  const subList = Object.values(subjects).filter(s => s.totalSent > 20);

  // Update Selection List UI
  const listEl = document.getElementById('siSbjList');
  if (listEl) {
    // Refresh logic: We rebuild the list to ensure that new campaign subjects 
    // are reflected after a fresh 'Run'. 
    if (true) { // Replaced length check with true to force refresh
      const sorted = subList.sort((a,b) => b.totalSent - a.totalSent);
      // Default to top 5 if state is empty
      if (State.subjectInsights.trendSelection.length === 0) {
        State.subjectInsights.trendSelection = sorted.slice(0, 5).map(s => s.name);
      }

      listEl.innerHTML = sorted.map(s => {
        const isChecked = State.subjectInsights.trendSelection.includes(s.name);
        const checkIcon = isChecked ? '✓' : '';
        return `
          <div class="si-chk-item" 
               style="display:flex; align-items:center; gap:8px; font-size:11px; cursor:pointer; padding:6px 8px; border-radius:6px; transition: background 0.1s; background:${isChecked ? 'var(--surface2)' : 'transparent'}" 
               onmouseenter="if(!State.subjectInsights.trendSelection.includes('${window.Utils.esc(s.name).replace(/'/g, "\\'")}')) this.style.background='var(--surface1)'"
               onmouseleave="if(!State.subjectInsights.trendSelection.includes('${window.Utils.esc(s.name).replace(/'/g, "\\'")}')) this.style.background='transparent'"
               onclick="siToggleSubject('${window.Utils.esc(s.name).replace(/'/g, "\\'")}', event)">
            <span class="si-checkmark" style="color:#16a34a; font-weight:bold; width:15px; display:inline-block">${checkIcon}</span>
            <span style="flex:1; text-overflow:ellipsis; overflow:hidden; white-space:nowrap" title="${window.Utils.esc(s.name)}">${window.Utils.esc(s.name)}</span>
          </div>`;
      }).join('');
    }

    // Update Dropdown Label
    const labelEl = document.getElementById('siDropdownLabel');
    if (labelEl) {
      const count = State.subjectInsights.trendSelection.length;
      labelEl.textContent = count > 0 ? `${count} Subject${count > 1 ? 's' : ''} Selected` : 'Select subjects...';
    }
  }

  // Filter based on selection or default to top 5 by volume
  let topSubs = subList.filter(s => State.subjectInsights.trendSelection.includes(s.name));
  if (topSubs.length === 0) {
    topSubs = subList.sort((a,b) => b.totalSent - a.totalSent).slice(0, 5);
  }

  // 1. MTD Comparison Chart (Normalized same-period comparison)
  if (months.length >= 2) {
    const currM = months[months.length - 1];
    const prevM = months[months.length - 2];
    // Find the latest day number in the current month (e.g., "04")
    const currentDays = Object.keys(State.analytics.current.byD).filter(d => d.startsWith(currM)).sort();
    const lastDayStr = currentDays[currentDays.length - 1] || '';
    const maxDay = lastDayStr ? (parseInt(lastDayStr.split('-')[2], 10) || 31) : 31;

    const getMtdStats = (mStr, dayLimit) => {
      let s=0, d=0, o=0;
      Object.values(State.analytics.current.byDS).forEach(r => {
        const dayNum = parseInt(r.date.split('-')[2]);
        if (r.date.startsWith(mStr) && dayNum <= dayLimit) {
          s += r.sent; d += r.delivered; o += r.opened;
        }
      });
      return { vol: s, rate: d ? (o/d*100) : 0 };
    };

    // Formatting for the legend to make the "same-period" comparison clear
    const monthNames = { '01':'Jan','02':'Feb','03':'Mar','04':'Apr','05':'May','06':'Jun','07':'Jul','08':'Aug','09':'Sep','10':'Oct','11':'Nov','12':'Dec' };
    const currStats = getMtdStats(currM, maxDay);
    const prevStats = getMtdStats(prevM, maxDay);

    State.chartInstances.push(new Chart(document.getElementById('siMtdChart'), {
      type: 'bar',
      data: {
        labels: [monthNames[prevM.split('-')[1]] || prevM, monthNames[currM.split('-')[1]] || currM],
        datasets: [
          { 
            label: 'Volume (Sent)', 
            data: [prevStats.vol, currStats.vol], 
            backgroundColor: 'rgba(148, 163, 184, 0.5)', 
            borderColor: '#94a3b8',
            borderWidth: 1,
            yAxisID: 'y',
            order: 2
          },
          { 
            label: 'Open Rate % (Relative Performance)', 
            data: [prevStats.rate.toFixed(1), currStats.rate.toFixed(1)], 
            type: 'line', 
            borderColor: '#db0011', 
            backgroundColor: '#db0011', 
            yAxisID: 'y1',
            order: 1,
            tension: 0.2
          }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { 
          legend: { position: 'top', labels: { boxWidth: 12, font: { size: 10 } } },
          tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${ctx.formattedValue}${ctx.datasetIndex === 1 ? '%' : ''}` } }
        },
        scales: {
          y: { 
            type: 'linear', 
            position: 'left', 
            beginAtZero: true, 
            title: { display: true, text: 'Sent Volume', font: { size: 10, weight: '600' } } 
          },
          y1: { 
            type: 'linear', 
            position: 'right', 
            min: 0, 
            max: 100, 
            grid: { drawOnChartArea: false }, 
            title: { display: true, text: 'Open Rate %', font: { size: 10, weight: '600' } } 
          }
        }
      }
    }));
  }

  // New: Daily Fluctuation Chart
  State.chartInstances.push(new Chart(document.getElementById('siDailyTrendChart'), {
    type: 'line',
    data: {
      labels: allDates,
      datasets: topSubs.map((s, i) => {
        const dailyRates = allDates.map(date => {
          const key = `${date}|||${s.name}`;
          const dayData = byDS[key];
          return (dayData && dayData.delivered > 0) ? (dayData.opened / dayData.delivered * 100).toFixed(1) : null;
        });
        return {
          label: s.name.substring(0, 25) + '...',
          data: dailyRates,
          borderColor: colors[i % colors.length],
          backgroundColor: colors[i % colors.length],
          tension: 0.3,
          spanGaps: true,
          pointRadius: 3
        };
      })
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10 } } } },
      scales: { y: { beginAtZero: true, max: 100, title: { display: true, text: 'Open Rate %' } } }
    }
  }));

  // 2. Scatter Chart: Volume vs Rate
  State.chartInstances.push(new Chart(document.getElementById('siScatterChart'), {
    type: 'scatter',
    data: {
      datasets: [{
        label: 'Subjects',
        data: subList.map(s => ({ x: s.totalSent, y: (s.totalOp/s.totalDel*100 || 0).toFixed(1), sub: s.name })),
        backgroundColor: 'rgba(37, 99, 235, 0.6)',
        hoverBackgroundColor: '#db0011'
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: { title: { display: true, text: 'Total Volume (Sent)' }, beginAtZero: true },
        y: { title: { display: true, text: 'Avg Open Rate %' }, beginAtZero: true, max: 100 }
      },
      plugins: {
        tooltip: { callbacks: { label: (ctx) => `${ctx.raw.sub}: ${ctx.raw.x} sent @ ${ctx.raw.y}%` } },
        legend: { display: false }
      }
    }
  }));

  // 3. Trend Chart: Velocity of top subjects
  State.chartInstances.push(new Chart(document.getElementById('siTrendChart'), {
    type: 'line',
    data: {
      labels: months,
      datasets: topSubs.map((s, i) => ({
        label: s.name.substring(0, 30) + '...',
        data: months.map(m => s.monthly[m] ? (s.monthly[m].op / s.monthly[m].del * 100).toFixed(1) : null),
        borderColor: colors[i % colors.length],
        tension: 0.3,
        spanGaps: true
      }))
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10 } } } },
      scales: { y: { beginAtZero: true, max: 100, title: { display: true, text: 'Open Rate %' } } }
    }
  }));

  // 3. Engagement Decay List (Calculating downward trend)
  if (months.length >= 2) {
    const lastM = months[months.length - 1];
    const prevM = months[months.length - 2];
    const decay = subList
      .map(s => {
        const r1 = s.monthly[prevM] ? (s.monthly[prevM].op / s.monthly[prevM].del * 100) : null;
        const r2 = s.monthly[lastM] ? (s.monthly[lastM].op / s.monthly[lastM].del * 100) : null;
        return { name: s.name, delta: (r1 !== null && r2 !== null) ? r2 - r1 : -999 };
      })
      .filter(s => s.delta !== -999 && s.delta < 0)
      .sort((a,b) => a.delta - b.delta)
      .slice(0, 5);

    document.getElementById('siDecayList').innerHTML = decay.length ? `
      <div class="tw" style="margin-top:10px">
        <table class="sub-table" style="border:none">
          <thead>
            <tr>
              <th style="background:transparent; padding-left:0">Subject Line</th>
              <th class="r" style="background:transparent">Fatigue (MoM)</th>
            </tr>
          </thead>
          <tbody>${decay.map(d => `
            <tr>
              <td style="font-size:11px; padding-left:0; border-bottom:1px solid var(--border)">${d.name}</td>
              <td class="r neg" style="font-weight:700; border-bottom:1px solid var(--border)">
                <span style="font-size:9px; opacity:0.8">DECAY</span><br>
                ▼ ${Math.abs(d.delta).toFixed(1)}%
              </td>
            </tr>`).join('')}</tbody>
        </table>
      </div>` : `<p class="meta" style="padding:20px; text-align:center">No significant downward trends detected.</p>`;
  }
}

function showChartDetail(title, value, explanation, filterVal) {
  const { fn, esc } = window.Utils || {};
  const modal = document.getElementById('chartModal');
  const body = document.getElementById('modalBody');
  if (!modal || !body) return;
  let actionBtn = filterVal ? `<button class="flt active" style="margin-top:15px" data-filter-journey="${esc(filterVal)}">🔍 View ${fn(value)} records in Journey</button>` : '';
  body.innerHTML = `<div class="sec-hd"><h2>Drill-down: ${esc(title)}</h2><button class="flt" onclick="closeModal()">✕</button></div><div class="detail-grid"><div class="detail-item"><label>Value</label><div class="val">${fn(value)}</div></div><div class="detail-item"><label>Category</label><div class="val">${esc(title)}</div></div></div><div class="detail-explain"><strong>Summary:</strong><br>${esc(explanation)}</div>${actionBtn}`;
  modal.classList.add('active');
}

function closeModal() { document.getElementById('chartModal').classList.remove('active'); }
