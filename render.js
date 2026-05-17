// ── FORMATTING ──
function pct(n,d){return!d?'—':(n/d*100).toFixed(1)+'%';}
function fn(n){return n==null?'—':Number(n).toLocaleString();}
function tsCell(v){return v?`<span style="color:var(--text2);font-family:'DM Mono',monospace;font-size:10px">${v}</span>`:'<span style="color:var(--text3)">—</span>';}
function rBadge(n,d,t){ if(!d)return'—'; const p=n/d*100; let c='rt-md'; if(t==='pro'||t==='del')c=p>=96?'rt-hi':'rt-lo'; else if(t==='op')c=p>=40?'rt-hi':p>=20?'rt-warn':'rt-lo'; else if(t==='neg')c=p>5?'rt-lo':p>2?'rt-md':'rt-hi'; return `<span class="rt ${c}">${p.toFixed(1)}%</span>`;}
function sHdr(){return`<th class="r">Sent</th><th class="r">Processed</th><th class="r">Proc%</th><th class="r">Delivered</th><th class="r">Del%</th><th class="r">Opened</th><th class="r">Open%</th><th class="r">Bounced</th><th class="r">Dropped</th><th class="r">Spam</th>`;}
function sRow(o,b){ const s=b?'font-weight:700':''; return`<td class="r" style="${s}">${fn(o.sent)}</td><td class="r" style="${s}">${fn(o.processed)}</td><td class="r">${rBadge(o.processed,o.sent,'pro')}</td><td class="r" style="${s}">${fn(o.delivered)}</td><td class="r">${rBadge(o.delivered,o.processed,'del')}</td><td class="r" style="${s}">${fn(o.opened)}</td><td class="r">${rBadge(o.opened,o.delivered,'op')}</td><td class="r" style="color:var(--cb)">${fn(o.bounced)}</td><td class="r" style="color:var(--cdr)">${fn(o.dropped)}</td><td class="r" style="color:var(--cs)">${fn(o.spam)}</td>`;}

// ── TABLES ──
let S_SORT = 'vol';

function rUploadSummary(){
  const o=AN.overall;
  document.getElementById('qStats').innerHTML=`
    <div class="sc sc-sent"><div class="lbl">Sent</div><div class="num">${fn(o.sent)}</div><div class="sub">blast list total</div></div>
    <div class="sc sc-pro"><div class="lbl">Processed</div><div class="num">${fn(o.processed)}</div><div class="sub">${pct(o.processed,o.sent)} of sent</div></div>
    <div class="sc sc-del"><div class="lbl">Delivered</div><div class="num">${fn(o.delivered)}</div><div class="sub">${pct(o.delivered,o.processed)} of processed</div></div>
    <div class="sc sc-op"><div class="lbl">Opened</div><div class="num">${fn(o.opened)}</div><div class="sub">${pct(o.opened,o.delivered)} of delivered</div></div>
    <div class="sc sc-bou"><div class="lbl">Bounced</div><div class="num">${fn(o.bounced)}</div><div class="sub">${pct(o.bounced,o.processed)} of processed</div></div>
    <div class="sc sc-drp"><div class="lbl">Dropped</div><div class="num">${fn(o.dropped)}</div><div class="sub">${pct(o.dropped,o.sent)} of sent</div></div>`;
  
  const dates=BF.map(f=>parseFN(f.name)).filter(Boolean).sort();
  document.getElementById('qPills').innerHTML=`
    <div class="pill">📁 <strong>${BF.length}</strong> blast files</div>
    <div class="pill">📅 <strong>${dates[0]||'—'}</strong> → <strong>${dates[dates.length-1]||'—'}</strong></div>
    <div class="pill">🔑 <strong>${MD.length.toLocaleString()}</strong> unique message IDs</div>
    <div class="pill">🆔 <strong>${fn(o.uniqueCH)}</strong> unique CH Codes</div>
    <div class="pill">⚠️ <strong>${fn(o.ambiguous)}</strong> ambiguous matches</div>
    <div class="pill">👻 <strong>${fn(o.orphans)}</strong> orphan IDs</div>`;
  document.getElementById('upSummary').style.display='block';
}
function rOverview(){
  const o=AN.overall;
  document.getElementById('ovCont').innerHTML=`
    <div class="sec-hd"><h2>Overall Performance</h2><span class="meta">All blasts combined</span></div>
    <div class="stat-row">
      <div class="sc sc-sent"><div class="lbl">Total Sent</div><div class="num">${fn(o.sent)}</div><div class="sub">blast list rows</div></div>
      <div class="sc sc-pro"><div class="lbl">Processed</div><div class="num">${fn(o.processed)}</div><div class="sub">${pct(o.processed,o.sent)} process rate</div></div>
      <div class="sc sc-del"><div class="lbl">Delivered</div><div class="num">${fn(o.delivered)}</div><div class="sub">${pct(o.delivered,o.processed)} delivery rate</div></div>
      <div class="sc sc-op"><div class="lbl">Opened</div><div class="num">${fn(o.opened)}</div><div class="sub">${pct(o.opened,o.delivered)} open rate</div></div>
      <div class="sc sc-bou"><div class="lbl">Bounced</div><div class="num">${fn(o.bounced)}</div><div class="sub">${pct(o.bounced,o.processed)} bounce rate</div></div>
      <div class="sc sc-drp"><div class="lbl">Dropped</div><div class="num">${fn(o.dropped)}</div><div class="sub">${pct(o.dropped,o.sent)} drop rate</div></div>
    </div>
    <div class="pills">
      <div class="pill">🔑 <strong>${MD.length.toLocaleString()}</strong> unique message IDs</div>
      <div class="pill">🆔 <strong>${fn(o.uniqueCH)}</strong> unique CH Codes</div>
      <div class="pill">📧 <strong>${[...new Set(MD.map(r=>r.email))].length.toLocaleString()}</strong> unique emails</div>
      <div class="pill">📋 <strong>${Object.keys(AN.byS).length}</strong> unique subjects</div>
      <div class="pill">🗓️ <strong>${Object.keys(AN.byD).length}</strong> blast days</div>
      <div class="pill">⚠️ Spam: <strong>${fn(o.spam)}</strong></div>
    </div>
    <div class="tw"><table>
      <thead><tr><th>Metric</th><th class="r">Count</th><th class="r">Denominator</th><th class="r">Rate</th></tr></thead>
      <tbody>
        <tr><td><strong>Processed</strong></td><td class="r">${fn(o.processed)}</td><td class="r">${fn(o.sent)} sent</td><td class="r">${rBadge(o.processed,o.sent,'pro')}</td></tr>
        <tr><td><strong>Delivered</strong></td><td class="r">${fn(o.delivered)}</td><td class="r">${fn(o.processed)} processed</td><td class="r">${rBadge(o.delivered,o.processed,'del')}</td></tr>
        <tr><td><strong>Opened</strong></td><td class="r">${fn(o.opened)}</td><td class="r">${fn(o.delivered)} delivered</td><td class="r">${rBadge(o.opened,o.delivered,'op')}</td></tr>
        <tr><td><strong>Bounced</strong></td><td class="r">${fn(o.bounced)}</td><td class="r">${fn(o.processed)} processed</td><td class="r">${rBadge(o.bounced,o.processed,'neg')}</td></tr>
        <tr><td><strong>Dropped</strong></td><td class="r">${fn(o.dropped)}</td><td class="r">${fn(o.sent)} sent</td><td class="r">${rBadge(o.dropped,o.sent,'neg')}</td></tr>
      </tbody>
    </table></div>`;
}
function rBySubject(){
  document.getElementById('bsCont').innerHTML=`<div class="toolbar"><h2>Performance by Subject Line</h2><div style="display:flex;gap:10px;align-items:center"><select class="flt" onchange="S_SORT=this.value;sbjApply()"><option value="vol">Sort by Volume</option><option value="open">Sort by Open Rate</option><option value="del">Sort by Delivery Rate</option><option value="abc">Sort by Subject</option></select><input class="srch" id="sbjSrch" placeholder="Filter subjects..." oninput="sbjApply()"></div></div><div class="tw"><table><thead><tr><th>Subject</th>${sHdr()}</tr></thead><tbody id="sbjBody"></tbody></table></div>`;
  sbjApply();
}
function sbjApply(){
  const q = (document.getElementById('sbjSrch')?.value||'').toLowerCase();
  let subs = Object.values(AN.byS).filter(s=>s.subject.toLowerCase().includes(q));
  
  if (S_SORT === 'vol') subs.sort((a,b) => b.sent - a.sent);
  else if (S_SORT === 'open') subs.sort((a,b) => (b.opened/b.delivered || 0) - (a.opened/a.delivered || 0));
  else if (S_SORT === 'del') subs.sort((a,b) => (b.delivered/b.processed || 0) - (a.delivered/a.processed || 0));
  else if (S_SORT === 'abc') subs.sort((a,b) => a.subject.localeCompare(b.subject));

  document.getElementById('sbjBody').innerHTML = subs.map(s=>`<tr><td class="link-cell" style="max-width:400px; white-space:normal; font-weight:600" onclick="filterJourney('${s.subject.replace(/'/g,"\\'")}')">${s.subject}</td>${sRow(s,false)}</tr>`).join('');
}
function rByDay(){
  const days=Object.values(AN.byD).sort((a,b)=>a.date.localeCompare(b.date));
  const o=AN.overall,byDS=AN.byDS;
  let h=`<div class="sec-hd"><h2>Performance by Day</h2><div class="hdr-r"><button class="flt" onclick="toggleAll('bdCont', false)">Expand All</button><button class="flt" onclick="toggleAll('bdCont', true)">Collapse All</button></div></div><div class="tw"><table><thead><tr><th>Date</th>${sHdr()}</tr></thead><tbody>${days.map(r=>`<tr><td class="mono link-cell" onclick="filterJourney('${r.date}')"><strong>${r.date}</strong> <span style="color:var(--text2);font-weight:400">(${getDayName(r.date)})</span></td>${sRow(r,false)}</tr>`).join('')}<tr class="grand"><td>OVERALL</td>${sRow(o,true)}</tr></tbody></table></div><div class="sec-hd"><h2>Daily Subject Breakdown</h2></div>`;
  for(const day of days){
    const sRows=Object.values(byDS).filter(r=>r.date===day.date).sort((a,b)=>b.processed-a.processed);
    if(!sRows.length)continue;
    h+=`<div class="day-card"><div class="day-card-hd" onclick="toggleCollapse(this)"><span class="dt">${day.date} (${getDayName(day.date)})</span><span class="info">${sRows.length} subjects · ${fn(day.sent)} sent</span></div><table><thead><tr><th>Subject</th>${sHdr()}</tr></thead><tbody>${sRows.map(r=>`<tr><td style="max-width:320px;overflow:hidden;text-overflow:ellipsis" title="${r.subject}">${r.subject}</td>${sRow(r,false)}</tr>`).join('')}<tr class="sub-tot"><td>Day Total</td>${sRow(day,true)}</tr></tbody></table></div>`;
  }
  document.getElementById('bdCont').innerHTML=h;
}
function rByWeek(){
  const weeks=Object.values(AN.byW).sort((a,b)=>a.week.localeCompare(b.week));
  const o=AN.overall,byD=AN.byD;
  let h=`<div class="sec-hd"><h2>Performance by Week</h2><div class="hdr-r"><button class="flt" onclick="toggleAll('bwCont', false)">Expand All</button><button class="flt" onclick="toggleAll('bwCont', true)">Collapse All</button></div></div><div class="tw"><table><thead><tr><th>Week</th>${sHdr()}</tr></thead><tbody>${weeks.map(r=>`<tr><td><strong>${r.week}</strong></td>${sRow(r,false)}</tr>`).join('')}<tr class="grand"><td>OVERALL</td>${sRow(o,true)}</tr></tbody></table></div><div class="sec-hd"><h2>Weekly Day Breakdown</h2></div>`;
  for(const wk of weeks){
    const dRows=Object.values(byD).filter(r=>weekOf(r.date)===wk.week).sort((a,b)=>a.date.localeCompare(b.date));
    h+=`<div class="wk-card"><div class="wk-card-hd" onclick="toggleCollapse(this)"><span class="wt">${wk.week}</span><span class="wi">${dRows.length} days</span></div><table><thead><tr><th>Date</th>${sHdr()}</tr></thead><tbody>${dRows.map(r=>`<tr><td class="mono">${r.date}</td>${sRow(r,false)}</tr>`).join('')}<tr class="sub-tot"><td>Week Total</td>${sRow(wk,true)}</tr></tbody></table></div>`;
  }
  document.getElementById('bwCont').innerHTML=h;
}