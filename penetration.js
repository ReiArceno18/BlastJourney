function rAccountPenetration() {
  const u = window.Utils || {};
  const fn = u.fn || (n => n?.toLocaleString() || '—');
  const pct = u.pct || ((n, d) => d ? (n/d*100).toFixed(1)+'%' : '—');
  const esc = u.esc || (s => s || '');
  const cont = document.getElementById('apCont');
  const an = State.analytics.current;
  if (!cont || !an.byCH) return;
  
  if (cont.querySelector('table')) { apApply(); return; }

  State.ap.filtered = Object.values(an.byCH);
  State.ap.page = 1;
  const o = an.overall;
  const inventory = Object.values(an.byCH).filter(c => c.isInventory);
  const blastReached = inventory.filter(c => c.sent > 0).length;
  const bcrmMatched = inventory.filter(c => c.bcStatus).length;
  const noEffort = inventory.filter(c => c.sent === 0 && !c.bcStatus).length;

  cont.innerHTML = `<div class="sec-hd"><h2>Account Penetration Analysis</h2><span class="meta">Full-Funnel Alignment</span></div>
    <div class="stat-row">
      <div class="sc sc-sent"><div class="lbl">Total Database</div><div class="num">${fn(o.totalCH)}</div><div class="sub">100% Inventory</div></div>
      <div class="sc sc-pro"><div class="lbl">Blast Reached</div><div class="num">${fn(blastReached)}</div><div class="sub">${pct(blastReached, o.totalCH)} Penetration</div></div>
      <div class="sc sc-del"><div class="lbl">BCRM Matched</div><div class="num">${fn(bcrmMatched)}</div><div class="sub">${pct(bcrmMatched, o.totalCH)} Agent Touch</div></div>
      <div class="sc sc-bou" style="border-color:var(--accent)"><div class="lbl">No Efforts</div><div class="num" style="color:var(--accent)">${fn(noEffort)}</div><div class="sub" style="color:var(--accent); font-weight:700">${pct(noEffort, o.totalCH)} Unworked Gap</div></div>
    </div>
    <div class="toolbar">
      <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center">
        <div><div id="apFilterHint" style="font-size:11px; color:var(--co); font-weight:600; margin-bottom:4px; display:none"></div>
        <div class="srch-wrap" style="width:250px">
          <input class="srch" style="width:100%" id="apSrch" autocomplete="off" spellcheck="false" placeholder="Search CHCODE or Name..." value="${esc(State.ap.search)}" oninput="apApplyDebounce()">
          <button class="srch-clr" title="Clear search" onclick="const i=this.previousElementSibling;i.value='';i.focus();State.ap.page=1;apApply();">✕</button>
        </div>
        <select class="flt" id="apFltStatus" onchange="apApply()">
          <option value="ALL">All Accounts</option>
          <option value="WORKED">Worked (Blast or BCRM)</option>
          <option value="UNWORKED">Not Worked (Zero Effort)</option>
          <option value="BCRM_ONLY">BCRM Effort Only</option>
        </select>
        <button class="flt" style="background:var(--surface);border-color:var(--accent);color:var(--accent)" onclick="dlPenetration()">📥 Export Penetration</button>
        <div class="filters" style="margin-left:10px">
          <button class="flt ${State.ap.mode==='detailed'?'active':''}" onclick="State.ap.mode='detailed'; this.parentElement.querySelectorAll('.flt').forEach(b=>b.classList.remove('active')); this.classList.add('active'); apRender()">Timeline View</button>
          <button class="flt ${State.ap.mode==='summary'?'active':''}" onclick="State.ap.mode='summary'; this.parentElement.querySelectorAll('.flt').forEach(b=>b.classList.remove('active')); this.classList.add('active'); apRender()">Summary View</button>
        </div>
        <span id="apCnt" style="color:var(--text2);font-weight:700;font-size:11px;margin-left:5px"></span>
        </div>
    </div>
    <div class="tw">
      <table>
        <thead></thead>
        <tbody id="apBody"></tbody>
      </table>
    </div>
    <div class="pag" id="apPag"></div>`;
  apApply();
}

function apApplyDebounce() {
  clearTimeout(State.ap.debounce);
  State.ap.debounce = setTimeout(apApply, 200);
}

function apSort(f) {
  if (State.ap.sort.f === f) State.ap.sort.d *= -1;
  else { State.ap.sort.f = f; State.ap.sort.d = 1; }
  apApply();
}

function apApply() {
  const { esc } = window.Utils || {};
  const q = (document.getElementById('apSrch')?.value || '').trim().toLowerCase();
  State.ap.search = q;
  const fStatus = document.getElementById('apFltStatus')?.value || 'ALL';
  State.ap.status = fStatus;

  const an = State.analytics.current;
  State.ap.filtered = Object.values(an.byCH).filter(r => {
    if (!r.isInventory) return false; // Strictly Database-anchored view
    const mq = !q || 
               (r.chcode || '').toLowerCase().includes(q) || 
               (r.name || '').toLowerCase().includes(q) ||
               (r.bcStatus || '').toLowerCase().includes(q) ||
               (r.bcNote || '').toLowerCase().includes(q);
    const isWorked = r.sent > 0 || !!r.bcAgentTS;
    const ms = fStatus === 'ALL' || 
               (fStatus === 'WORKED' ? isWorked : fStatus === 'BCRM_ONLY' ? !!r.bcAgentTS : !isWorked);
    return mq && ms;
  });

  const hint = document.getElementById('apFilterHint');
  if (hint) {
    const txt = q ? `📍 Finding: "${q}"` : fStatus !== 'ALL' ? `🎯 View: ${fStatus}` : '';
    hint.textContent = txt;
    hint.style.display = txt ? 'block' : 'none';
  }

  // Standardize sorting via Utility
  Utils.genericSort(State.ap.filtered, State.ap.sort.f, State.ap.sort.d);

  const head = document.querySelector('#apCont thead');
  if(head) {
    const h = (f, t, cls='') => `<th onclick="apSort('${f}')" style="cursor:pointer" ${cls?`class="${cls}"`:''}>${t} ${State.ap.sort.f === f ? (State.ap.sort.d === 1 ? '▲' : '▼') : '↕'}</th>`;
    head.innerHTML = `<tr>${h('chcode','CHCODE')}${h('name','Name')}${h('pulloutDate','Status')}${h('sent','Sent','r')}${h('best','Email Result')}${h('bcStatus','BCRM Status')}${h('bcSubStatus','Sub Status')}${h('bcAgentTS','Agent Timestamp')}${h('bcNote','Notes')}</tr>`;
  }
  State.ap.page = 1;
  apRender();
}

function apRender() {
  const u = window.Utils || {};
  const fn = u.fn || (n => n?.toLocaleString() || '—');
  const esc = u.esc || (s => s || '');
  const tot = State.ap.filtered.length, pages = Math.max(1, Math.ceil(tot / State.PAGE_SIZE));
  if (State.ap.page > pages) State.ap.page = pages;
  const st = (State.ap.page - 1) * State.PAGE_SIZE, sl = State.ap.filtered.slice(st, st + State.PAGE_SIZE);

  const cntEl = document.getElementById('apCnt');
  if (cntEl) cntEl.textContent = `Showing ${tot.toLocaleString()} accounts`;

  const body = document.getElementById('apBody');
  if (body) {
    body.innerHTML = sl.map((c) => {
      const isSum = State.ap.mode === 'summary';
      const statusBadge = badge('status', c.status);
      if (isSum) {
        return `<tr>
          <td><span class="link-cell" data-filter-journey="${esc(c.chcode)}"><strong>${esc(c.chcode)}</strong></span></td>
          <td>${esc(c.name)}</td>
          <td>${statusBadge}</td>
          <td class="r">${fn(c.sent)}</td>
          <td>${badge('outcome', c.best)} <span style="opacity:0.6;font-size:9px">(${(c.emailEfforts||[]).length}x)</span></td>
          <td><span class="badge ${c.bcAgentTS ? 'b-dl' : 'b-na'}" data-filter-journey="${esc(c.chcode)}">${esc(c.bcStatus || 'No Effort')}</span> <span style="opacity:0.6;font-size:9px">(${(c.bcrmEfforts||[]).length}x)</span></td>
          <td style="font-size:10px">${esc(c.bcSubStatus || '—')}</td>
          <td class="mono">${esc(c.bcAgentTS || '—')}</td>
          <td style="font-size:9px; color:var(--text2); max-width:250px; overflow:hidden; text-overflow:ellipsis" title="${esc(c.bcNote)}">${esc(c.bcNote || '—')}</td>
        </tr>`;
      }

      let hRow = `<tr style="background:var(--surface2); border-top:2px solid var(--border)">
        <td colspan="2"><span class="link-cell" data-filter-journey="${esc(c.chcode)}"><strong>${esc(c.chcode)}</strong></span></td>
        <td colspan="2">${statusBadge}</td>
        <td colspan="6">${esc(c.name)} <span style="opacity:0.6; font-size:10px; margin-left:10px">(${c.sent} blast records found)</span></td>
      </tr>`;
      
      const timeline = [...(c.emailEfforts || []).map(e => ({ ...e, _t: 'email' })), ...(c.bcrmEfforts || []).map(b => ({ ...b, _t: 'bcrm' }))].sort((a,b) => (a.ts > b.ts ? 1 : -1));
      if (!timeline.length) return hRow + `<tr><td colspan="10" style="text-align:center; opacity:0.5; font-style:italic">No activity records mapped to this CHCODE</td></tr>`;

      return hRow + timeline.map(ev => {
        if (ev._t === 'email') return `<tr><td colspan="5" style="padding-left:25px; color:var(--text3)">↳ Email Sent</td><td>${badge('outcome', ev.outcome)}</td><td colspan="3" class="mono">${esc(ev.ts)}</td><td style="font-size:9px; color:var(--text2)">${esc(ev.subject)}</td></tr>`;
        return `<tr><td colspan="6" style="padding-left:25px; color:var(--cdr)">↳ BCRM Effort</td><td><span class="badge b-dl">${esc(ev.status)}</span></td><td style="font-size:10px">${esc(ev.subStatus)}</td><td class="mono">${esc(ev.ts)}</td><td style="font-size:9px; color:var(--text2); max-width:250px; overflow:hidden; text-overflow:ellipsis" title="${esc(ev.note)}">${esc(ev.note)}</td></tr>`;
      }).join('');
    }).join('');
  }
  const pgEl = document.getElementById('apPag');
  if (pgEl) pgEl.innerHTML = renderPagination(State.ap.page, tot, State.PAGE_SIZE, 'apGo');
}

function apGo(p) {
  const pages = Math.ceil(State.ap.filtered.length / State.PAGE_SIZE);
  if (p < 1 || p > pages) return;
  State.ap.page = p;
  apRender();
}