// ── CHCODE VIEW ──
function rCHCode() {
  const { esc } = window.Utils || {};
  const cont = document.getElementById('chCont');
  if (!cont) return;

  if (cont.querySelector('table')) { chApply(); return; }

  State.chcode.filtered = Object.values(State.analytics.current.byCH);
  State.chcode.page = 1;
  cont.innerHTML = `
    <div class="toolbar">
      <div><h2>CHCODE Aggregated View <span id="chCnt" style="color:var(--text2);font-weight:400;font-size:11px"></span></h2><div id="chFilterHint" style="font-size:11px; color:var(--co); font-weight:600; margin-top:2px; display:none"></div></div>
      <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center">
        <div class="srch-wrap" style="width:250px">
          <input class="srch" style="width:100%" id="chSrch" autocomplete="off" spellcheck="false" placeholder="Search..." value="${esc(State.chcode.search)}" oninput="chApplyDebounce()">
          <button class="srch-clr" title="Clear search" onclick="const i=this.previousElementSibling;i.value='';i.focus();State.chcode.page=1;chApply();">✕</button>
        </div>
        <select class="flt" id="chFltOutcome" onchange="chApply()">
          <option value="ALL">All Outcomes</option>
          <option value="OPENED">Opened</option>
          <option value="DELIVERED">Delivered</option>
          <option value="BOUNCED">Bounced</option>
          <option value="DROPPED">Dropped</option>
          <option value="SPAM REPORT">Spam</option>
          <option value="PROCESSED ONLY">Proc. Only</option>
        </select>
        <button class="flt" style="background:var(--surface);border-color:var(--accent);color:var(--accent)" onclick="dlCHCodeExport()">📥 Export CHCODE View</button>
      </div>
    </div>
    <div class="tw sc">
      <table>
        <thead></thead>
        <tbody id="chBody"></tbody>
      </table>
    </div>
    <div class="pag" id="chPag"></div>`;
  chApply();
}

function chApplyDebounce() {
  clearTimeout(State.chcode.debounce);
  State.chcode.debounce = setTimeout(chApply, 200);
}

function chSort(f) {
  if(State.chcode.sort.f === f) State.chcode.sort.d *= -1;
  else { State.chcode.sort.f = f; State.chcode.sort.d = 1; }
  chApply();
}

function chApply() {
  const { esc } = window.Utils || {};
  const q = (document.getElementById('chSrch')?.value || '').trim().toLowerCase();
  State.chcode.search = q;
  
  const fOutcome = document.getElementById('chFltOutcome')?.value || 'ALL';
  
  State.chcode.filtered = Object.values(State.analytics.current.byCH).filter(r => {
    const mq = (r.chcode || '').toLowerCase().includes(q) || 
               (r.name || '').toLowerCase().includes(q);
    const mo = fOutcome === 'ALL' || r.best === fOutcome;
    return mq && mo;
  });

  const hint = document.getElementById('chFilterHint');
  if (hint) {
    const txt = q ? `📍 Searching: "${q}"` : fOutcome !== 'ALL' ? `🎯 Filtered by: ${fOutcome}` : '';
    hint.textContent = txt;
    hint.style.display = txt ? 'block' : 'none';
  }

  // Standardize sorting via Utility
  Utils.genericSort(State.chcode.filtered, State.chcode.sort.f, State.chcode.sort.d);

  const head = document.querySelector('#chCont thead');
  if(head) {
    const rightAligned = ['sent', 'attempts', 'processed', 'delivered', 'opened', 'tailOpened', 'totalHits', 'avgHits', 'engagement'];
    const h = (f, t, title) => {
      const cls = rightAligned.includes(f) ? 'class="r"' : '';
      return `<th onclick="chSort('${f}')" style="cursor:pointer" ${cls} ${title ? `title="${title}"` : ''}>${t} ${State.chcode.sort.f === f ? (State.chcode.sort.d === 1 ? '▲' : '▼') : '↕'}</th>`;
    };
    head.innerHTML = `
      <tr>
        ${h('chcode', 'CHCODE')}
        ${h('name', 'Name')}
        ${h('sent', 'Sent', 'Total records in Blast List')}
        ${h('attempts', 'Matched', 'Blast records linked to SendGrid events')}
        ${h('processed', 'Processed')}
        ${h('delivered', 'Delivered')}
        <th class="r" title="Delivered / Processed">Del%</th>
        ${h('opened', 'Opened')}
        <th class="r" title="Opened / Delivered">Open%</th>
        ${h('engagement', 'Engagement%', 'Open Rate (Opened / Processed)')}
        ${h('tailOpened', 'Long-tail')}
        ${h('totalHits', 'Total Hits')}
        ${h('avgHits', 'Avg Hits', 'Average opens per unique message')}
        ${h('best', 'Best Outcome')}
      </tr>`;
  }

  State.chcode.page = 1;
  chRender();
}

function chRender() {
  const { fn, esc } = window.Utils || {};
  const tot = State.chcode.filtered.length, pages = Math.max(1, Math.ceil(tot / State.PAGE_SIZE));
  if (State.chcode.page > pages) State.chcode.page = pages;
  const st = (State.chcode.page - 1) * State.PAGE_SIZE, sl = State.chcode.filtered.slice(st, st + State.PAGE_SIZE);

  document.getElementById('chCnt').textContent = `(${tot.toLocaleString()} codes)`;
  document.getElementById('chBody').innerHTML = sl.map(r => `
    <tr>
      <td><span class="link-cell" data-filter-journey="${esc(r.chcode)}"><strong>${esc(r.chcode)}</strong></span></td>
      <td>${esc(r.name)}</td>
      <td class="r">${fn(r.sent)}</td>
      <td class="r" style="color:var(--text2)">${fn(r.attempts)}</td>
      <td class="r">${fn(r.processed)}</td>
      <td class="r">${fn(r.delivered)}</td>
      <td class="r">${rBadge(r.delivered, r.processed, 'del')}</td>
      <td class="r">${fn(r.opened)}</td>
      <td class="r">${rBadge(r.opened, r.delivered, 'op')}</td>
      <td class="r">${rBadge(r.engagement, 100, 'op')}</td>
      <td class="r" style="color:var(--text3)">${fn(r.tailOpened)}</td>
      <td class="r">${fn(r.totalHits)}</td>
      <td class="r" style="font-weight:700; color:var(--co)">${r.avgHits.toFixed(1)}</td>
      <td>${obadge(r.best)}</td>
    </tr>`).join('');

  const pgEl = document.getElementById('chPag');
  if (pgEl) pgEl.innerHTML = renderPagination(State.chcode.page, tot, State.PAGE_SIZE, 'chGo');
}

function chGo(p) { const pages = Math.ceil(State.chcode.filtered.length / State.PAGE_SIZE); if (p < 1 || p > pages) return; State.chcode.page = p; chRender(); }

/** Export CHCODE Aggregated View to XLSX */
function dlCHCodeExport() {
  const u = window.Utils || {};
  const pct = u.pct || ((n, d) => d ? (n / d * 100).toFixed(1) + '%' : '—');
  const filtered = State.chcode.filtered;
  if (!filtered || !filtered.length) return;

  const wb = XLSX.utils.book_new();
  const head = ['CHCODE', 'Name', 'Sent', 'Matched', 'Processed', 'Delivered', 'Del%', 'Opened', 'Open%', 'Engagement%', 'Long-tail', 'Total Hits', 'Avg Hits', 'Best Outcome'];
  
  const data = filtered.map(r => [
    r.chcode,
    r.name,
    r.sent,
    r.attempts,
    r.processed,
    r.delivered,
    pct(r.delivered, r.processed),
    r.opened,
    pct(r.opened, r.delivered),
    pct(r.engagement, 100),
    r.tailOpened,
    r.totalHits,
    r.avgHits.toFixed(1),
    r.best
  ]);

  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([head, ...data]), 'CHCODE Aggregated');

  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`;
  XLSX.writeFile(wb, `CHCODE_Export_${stamp}.xlsx`);
}