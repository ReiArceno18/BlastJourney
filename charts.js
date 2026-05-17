// ── CHARTS ──
function rCharts(){
  chartInstances.forEach(c => c.destroy()); chartInstances = [];
  const container = document.getElementById('chartsCont'); if(!MD.length) return;
  const hm = AN.openHeatmap; let maxOpen = 0; hm.forEach(row => row.forEach(val => { if(val > maxOpen) maxOpen = val; }));
  const daysLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  
  const heatmapHTML = `<div class="chart-card" style="grid-column: 1 / -1"><h3>Open Activity Heatmap</h3><div class="hm-wrap"><div class="hm-grid"><div class="hm-corner"></div>${Array.from({length:24}, (_,i)=>`<div class="hm-label-h">${i}h</div>`).join('')}${daysLabels.map((day, dIdx) => `<div class="hm-label-v">${day}</div>${hm[dIdx].map((val, hIdx) => { const alpha = maxOpen ? Math.max(0.05, (val / maxOpen)).toFixed(2) : 0; const color = val > 0 ? `rgba(22, 163, 74, ${alpha})` : 'var(--bg)'; return `<div class="hm-cell" style="background: ${color}" title="${val} opens at ${hIdx}:00 on ${day}"></div>`; }).join('')}`).join('')}</div></div></div>`;

  container.innerHTML = `<div class="sec-hd"><h2>Performance Visualizations</h2></div><div class="charts-grid"><div class="chart-card"><h3>Volume Funnel</h3><div class="chart-container"><canvas id="funnelChart"></canvas></div></div><div class="chart-card"><h3>Daily Delivery Trend</h3><div class="chart-container"><canvas id="dailyTrendChart"></canvas></div></div><div class="chart-card"><h3>Outcome Distribution</h3><div class="chart-container"><canvas id="outcomePieChart"></canvas></div></div><div class="chart-card"><h3>Open Rates by Subject</h3><div class="chart-container"><canvas id="subjectChart"></canvas></div></div>${heatmapHTML}</div>`;

  const o = AN.overall;
  const days = Object.values(AN.byD).filter(d => d.sent > 0).sort((a,b)=>a.date.localeCompare(b.date));
  const subjects = Object.values(AN.byS).filter(s => s.sent > 0).sort((a,b)=> b.processed - a.processed).slice(0,10);

  chartInstances.push(new Chart(document.getElementById('funnelChart'), {
    type: 'bar', data: { labels: ['Sent', 'Processed', 'Delivered', 'Opened'], datasets: [{ data: [o.sent, o.processed, o.delivered, o.opened], backgroundColor: ['#64748b', '#d97706', '#2563eb', '#16a34a'], borderRadius: 6 }] },
    options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, onClick: (e, el) => { if(!el.length) return; const idx = el[0].index; const labels = ['Sent', 'Processed', 'Delivered', 'Opened']; const vals = [o.sent, o.processed, o.delivered, o.opened]; const exp = ["Total blast records.", "Gateway accepted.", "Successful delivery.", "Engaged users."]; showChartDetail(labels[idx], vals[idx], exp[idx]); } }
  }));

  chartInstances.push(new Chart(document.getElementById('dailyTrendChart'), {
    type: 'line', data: { labels: days.map(d => d.date), datasets: [{ label: 'Delivered', data: days.map(d => d.delivered), borderColor: '#2563eb', tension: 0.2 }, { label: 'Opened', data: days.map(d => d.opened), borderColor: '#16a34a', tension: 0.2 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, onClick: (e, el) => { if(!el.length) return; const dayData = days[el[0].index]; showChartDetail(`Activity: ${dayData.date}`, dayData.sent, `Activity on ${dayData.date}.`, dayData.date); } }
  }));

  const outMap = {}; MD.forEach(r => outMap[r.outcome] = (outMap[r.outcome] || 0) + 1);
  chartInstances.push(new Chart(document.getElementById('outcomePieChart'), {
    type: 'doughnut', data: { labels: Object.keys(outMap), datasets: [{ data: Object.values(outMap), backgroundColor: ['#16a34a', '#2563eb', '#d97706', '#dc2626', '#9333ea', '#be123c', '#64748b'] }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right' } }, cutout: '65%', onClick: (e, el) => { if(!el.length) return; const label = Object.keys(outMap)[el[0].index]; const val = Object.values(outMap)[el[0].index]; showChartDetail(`Outcome: ${label}`, val, `Status: ${label}`, label); } }
  }));

  chartInstances.push(new Chart(document.getElementById('subjectChart'), {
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
}

function showChartDetail(title, value, explanation, filterVal) {
  const modal = document.getElementById('chartModal');
  const body = document.getElementById('modalBody');
  if(!modal || !body) return;
  let actionBtn = filterVal ? `<button class="flt active" style="margin-top:15px" onclick="filterJourney('${filterVal.replace(/'/g, "\\'")}')">🔍 View ${fn(value)} records in Journey</button>` : '';
  body.innerHTML = `<div class="sec-hd"><h2>Drill-down: ${title}</h2><button class="flt" onclick="closeModal()">✕</button></div><div class="detail-grid"><div class="detail-item"><label>Value</label><div class="val">${fn(value)}</div></div><div class="detail-item"><label>Category</label><div class="val">${title}</div></div></div><div class="detail-explain"><strong>Summary:</strong><br>${explanation}</div>${actionBtn}`;
  modal.classList.add('active');
}

function closeModal() { document.getElementById('chartModal').classList.remove('active'); }
