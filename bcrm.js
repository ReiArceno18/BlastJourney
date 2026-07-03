function rBCRMDetail() {
  const u = window.Utils || {};
  const fn = u.fn || (n => n?.toLocaleString() || '—');
  const pct = u.pct || ((n, d) => d ? (n/d*100).toFixed(1)+'%' : '—');
  const esc = u.esc || (s => s || '');
  const cont = document.getElementById('bcrmCont');
  const an = State.analytics.current;
  if (!cont || !an.byCH) return;
  
  if (cont.querySelector('table')) { bcrmApply(); return; }

  // Prepare Data: Combine matched efforts and unmatched bcrmOnly
  const bcrmAccounts = Object.values(an.byCH).filter(c => (c.bcrmEfforts || []).length > 0).map(c => ({
    chcode: c.chcode,
    name: c.name,
    status: c.bcStatus,
    subStatus: c.bcSubStatus,
    lastTs: c.bcAgentTS,
    note: c.bcNote,
    effortCount: c.bcrmEfforts.length,
    history: c.bcrmEfforts,
    isInventory: c.isInventory
  }));

  // Add Orphans
  State.data.bcrmOnly.forEach(o => {
    bcrmAccounts.push({
      chcode: o.chcode, name: '—', status: o.status,
      subStatus: o.subStatus, lastTs: o.ts, note: o.note,
      effortCount: (o.history || []).length, 
      history: o.history || [{status: o.status, subStatus: o.subStatus, note: o.note, ts: o.ts}],
      isInventory: false
    });
  });

  State.bcrm.master = bcrmAccounts;
  State.bcrm.page = 1;

  const totalEfforts = bcrmAccounts.reduce((s, a) => s + a.effortCount, 0);
  const uniqueAccounts = bcrmAccounts.length;
  const inventoryMatched = bcrmAccounts.filter(a => a.isInventory).length;

  cont.innerHTML = `<div class="sec-hd"><h2>BCRM Effort Analysis</h2><span class="meta">Agent Productivity & Status History</span></div>
    <div class="stat-row">
      <div class="sc sc-pro"><div class="lbl">Total Efforts</div><div class="num">${fn(totalEfforts)}</div><div class="sub">Total Rows Loaded</div></div>
      <div class="sc sc-del"><div class="lbl">Accounts Touched</div><div class="num">${fn(uniqueAccounts)}</div><div class="sub">Unique CHCODEs</div></div>
      <div class="sc sc-op"><div class="lbl">Inventory Match</div><div class="num">${pct(inventoryMatched, an.overall.totalCH)}</div><div class="sub">${fn(inventoryMatched)} matched DB</div></div>
      <div class="sc sc-sent"><div class="lbl">Out-of-DB</div><div class="num">${fn(bcrmAccounts.length - inventoryMatched)}</div><div class="sub">Orphan BCRM efforts</div></div>
    </div>
    <div class="toolbar">
      <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center">
        <div><div id="bcrmFilterHint" style="font-size:11px; color:var(--co); font-weight:600; margin-bottom:4px; display:none"></div>
        <div class="srch-wrap" style="width:250px">
          <input class="srch" style="width:100%" id="bcrmSrch" placeholder="Search BCRM..." oninput="bcrmApplyDebounce()">
        </div>
        <select class="flt" id="bcrmFltStatus" onchange="bcrmApply()">
          <option value="ALL">All Statuses</option>
          ${[...new Set(bcrmAccounts.map(a => a.status))].filter(Boolean).map(s => `<option value="${s}">${s}</option>`).join('')}
        </select>
        <button class="flt" style="background:var(--surface);border-color:var(--accent);color:var(--accent)" onclick="dlBCRMDetail()">📥 Export BCRM Detail</button>
        <span id="bcrmCnt" style="color:var(--text2);font-weight:700;font-size:11px;margin-left:5px"></span>
        </div>
      </div>
    </div>
    <div class="tw"><table><thead></thead><tbody id="bcrmBody"></tbody></table></div>
    <div class="pag" id="bcrmPag"></div>`;
  bcrmApply();
}

function bcrmApplyDebounce() { clearTimeout(State.bcrm.debounce); State.bcrm.debounce = setTimeout(bcrmApply, 200); }
function bcrmSort(f) { if (State.bcrm.sort.f === f) State.bcrm.sort.d *= -1; else { State.bcrm.sort.f = f; State.bcrm.sort.d = 1; } bcrmApply(); }

function bcrmApply() {
  const q = (document.getElementById('bcrmSrch')?.value || '').toLowerCase();
  const fStatus = document.getElementById('bcrmFltStatus')?.value || 'ALL';
  
  State.bcrm.filtered = State.bcrm.master.filter(r => {
    const mq = !q || 
               (r.chcode || '').toLowerCase().includes(q) || 
               (r.name || '').toLowerCase().includes(q) || 
               (r.note || '').toLowerCase().includes(q);
    const ms = fStatus === 'ALL' || r.status === fStatus;
    return mq && ms;
  });

  const hint = document.getElementById('bcrmFilterHint');
  if (hint) {
    const txt = q ? `📍 Searching efforts: "${q}"` : fStatus !== 'ALL' ? `🎯 Status: ${fStatus}` : '';
    hint.textContent = txt;
    hint.style.display = txt ? 'block' : 'none';
  }

  // Standardize sorting via Utility
  Utils.genericSort(State.bcrm.filtered, State.bcrm.sort.f, State.bcrm.sort.d);

  const head = document.querySelector('#bcrmCont thead');
  if(head) {
    const h = (f, t) => `<th onclick="bcrmSort('${f}')" style="cursor:pointer">${t} ${State.bcrm.sort.f===f?(State.bcrm.sort.d===1?'▲':'▼'):'↕'}</th>`;
    head.innerHTML = `<tr>${h('chcode','CHCODE')}${h('name','Name')}${h('status','Latest Status')}${h('effortCount','Efforts')}${h('lastTs','Last Timestamp')}<th>Notes</th></tr>`;
  }
  bcrmRender();
}

function bcrmRender() {
  const u = window.Utils || {}, fn = u.fn || (n => n?.toLocaleString() || '—'), esc = u.esc || (s => s || '');
  const tot = State.bcrm.filtered.length, pages = Math.max(1, Math.ceil(tot / State.PAGE_SIZE));
  if (State.bcrm.page > pages) State.bcrm.page = pages;
  const st = (State.bcrm.page - 1) * State.PAGE_SIZE, sl = State.bcrm.filtered.slice(st, st + State.PAGE_SIZE);

  document.getElementById('bcrmCnt').textContent = `Showing ${tot.toLocaleString()} accounts`;
  const body = document.getElementById('bcrmBody');
  if (body) {
    body.innerHTML = sl.map(c => {
      const badgeClass = c.isInventory ? 'b-dl' : 'b-dr';
      return `
        <tr class="hover-row" onclick="if(event.target.closest('.link-cell')) return; this.classList.toggle('expanded'); this.nextElementSibling.classList.toggle('hidden')">
          <td><span class="link-cell" data-filter-journey="${esc(c.chcode)}"><strong>${esc(c.chcode)}</strong></span></td>
          <td>${esc(c.name)}</td>
          <td><span class="badge ${badgeClass}">${esc(c.status)}</span></td>
          <td class="r">${c.effortCount}</td>
          <td class="mono">${esc(c.lastTs)}</td>
          <td style="font-size:10px; color:var(--text2); max-width:250px; overflow:hidden; text-overflow:ellipsis">${esc(c.note)}</td>
        </tr>
        <tr class="hidden bcrm-detail-row">
          <td colspan="6" style="background:var(--surface2); padding:15px; border-bottom: 2px solid var(--border)">
            <div style="font-weight:800; font-size:11px; margin-bottom:10px; color:var(--text-dark); display:flex; align-items:center; gap:8px">
              <span style="color:var(--accent)">●</span> AGENT EFFORT HISTORY
            </div>
            <table class="sub-table" style="background:var(--surface); border:1px solid var(--border); border-radius:8px">
              <thead><tr><th>Timestamp</th><th>Status</th><th>Sub-Status</th><th>Agent Notes</th></tr></thead>
              <tbody>
                ${c.history.map(h => `<tr>
                  <td class="mono">${esc(h.ts)}</td>
                  <td><span class="badge b-na">${esc(h.status)}</span></td>
                  <td>${esc(h.subStatus)}</td>
                  <td style="font-size:10px">${esc(h.note)}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </td>
        </tr>`;
    }).join('');
  }
  const pgEl = document.getElementById('bcrmPag');
  if (pgEl) pgEl.innerHTML = renderPagination(State.bcrm.page, tot, State.PAGE_SIZE, 'bcrmGo');
}

function bcrmGo(p) { State.bcrm.page = p; bcrmRender(); }