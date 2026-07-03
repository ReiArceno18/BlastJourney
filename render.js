// ── FORMATTING ──
function toggleAll(contId, isCollapse) {
  const cont = document.getElementById(contId);
  if (!cont) return;

  // High-Performance Toggle:
  // We apply the class to the container. The CSS should handle the visibility
  // of .detail-row elements based on this parent class to avoid DOM thrashing.
  cont.classList.toggle('collapse-all', isCollapse);

  // We only remove the 'expanded' indicator from the parent rows to sync the UI state
  const masterRows = cont.querySelectorAll('.hover-row');
  masterRows.forEach(mr => {
    mr.classList.toggle('expanded', !isCollapse);
    const detail = mr.nextElementSibling;
    if (detail && detail.classList && (detail.classList.contains('detail-row') || detail.classList.contains('bcrm-detail-row'))) {
      detail.classList.toggle('hidden', isCollapse);
    }
  });
}

function sHdr() { return `<th class="r">Sent</th><th class="r">Processed</th><th class="r">Delivered</th><th class="r">Del%</th><th class="r">Opened</th><th class="r">Open%</th><th class="r">Bounced</th><th class="r">Dropped</th><th class="r">Spam</th>`; }

function sRow(o, b) { // Access Utils directly for performance
  const fn = window.Utils.fn;
  const s = b ? 'font-weight:700' : '';
  return `
    <td class="r mono" style="${s}">${fn(o.sent)}</td>
    <td class="r mono" style="${s}">${fn(o.processed)}</td>
    <td class="r mono" style="${s}">${fn(o.delivered)}</td>
    <td class="r">${rRate(o.delivered, o.processed, 'del')}</td>
    <td class="r mono" style="${s}">${fn(o.opened)}</td>
    <td class="r">${rRate(o.opened, o.delivered, 'op')}</td>
    <td class="r" style="color:var(--cb)">${fn(o.bounced)}</td>
    <td class="r" style="color:var(--cdr)">${fn(o.dropped)}</td>
    <td class="r" style="color:var(--cs)">${fn(o.spam)}</td>`;
}

function rMonthly() {
  const u = window.Utils || {};
  const fn = u.fn || (n => n?.toLocaleString() || '—');
  const cont = document.getElementById('monthlyCont');
  const an = State.analytics.current;
  if (!cont || !an.byM) return;

  const months = Object.values(an.byM || {}).sort((a, b) => a.month.localeCompare(b.month));
  const getMoM = (currVal, prevVal) => {
    if (prevVal === null || prevVal === undefined || isNaN(prevVal) || isNaN(currVal)) return '';
    // CALCULATOR UPDATE: Use absolute percentage point difference (e.g., 40% to 34% = 6%) 
    // instead of relative change to prevent "scary" high percentages in reports.
    const diff = currVal - prevVal;
    const cls = diff >= 0 ? 'pos' : 'neg';
    return `<span class="delta ${cls}">${diff >= 0 ? '↑' : '↓'}${Math.abs(diff).toFixed(1)}%</span>`;
  };

  let h = `<div class="sec-hd"><h2>Monthly Performance</h2><span class="meta">Month-over-Month Trends</span></div>
    <div class="tw">
      <table>
        <thead>
          <tr>
            <th>Month</th>
            <th class="r">Sent</th>
            <th class="r">Processed</th>
            <th class="r">Delivered</th>
            <th class="r">Del%</th>
            <th class="r">Opened</th>
            <th class="r">Open%</th>
            <th class="r">Bounced</th>
          </tr>
        </thead>
        <tbody>`;

  months.forEach((m, i) => {
    const prev = months[i - 1];
    const pOpen = (prev && prev.delivered) ? (prev.opened / prev.delivered * 100) : null;
    const cOpen = m.delivered ? (m.opened / m.delivered * 100) : 0;

    h += `<tr>
      <td><strong>${m.month}</strong></td>
      <td class="r">${fn(m.sent)}</td>
      <td class="r">${fn(m.processed)}</td>
      <td class="r">${fn(m.delivered)}</td>
      <td class="r">${rRate(m.delivered, m.processed, 'del')}</td>
      <td class="r">${fn(m.opened)}</td>
      <td class="r">${rRate(m.opened, m.delivered, 'op')}${getMoM(cOpen, pOpen)}</td>
      <td class="r" style="color:var(--cb)">${fn(m.bounced)}</td>
    </tr>`;
  });
  h += `</tbody></table></div><div id="monthlyCharts"></div>`;
  cont.innerHTML = h;

  // Logic Hardening: Only trigger the chart render if the Monthly sub-tab 
  // is actually visible. If it's hidden (the default state after 'Run'), 
  // the charts will be initialized correctly when the user clicks the 'Monthly' tab via swPerf.
  const isMoActive = document.getElementById('perf-mo')?.classList.contains('active');
  if (isMoActive && typeof rMonthlyCharts === 'function') {
    requestAnimationFrame(() => rMonthlyCharts());
  }
}


function dayCard(day, sRows) {
  const u = window.Utils || {};
  const fn = u.fn || (n => n?.toLocaleString() || '—');
  const esc = u.esc || (s => s || '');
  return `<div class="day-card">
    <div class="day-card-hd" onclick="toggleCollapse(this)">
      <span class="dt">${esc(day.date)} (${esc(Utils.getDayName(day.date))})</span>
      <span class="info">${sRows.length} subjects · ${fn(day.sent)} sent</span>
    </div>
    <table>
      <thead><tr><th>Subject</th>${sHdr()}</tr></thead>
      <tbody>
        ${sRows.map(r => `
          <tr>
            <td style="max-width:320px;overflow:hidden;text-overflow:ellipsis" title="${esc(r.subject)}">
              ${esc(r.subject)}
            </td>
            ${sRow(r, false)}
          </tr>`).join('')}
        <tr class="sub-tot"><td>Day Total</td>${sRow(day, true)}</tr>
      </tbody>
    </table>
  </div>`;
}

function wkCard(wk, dRows) {
  const u = window.Utils || {};
  const esc = u.esc || (s => s || '');
  const fmtWeek = u.fmtWeek || (n => n || '—');
  return `<div class="wk-card">
    <div class="wk-card-hd" onclick="toggleCollapse(this)">
      <span class="wt">${esc(fmtWeek(wk.week))}</span><span class="wi">${dRows.length} days</span>
    </div>
    <table>
      <thead><tr><th>Date</th>${sHdr()}</tr></thead>
      <tbody>
        ${dRows.map(r => `
          <tr>
            <td class="mono">${esc(r.date)}</td>
            ${sRow(r, false)}
          </tr>`).join('')}
        <tr class="sub-tot"><td>Week Total</td>${sRow(wk, true)}</tr>
      </tbody>
    </table>
  </div>`;
}

// ── TABLES ──
function rUploadSummary() {
  const u = window.Utils || {};
  const fn = u.fn || (n => n?.toLocaleString() || '—');
  const pct = u.pct || ((n, d) => d ? (n / d * 100).toFixed(1) + '%' : '—');
  const o = State.analytics.current.overall;
  let warn = '';
  if (o.unmatched > 0) {
    warn = `<div class="warn-banner">⚠️ <strong>${fn(o.unmatched)}</strong> blast rows had no matching SendGrid events (possible upload mismatch)</div>`;
  }
  document.getElementById('warnWrap').innerHTML = warn;

  const tailNote = o.hasOrphans ? ` <span class="tail-note" title="Total engagement rate including long-tail: ${pct(o.opened, o.delivered)}">(${pct(o.opened, o.delivered)} total)</span>` : '';
  document.getElementById('qStats').innerHTML = `
    <div class="sc sc-sent">
      <div class="lbl">Sent</div>
      <div class="num">${fn(o.sent)}</div>
      <div class="sub">blast list total</div>
    </div>
    <div class="sc sc-pro">
      <div class="lbl">Processed</div>
      <div class="num">${fn(o.processed)}</div>
      <div class="sub">Accepted by gateway</div>
    </div>
    <div class="sc sc-del">
      <div class="lbl">Delivered</div>
      <div class="num">${fn(o.delivered)}</div>
      <div class="sub">${pct(o.delivered, o.processed)} of processed</div>
    </div>
    <div class="sc sc-op">
      <div class="lbl">Opened</div>
      <div class="num">${fn(o.opened)}</div>
      <div class="sub">${pct(o.pureOpened, o.delivered)} pure rate${tailNote}</div>
    </div>
    <div class="sc sc-bou">
      <div class="lbl">Bounced</div>
      <div class="num">${fn(o.bounced)}</div>
      <div class="sub">${pct(o.bounced, o.processed)} of processed</div>
    </div>
    <div class="sc sc-drp">
      <div class="lbl">Dropped</div>
      <div class="num">${fn(o.dropped)}</div>
      <div class="sub">${pct(o.dropped, o.sent)} of sent</div>
    </div>`;

  const dates = Object.keys(State.analytics.base.byD || {}).sort();
  document.getElementById('qPills').innerHTML = `
    <div class="pill">📁 <strong>${State.files.blast.length}</strong> blast files</div>
    <div class="pill">💬 <strong>${State.files.replies.length}</strong> reply files</div>
    <div class="pill">📧 <strong>${fn(o.replyStats.total)}</strong> reply records</div>
    <div class="pill"> <strong>${dates[0] || '—'}</strong> → <strong>${dates[dates.length - 1] || '—'}</strong></div>
    <div class="pill">🔑 <strong>${State.data.master.length.toLocaleString()}</strong> unique message IDs</div>
    <div class="pill" title="CHCODEs with activity in this period">🆔 <strong>${fn(o.uniqueCH)}</strong> active CHCODEs <span style="opacity:0.6; font-weight:400">(of ${fn(o.totalCH)})</span></div>
    <div class="pill" style="border-style:dashed" title="Engagement hits from emails sent before the current blast period">👻 <strong>${fn(o.orphans)}</strong> Historical Orphans</div>`;
  document.getElementById('upSummary').style.display = 'block';
}
function rOverview() {
  const u = window.Utils || {};
  const fn = u.fn || (n => n?.toLocaleString() || '—');
  const pct = u.pct || ((n, d) => d ? (n / d * 100).toFixed(1) + '%' : '—');
  const esc = u.esc || (s => s || '');
  if (!State.analytics.current.overall || !State.analytics.current.byCH) return;
  const o = State.analytics.current.overall;
  const rs = o.replyStats || { total: 0, linked: 0, unique: 0 };

  // Advanced Insights Calculation
  const topEng = Object.values(State.analytics.current.byCH)
    .sort((a, b) => b.opened - a.opened)
    .slice(0, 5);

  const bestSbj = Object.values(State.analytics.current.byS || {})
    .filter(s => s.delivered > 50)
    .sort((a, b) => (b.opened / b.delivered) - (a.opened / a.delivered))[0];

  const peakDay = Object.values(State.analytics.current.byD || {})
    .sort((a, b) => b.opened - a.opened)[0];

  const tailNote = o.hasOrphans ? `<span style="opacity:0.5; font-size:10px; font-weight:400; display:block">incl. orphans: ${pct(o.opened, o.delivered)} total</span>` : '';

  // Suggestion #1: Deliverability Risk Calculation
  const negRate = o.processed ? ((o.bounced + o.spam) / o.processed * 100) : 0;
  // Color coding: <2% Green (co), 2-5% Amber (cp), >5% Red (cb)
  const negColor = negRate > 5 ? 'var(--cb)' : (negRate > 2 ? 'var(--cp)' : 'var(--co)');
  const spamWarn = (o.processed && (o.spam / o.processed * 100) > 0.1) ? '<span title="Spam rate above 0.1% threshold!" style="cursor:help; margin-left:4px">⚠️</span>' : '';

  document.getElementById('ovCont').innerHTML = `
    <div class="toolbar">
      <div>
        <h1 style="margin:0; letter-spacing:-1px">Operational Overview</h1>
        <p style="color:var(--text3); margin:4px 0 0; font-size:13px">Campaign performance analyzed at ${State.LAST_COMPUTED}</p>
      </div>
      <div style="display:flex; gap:10px">
        <div class="sc" style="padding:10px 20px; border-radius:12px; display:flex; align-items:center; gap:12px; border-color:var(--border)">
          <span style="font-size:20px">📂</span>
          <div style="line-height:1.2">
            <div class="lbl" style="margin:0; font-size:9px">Data Sources</div>
            <div style="font-weight:700; font-size:12px">${State.files.blast.length} Blast Files</div>
          </div>
        </div>
        <div class="sc" style="padding:10px 20px; border-radius:12px; display:flex; align-items:center; gap:12px; border-color:var(--border)">
          <span style="font-size:20px">🎨</span>
          <div style="line-height:1.2">
            <div class="lbl" style="margin:0; font-size:9px">Creatives</div>
            <div style="font-weight:700; font-size:12px">${Object.keys(State.analytics.current.byS).length} Subjects</div>
          </div>
        </div>
        <div class="sc" style="padding:10px 20px; border-radius:12px; display:flex; align-items:center; gap:12px">
          <span style="font-size:20px">🗓️</span>
          <div style="line-height:1.2"><div class="lbl" style="margin:0; font-size:9px">Campaign Period</div><div style="font-weight:700; font-size:12px">${Object.keys(State.analytics.current.byD).length} Days Active</div></div>
        </div>
      </div>
    </div>

    <div style="display:grid; grid-template-columns: repeat(6, 1fr); gap:15px; margin-bottom:40px">
      <div class="sc">
        <div class="lbl">Total Outbound</div>
        <div class="num">${fn(o.sent)}</div>
        <div class="sub">Total blast records</div>
      </div>
      <div class="sc">
        <div class="lbl">Inbox Reach</div>
        <div class="num" style="color:var(--cd)">${pct(o.delivered, o.processed)}</div>
        <div class="sub">${fn(o.delivered)} delivered</div>
      </div>
      <div class="sc">
        <div class="lbl">Engagement</div>
        <div class="num" style="color:var(--cp)">${pct(o.pureOpened, o.delivered)}</div>
        <div class="sub">${fn(o.opened)} unique opens ${tailNote}</div>
      </div>
      <div class="sc">
        <div class="lbl">Deliverability Risk</div>
        <div class="num" style="color:${negColor}">${pct(o.bounced + o.spam, o.processed)}</div>
        <div class="sub">${fn(o.bounced + o.spam)} negative signals ${spamWarn}</div>
      </div>
      <div class="sc">
        <div class="lbl">Engagement Depth</div>
        <div class="num" style="color:var(--cs)">${o.avgHits.toFixed(2)}x</div>
        <div class="sub">Avg. opens per user</div>
      </div>
      <div class="sc">
        <div class="lbl">Inbound Interest</div>
        <div class="num" style="color:var(--co)">${fn(rs.unique)}</div>
        <div class="sub">Unique client replies</div>
      </div>
    </div>

    <div class="sec-hd"><h2>Engagement Funnel</h2></div>
    <div class="tw"><table>
      <thead><tr><th>Pipeline Stage</th><th class="r">Count</th><th class="r">Target/Base</th><th class="r">Rate</th></tr></thead>
      <tbody>
        <tr><td><strong>1. Processed</strong> (Accepted by Gateway)</td><td class="r">${fn(o.processed)}</td><td class="r">${fn(o.sent)} Records</td><td class="r">${rBadge(o.processed, o.sent, 'del')}</td></tr>
        <tr><td><strong>2. Delivered</strong> (Inbox Placement)</td><td class="r">${fn(o.delivered)}</td><td class="r">${fn(o.processed)} Processed</td><td class="r">${rBadge(o.delivered, o.processed, 'del')}</td></tr>
        <tr><td><strong>3. Unique Opens</strong> (Human Interaction)</td><td class="r">${fn(o.opened)}</td><td class="r">${fn(o.delivered)} Delivered</td><td class="r">${rBadge(o.pureOpened, o.delivered, 'op')}</td></tr>
        <tr><td><strong>4. Inbound Replies</strong> (Campaign Response)</td><td class="r">${fn(rs.linked)}</td><td class="r">${fn(o.delivered)} Delivered</td><td class="r">${rBadge(rs.linked, o.delivered, 'op')}</td></tr>
        <tr><td><strong>5. Bounces & Spam</strong> (Negative Signals)</td><td class="r">${fn(o.bounced + o.spam)}</td><td class="r">${fn(o.processed)} Processed</td><td class="r">${rBadge(o.bounced + o.spam, o.processed, 'neg')}</td></tr>
      </tbody>
    </table></div>
    
    <div class="sec-hd" style="margin-top:40px"><h2>Unique Monthly Reach (Emails)</h2><span class="meta">Distinct individuals engaged per month</span></div>
    <div class="tw"><table>
      <thead>
        <tr>
          <th>Month</th>
          <th class="r">Unique Recipients</th>
          <th class="r">Unique Processed</th>
          <th class="r">Unique Delivered</th>
          <th class="r">Del%</th>
          <th class="r">Unique Opened</th>
          <th class="r">Open%</th>
        </tr>
      </thead>
      <tbody>
        ${Object.values(State.analytics.current.byM || {}).sort((a, b) => a.month.localeCompare(b.month)).map(m => `
          <tr>
            <td><strong>${esc(m.month)}</strong></td>
            <td class="r mono">${fn(m.uEmails?.size || 0)}</td>
            <td class="r mono">${fn(m.uProE?.size || 0)}</td>
            <td class="r mono">${fn(m.uDelE?.size || 0)}</td>
            <td class="r">${rRate(m.uDelE?.size || 0, m.uProE?.size || 0, 'del')}</td>
            <td class="r mono">${fn(m.uOpE?.size || 0)}</td>
            <td class="r">${rRate(m.uOpE?.size || 0, m.uDelE?.size || 0, 'op')}</td>
          </tr>
        `).join('')}
      </tbody>
    </table></div>

    <div class="sec-hd" style="margin-top:40px"><h2>Unique Monthly Reach (CHCODEs)</h2><span class="meta">Distinct accounts engaged per month</span></div>
    <div class="tw"><table>
      <thead>
        <tr>
          <th>Month</th>
          <th class="r">Unique CH CODEs</th>
          <th class="r">Unique Processed</th>
          <th class="r">Unique Delivered</th>
          <th class="r">Del%</th>
          <th class="r">Unique Opened</th>
          <th class="r">Open%</th>
        </tr>
      </thead>
      <tbody>
        ${Object.values(State.analytics.current.byM || {}).sort((a, b) => a.month.localeCompare(b.month)).map(m => `
          <tr>
            <td><strong>${esc(m.month)}</strong></td>
            <td class="r mono">${fn(m.uCHs?.size || 0)}</td>
            <td class="r mono">${fn(m.uProC?.size || 0)}</td>
            <td class="r mono">${fn(m.uDelC?.size || 0)}</td>
            <td class="r">${rRate(m.uDelC?.size || 0, m.uProC?.size || 0, 'del')}</td>
            <td class="r mono">${fn(m.uOpC?.size || 0)}</td>
            <td class="r">${rRate(m.uOpC?.size || 0, m.uDelC?.size || 0, 'op')}</td>
          </tr>
        `).join('')}
      </tbody>
    </table></div>

    <div style="display:grid; grid-template-columns: 1.2fr 1.2fr 1fr; gap:25px; margin-top:40px">
      <div>
        <div class="sec-hd"><h2>Top Performing Accounts</h2></div>
        <div class="tw"><table>
          <thead><tr><th>Account</th><th class="r">Opens</th><th class="r">Rate</th></tr></thead>
          <tbody>${topEng.map(c => `
            <tr>
              <td>
                <span class="link-cell" data-filter-journey="${esc(c.chcode)}">
                  <strong>${esc(c.chcode)}</strong><br><span style="font-size:10px; color:var(--text3); display:block; max-width:120px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap">${esc(c.name)}</span>
                </span>
              </td>
              <td class="r">${fn(c.opened)}</td><td class="r">${rBadge(c.engagement, 100, 'op')}</td>
            </tr>`).join('')}
          </tbody>
        </table></div>
      </div>

      <div>
        <div class="sec-hd"><h2>Strategic Winning Content</h2></div>
        <div class="sc" style="height: calc(100% - 30px); display: flex; flex-direction: column; justify-content: center;">
          <div class="lbl">Top Subject Line</div>
          <div style="font-weight:700; font-size:14px; margin:10px 0; color:var(--text1); line-height:1.4">${bestSbj ? esc(bestSbj.subject) : 'No high-volume winners'}</div>
          <div style="display:flex; justify-content:space-between; align-items:flex-end">
            <div>
              <div class="num" style="font-size:20px; color:var(--cp)">${bestSbj ? pct(bestSbj.opened, bestSbj.delivered) : '0%'}</div>
              <div class="sub">Open Rate</div>
            </div>
            <div style="text-align:right">
               <div class="num" style="font-size:20px">${bestSbj ? fn(bestSbj.delivered) : 0}</div>
               <div class="sub">Delivered</div>
            </div>
          </div>
          
          <div style="margin-top:20px; padding-top:15px; border-top:1px solid var(--border)">
             <div class="lbl">Peak Engagement Period</div>
             <div style="font-weight:700; color:var(--text1)">${peakDay ? peakDay.date : '—'}</div>
             <div class="sub">${peakDay ? fn(peakDay.opened) : 0} unique opens on this day</div>
          </div>
        </div>
      </div>

      <div class="sc" style="display:flex; flex-direction:column; justify-content:center; text-align:center">
        <div class="lbl">Initial Momentum</div>
        <div class="num" style="color:var(--co); margin:10px 0">${o.momentum.toFixed(1)}%</div>
        <div class="sub">Opened within 24 hours</div>
        <div style="margin-top:20px; height:2px; background:var(--border)"></div>
        <div class="num" style="font-size:24px; margin-top:15px">${o.avgHits.toFixed(1)}</div>
        <div class="lbl" style="margin:0">Opens per message</div>
      </div>
    </div>
    `;
}
function rBySubject() {
  const { esc } = window.Utils || {};
  const cont = document.getElementById('bsCont');
  if (!cont || !State.analytics.current.byS) return;

  if (cont.querySelector('table')) {
    const srch = document.getElementById('sbjSrch');
    if (srch) srch.value = State.subjects.search;
    sbjApply();
    return;
  }

  const months = Object.keys(State.analytics.current.byM || {}).sort().reverse();

  cont.innerHTML = `
    <div class="toolbar">
      <h2>Performance by Subject Line</h2>
      <div style="display:flex;gap:10px;align-items:center">
        <div class="hdr-pill" style="border:1px solid var(--border); border-radius:7px; padding:4px 10px; background:var(--surface2)">
          <label style="display:flex; align-items:center; gap:6px; cursor:pointer; font-size:11px; font-weight:700; color:var(--text2)">
            <input type="checkbox" ${State.subjects.grouping ? 'checked' : ''} onchange="State.subjects.grouping=this.checked; computeAN(); rBySubject(); if(State.RENDERED.performance) rByDay();"> 
            Group Templates
          </label>
        </div>
        <select class="flt" id="sbjMonthSel" onchange="State.subjects.monthFilter=this.value;sbjApply()">
          <option value="ALL" ${State.subjects.monthFilter === 'ALL' ? 'selected' : ''}>All Time</option>
          ${months.map(m => `<option value="${m}" ${State.subjects.monthFilter === m ? 'selected' : ''}>${m}</option>`).join('')}
        </select>
        <select class="flt" id="sbjSortSel" onchange="State.subjects.sort=this.value;sbjApply()">
          <option value="vol" ${State.subjects.sort === 'vol' ? 'selected' : ''}>Sort by Volume</option>
          <option value="open" ${State.subjects.sort === 'open' ? 'selected' : ''}>Sort by Open Rate</option>
          <option value="del" ${State.subjects.sort === 'del' ? 'selected' : ''}>Sort by Delivery Rate</option>
          <option value="abc" ${State.subjects.sort === 'abc' ? 'selected' : ''}>Sort by Subject</option>
        </select>
        <div class="srch-wrap">
          <input class="srch" id="sbjSrch" autocomplete="off" spellcheck="false" placeholder="Search subjects..." value="${esc(State.subjects.search)}" oninput="sbjApplyDebounce()">
          <button class="srch-clr" title="Clear search" onclick="const i=this.previousElementSibling;i.value='';i.focus();sbjApply();">✕</button>
        </div>
      </div>
    </div>
    <div class="tw"><table><thead><tr><th>Subject</th>${sHdr()}</tr></thead><tbody id="sbjBody"></tbody></table></div>
    <div class="pag" id="sbjPag"></div>`;
  sbjApply();
}

function sbjApplyDebounce() {
  clearTimeout(State.subjects.debounce);
  State.subjects.debounce = setTimeout(sbjApply, 200);
}

function sbjApply() {
  const { esc } = window.Utils || {};
  const q = (document.getElementById('sbjSrch')?.value || '').toLowerCase();
  const mFlt = State.subjects.monthFilter || 'ALL';
  State.subjects.search = q;

  let source = State.analytics.current.byS;

  // If a month filter is active, we aggregate from the Day-Subject breakdown
  if (mFlt !== 'ALL') {
    const agg = {};
    Object.values(State.analytics.current.byDS || {}).forEach(ds => {
      if (ds.date.startsWith(mFlt)) {
        if (!agg[ds.subject]) {
          agg[ds.subject] = { subject: ds.subject, sent: 0, processed: 0, delivered: 0, opened: 0, bounced: 0, dropped: 0, spam: 0 };
        }
        const s = agg[ds.subject];
        s.sent += ds.sent;
        s.processed += ds.processed;
        s.delivered += ds.delivered;
        s.opened += ds.opened;
        s.bounced += ds.bounced;
        s.dropped += ds.dropped;
        s.spam += ds.spam;
      }
    });
    source = agg;
  }

  let subs = Object.values(source).filter(s => (s.subject || '(no subject)').toLowerCase().includes(q));

  if (State.subjects.sort === 'vol') subs.sort((a, b) => b.sent - a.sent);
  else if (State.subjects.sort === 'open') subs.sort((a, b) => (b.opened / b.delivered || 0) - (a.opened / a.delivered || 0));
  else if (State.subjects.sort === 'del') subs.sort((a, b) => (b.delivered / b.processed || 0) - (a.delivered / a.processed || 0));
  else if (State.subjects.sort === 'abc') subs.sort((a, b) => {
    const sa = (a.subject || '').toLowerCase();
    const sb = (b.subject || '').toLowerCase();
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  });

  const tot = subs.length;
  const pages = Math.max(1, Math.ceil(tot / State.PAGE_SIZE));
  if (State.subjects.page > pages) State.subjects.page = pages;

  const st = (State.subjects.page - 1) * State.PAGE_SIZE;
  const sl = subs.slice(st, st + State.PAGE_SIZE);

  let h = sl.map(s => `<tr class="hover-row"><td style="max-width:400px; white-space:normal; padding:12px 8px"><span class="link-cell" style="font-weight:600" data-filter-journey="${esc(s.subject)}">${esc(s.subject)}</span></td>${sRow(s, false)}</tr>`).join('');

  if (subs.length) {
    const t = { sent: 0, processed: 0, delivered: 0, opened: 0, bounced: 0, dropped: 0, spam: 0 };
    subs.forEach(s => {
      t.sent += (s.sent || 0); t.processed += (s.processed || 0); t.delivered += (s.delivered || 0);
      t.opened += s.opened; t.bounced += s.bounced; t.dropped += s.dropped;
      t.spam += s.spam;
    });
    h += `<tr class="grand"><td>TOTALS (${subs.length} subjects)</td>${sRow(t, true)}</tr>`;
  }

  document.getElementById('sbjBody').innerHTML = h;
  document.getElementById('sbjPag').innerHTML = renderPagination(State.subjects.page, tot, State.PAGE_SIZE, 'sbjGo');
}

function sbjGo(p) {
  State.subjects.page = p;
  sbjApply();
}
function rByDay() {
  const u = window.Utils || {}, esc = u.esc || (s => s || '');
  const dSort = State.perfDay.sort, sSort = State.perfDay.subSort;
  const days = Object.values(State.analytics.current.byD || {});
  const byDS = State.analytics.current.byDS || {};

  // Efficiency: Pre-group subjects by date to avoid O(N*M) lookups inside the loop
  const grouped = {};
  Object.values(byDS).forEach(r => {
    if (!grouped[r.date]) grouped[r.date] = [];
    grouped[r.date].push(r);
  });

  // Main Table Sorting (Robust comparison handling rates and volumes)
  days.sort((a, b) => {
    if (dSort.f === 'date') return a.date.localeCompare(b.date) * (dSort.d || 1);
    if (dSort.f === 'open') {
      const ra = a.delivered ? (a.opened / a.delivered) : 0;
      const rb = b.delivered ? (b.opened / b.delivered) : 0;
      return (rb - ra) * (dSort.d || 1);
    }
    return ((b[dSort.f] || 0) - (a[dSort.f] || 0)) * (dSort.d || 1);
  });

  const o = State.analytics.current.overall;
  let h = `
    <div class="sec-hd">
      <h2>Performance by Day <span class="meta">(Click rows to expand subjects)</span></h2>
      <div class="hdr-r">
        <span class="meta" style="margin-right:5px">Nested Sort:</span>
        <select class="flt" style="margin-right:15px" onchange="State.perfDay.subSort.f=this.value; rByDay()">
          <option value="processed" ${State.perfDay.subSort.f === 'processed' ? 'selected' : ''}>Volume</option>
          <option value="subject" ${State.perfDay.subSort.f === 'subject' ? 'selected' : ''}>Subject (ABC)</option>
          <option value="open" ${State.perfDay.subSort.f === 'open' ? 'selected' : ''}>Open Rate</option>
        </select>
        <select class="flt" onchange="State.perfDay.sort.f=this.value; rByDay()">
          <option value="date" ${dSort.f === 'date' ? 'selected' : ''}>Sort by Date</option>
          <option value="sent" ${dSort.f === 'sent' ? 'selected' : ''}>Sort by Sent</option>
          <option value="processed" ${dSort.f === 'processed' ? 'selected' : ''}>Sort by Processed</option>
          <option value="opened" ${dSort.f === 'opened' ? 'selected' : ''}>Sort by Opened</option>
          <option value="open" ${dSort.f === 'open' ? 'selected' : ''}>Sort by Open Rate</option>
        </select>
        <button class="flt" onclick="toggleAll('bdCont', false)">📂 Expand All</button>
        <button class="flt" onclick="toggleAll('bdCont', true)">📁 Collapse All</button>
      </div>
    </div>
    <div class="tw" style="margin-bottom:20px">
      <table>
        <thead><tr><th>Date</th>${sHdr()}</tr></thead>
        <tbody id="dayMasterBody"></tbody>
      </table>
    </div>`;

  const body = [];
  days.forEach(day => {
    const sRows = grouped[day.date] || [];
    sRows.sort((a, b) => {
      if (sSort.f === 'subject') return (a.subject || '').localeCompare(b.subject || '');
      if (sSort.f === 'open') {
        const ra = a.delivered ? (a.opened / a.delivered) : 0;
        const rb = b.delivered ? (b.opened / b.delivered) : 0;
        return rb - ra;
      }
      return (b[sSort.f] || 0) - (a[sSort.f] || 0);
    });

    // Parent Row
    body.push(`
      <tr class="hover-row" onclick="if(event.target.closest('.link-cell')) return; this.classList.toggle('expanded'); this.nextElementSibling.classList.toggle('hidden')"> 
        <td class="mono" title="Click row to expand subjects"> 
          <span class="chevron" style="pointer-events:none">▶</span>
          <span class="link-cell" data-filter-journey="${esc(day.date)}" title="Click to filter journey">
            <strong>${esc(day.date)}</strong>
            <span style="color:var(--text3); font-weight:400">(${esc(Utils.getDayName(day.date))})</span>
          </span>
        </td>
        ${sRow(day, true)}
      </tr>
      <tr class="detail-row hidden">
        <td colspan="10" style="padding:0; background:var(--surface2)">
          <div style="padding:12px 20px; border-bottom:1px solid var(--border)">
             <table class="sub-table" style="background:var(--surface); border:1px solid var(--border); border-radius:8px">
               <thead><tr><th>Subject Line</th>${sHdr()}</tr></thead>
               <tbody>
                 ${sRows.map(s => {
      const tag = s.cat ? `<span style="font-size:9px; background:var(--surface2); color:var(--text3); padding:1px 5px; border-radius:4px; margin-left:8px; border:1px solid var(--border); vertical-align:middle; white-space:nowrap">${s.cat}</span>` : '';
      return `<tr class="hover-row">
                     <td style="max-width:400px; white-space:normal">
                       <span class="link-cell" style="font-weight:500" data-filter-journey="${esc(s.subject)}">${esc(s.subject)}</span>${tag}
                     </td>
                     ${sRow(s, false)}
                   </tr>`}).join('')}
               </tbody>
             </table>
          </div>
        </td>
      </tr>`);
  });

  body.push(`<tr class="grand"><td>CAMPAIGN OVERALL</td>${sRow(o, true)}</tr>`);

  document.getElementById('bdCont').innerHTML = h;
  const bodyEl = document.getElementById('dayMasterBody');
  if (bodyEl) bodyEl.innerHTML = body.join('');
}
function rByWeek() {
  const { esc, fmtWeek, weekOf } = window.Utils || {};
  const weeks = Object.values(State.analytics.current.byW).sort((a, b) => a.week.localeCompare(b.week));
  const o = State.analytics.current.overall, byD = State.analytics.current.byD;
  let h = `
    <div class="sec-hd">
      <h2>Performance by Week</h2>
      <div class="hdr-r">
        <button class="flt" onclick="toggleAll('bwCont', false)">Expand All</button>
        <button class="flt" onclick="toggleAll('bwCont', true)">Collapse All</button>
      </div>
    </div>
    <div class="tw">
      <table>
        <thead><tr><th>Week</th>${sHdr()}</tr></thead>
        <tbody>
          ${weeks.map(r => `
            <tr>
              <td><strong>${esc(fmtWeek(r.week))}</strong></td>
              ${sRow(r, false)}
            </tr>`).join('')}
          <tr class="grand"><td>OVERALL</td>${sRow(o, true)}</tr>
        </tbody>
      </table>
    </div>
    <div class="sec-hd"><h2>Weekly Day Breakdown</h2></div>`;

  for (const wk of weeks) {
    const dRows = Object.values(byD).filter(r => weekOf(r.date) === wk.week).sort((a, b) => a.date.localeCompare(b.date));
    if (dRows.length) h += wkCard(wk, dRows);
  }
  document.getElementById('bwCont').innerHTML = h;
}

function rSubjectInsights() {
  const cont = document.getElementById('siCont');
  if (!cont) return;

  // Visibility/Persistance Guard
  if (cont.querySelector('#siCharts')) {
    if (typeof rSubjectInsightsCharts === 'function') rSubjectInsightsCharts();
    return;
  }

  cont.innerHTML = `
    <div class="toolbar">
      <div>
        <h2 style="margin:0">Subject Intelligence</h2>
        <p class="meta" style="margin:4px 0 0">Analyzing content effectiveness and engagement fatigue</p>
      </div>
      <div class="hdr-r" style="position:relative">
        <div id="siDropdown" class="flt" style="width:300px; padding:6px 12px; background:var(--surface); border:1px solid var(--border); border-radius:8px; cursor:pointer; display:flex; justify-content:space-between; align-items:center" onclick="siToggleDropdown(event)">
          <span id="siDropdownLabel" style="font-size:12px; font-weight:600; color:var(--text2)">Select subjects...</span>
          <span style="font-size:10px; opacity:0.5">▼</span>
        </div>
        <div id="siDropdownContent" style="display:none; position:absolute; top:40px; right:0; width:350px; background:var(--surface); border:1px solid var(--border); border-radius:10px; box-shadow:0 10px 25px rgba(0,0,0,0.2); z-index:100; padding:12px">
          <div style="display:flex; gap:8px; margin-bottom:10px">
            <input type="text" class="flt" id="siSbjSearch" placeholder="Filter subjects..." style="flex:1; font-size:11px" oninput="siFilterChooser()" onclick="event.stopPropagation()">
            <button class="flt" style="font-size:10px" onclick="event.stopPropagation(); siToggleAllChooser(false)">Clear</button>
            <button class="flt" style="font-size:10px" onclick="event.stopPropagation(); siResetToTop5()">Top 5</button>
          </div>
          <div id="siSbjList" style="max-height:200px; overflow-y:auto; display:flex; flex-direction:column; gap:2px">
            <!-- Items populated dynamically -->
          </div>
          <div id="siEmptySearch" style="display:none; padding:20px; text-align:center; color:var(--text3); font-size:11px">No matching subjects found</div>
          <div style="margin-top:12px; padding-top:10px; border-top:1px solid var(--border); display:flex; justify-content:flex-end">
            <button class="flt active" style="width:100%; justify-content:center" onclick="siApplySelection(event)">Apply Selection</button>
          </div>
        </div>
      </div>
    </div>
    <div id="siCharts" class="charts-grid">
      <div class="chart-card">
        <h3>Month-to-Date (MTD) Comparison</h3>
        <div class="chart-container"><canvas id="siMtdChart"></canvas></div>
      </div>
      <div class="chart-card">
        <h3>Effectiveness Matrix (Volume vs. Rate)</h3>
        <div class="chart-container"><canvas id="siScatterChart"></canvas></div>
      </div>
      <div class="chart-card" style="grid-column: 1 / -1">
        <h3>Daily Open Rate Fluctuation (Selected Subjects)</h3>
        <div class="chart-container"><canvas id="siDailyTrendChart"></canvas></div>
      </div>
      <div class="chart-card" style="grid-column: 1 / -1">
        <h3>Subject Performance Velocity (3-Month Trend)</h3>
        <div class="chart-container"><canvas id="siTrendChart"></canvas></div>
      </div>
      <div class="chart-card">
        <h3>Engagement Decay (Top Negative Deltas)</h3>
        <div id="siDecayList"></div>
      </div>
    </div>`;
}