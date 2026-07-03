// ── JOURNEY DETAIL ──
function rJourney() {
  const u = window.Utils || {};
  const esc = u.esc || (s => s || '');
  const cont = document.getElementById('jCont');
  if (!cont) return;

  if (!State.journey.filtered.length || !State.journey.search) State.journey.filtered = [...State.data.master];

  cont.innerHTML = `
    <div class="toolbar">
      <div><h2>Journey Detail <span id="jCnt" style="color:var(--text2);font-weight:400;font-size:11px"></span></h2><div id="jFilterHint" style="font-size:11px; color:var(--co); font-weight:600; margin-top:2px; display:none"></div></div>
      <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center">
        <div class="srch-wrap"><input class="srch" id="jSrch" autocomplete="off" spellcheck="false" placeholder="Search..." value="${esc(State.journey.search)}" oninput="jApplyDebounce()"><button class="srch-clr" title="Clear search" onclick="const i=this.previousElementSibling;i.value='';i.focus();jApply();">✕</button></div>
        <div style="display:flex;gap:4px;align-items:center;background:var(--surface);padding:3px 8px;border-radius:7px;border:1px solid var(--border);box-shadow:var(--shadow-sm)">
          <label style="font-size:10px;color:var(--text3);text-transform:uppercase;font-weight:700">Range</label>
          <input type="date" class="flt" style="border:none;background:transparent;color:var(--text1);font-size:11px;cursor:pointer" id="jSd" value="${State.journey.start}" onchange="State.journey.start=this.value;State.journey.page=1;jApply()">
          <span style="color:var(--text3)">-</span>
          <input type="date" class="flt" style="border:none;background:transparent;color:var(--text1);font-size:11px;cursor:pointer" id="jEd" value="${State.journey.end}" onchange="State.journey.end=this.value;State.journey.page=1;jApply()">
        </div>
        <button class="flt" style="background:var(--surface);border-color:var(--accent);color:var(--accent)" onclick="dlFilteredJourney()">📥 Export View</button>
        <div class="filters"><button class="flt active" onclick="jFlt('ALL',this)">All</button><button class="flt" onclick="jFlt('PROCESSED',this)">Processed</button><button class="flt" onclick="jFlt('OPENED',this)">Opened</button><button class="flt" onclick="jFlt('DELIVERED',this)">Delivered</button><button class="flt" onclick="jFlt('BOUNCED',this)">Bounced</button><button class="flt" onclick="jFlt('DROPPED',this)">Dropped</button><button class="flt" onclick="jFlt('SPAM REPORT',this)">Spam</button><button class="flt" onclick="jFlt('PROCESSED ONLY',this)">Processed Only</button></div>
      </div>
    </div>
    <div class="kpi-bar" id="jKpiBar"></div><div class="tw sc"><table><thead></thead><tbody id="jBody"></tbody></table></div><div class="pag" id="jPag"></div>`;
  jApply();
}

function jFlt(v, btn) { State.journey.type = v; State.journey.page = 1; document.querySelectorAll('#jCont .flt').forEach(b => b.classList.remove('active')); btn.classList.add('active'); jApply(); }

function jApplyDebounce() {
  clearTimeout(State.journey.debounce);
  State.journey.debounce = setTimeout(jApply, 200);
}

function jSort(f) {
  if (State.journey.sort.f === f) State.journey.sort.d *= -1;
  else { State.journey.sort.f = f; State.journey.sort.d = 1; }
  jApply();
}

function jApply() {
  const u = window.Utils || {};
  const esc = u.esc || (s => s || '');
  const q = (document.getElementById('jSrch')?.value || '').trim().toLowerCase(); State.journey.search = q;
  const incl = document.getElementById('inclOrphans')?.checked ?? true;
  const sd = State.journey.start, ed = State.journey.end;

  State.journey.filtered = State.data.master.filter(r => {
    const isHist = (r.entry_type || '').includes('(HISTORICAL)');
    const mo = State.journey.type === 'ALL' || (State.journey.type === 'PROCESSED' ? r.processed === 'YES' : r.outcome === State.journey.type);
    const rd = r.blast_date || '';
    const md = (!sd || rd >= sd) && (!ed || rd <= ed);
    const mi = incl || !isHist;

    // Implementation of Domain-specific filtering (@domain.com)
    const isDomainSearch = q.startsWith('@');
    const ms = !q || (isDomainSearch ? (r.email || '').toLowerCase().endsWith(q) :
      (
        ((r.chcode || '').toLowerCase().includes(q) ||
          (r.email || '').toLowerCase().includes(q) ||
          (r.id || '').toLowerCase().includes(q) ||
          (r.chname || '').toLowerCase().includes(q) ||
          (r.subject || '').toLowerCase().includes(q) ||
          rd.toLowerCase().includes(q) ||
          (r.entry_type || '').toLowerCase().includes(q)) ||
        (r.outcome || '').toLowerCase().includes(q)));
    return mo && mi && ms && md;
  });

  const hint = document.getElementById('jFilterHint');
  if (hint) {
    let txt = '';
    if (q.startsWith('@')) txt = `📍 Filtering for domain: ${q}`;
    else if (sd || ed) txt = `📅 Date Range: ${sd || '...'} to ${ed || '...'}`;
    else if (q && q.includes('-')) txt = `📍 Filtering for CHCODE or Date: ${q}`;
    else if (q) txt = `📍 Search active: "${q}"`;
    hint.textContent = txt;
    hint.style.display = txt ? 'block' : 'none';
  }

  // Apply Sort
  Utils.genericSort(State.journey.filtered, State.journey.sort.f, State.journey.sort.d);

  const head = document.querySelector('#jCont thead');
  if (head) {
    const h = (f, t, rs = 2) => `<th ${rs > 1 ? `rowspan="${rs}"` : ''} onclick="jSort('${f}')" style="cursor:pointer" title="Sort by ${t}">${t} ${State.journey.sort.f === f ? (State.journey.sort.d === 1 ? '▲' : '▼') : '↕'}</th>`;
    head.innerHTML = `
      <tr>
        <th rowspan="2">#</th>
        ${h('id', 'ID')}
        ${h('chcode', 'CHCODE')}
        ${h('chname', 'Name')}
        <th rowspan="2">Email</th>
        <th rowspan="2">Subject</th>
        ${h('blast_date', 'Date')}
        ${h('outcome', 'Outcome')}
        <th rowspan="2">Entry Type</th>
        <th colspan="6" style="text-align:center;border-bottom:1px solid rgba(255,255,255,0.1)">Status Flags</th>
        <th colspan="5" style="text-align:center;border-bottom:1px solid rgba(255,255,255,0.1)">Timestamps</th>
      </tr>
      <tr>
        ${h('processed', 'Proc', 1)}
        ${h('delivered', 'Deliv', 1)}
        ${h('opened', 'Open', 1)}
        ${h('bounced', 'Bou', 1)}
        ${h('dropped', 'Drp', 1)}
        ${h('spam', 'Spm', 1)}
        <th>Entry</th>
        <th>Deliv</th>
        <th>Bounc</th>
        <th>Open</th>
        <th>Spam</th>
      </tr>`;
  }

  updateJKPI(); State.journey.page = 1; jRender();
}

function updateJKPI() {
  const u = window.Utils || {};
  const fn = u.fn || (n => n?.toLocaleString() || '—');
  const el = document.getElementById('jKpiBar'); if (!el) return;
  const stats = { tot: State.journey.filtered.length, pro: 0, del: 0, op: 0, bou: 0, drp: 0 };
  for (const r of State.journey.filtered) {
    if (r.processed === 'YES') stats.pro++;
    if (r.delivered === 'YES') stats.del++;
    if (r.opened === 'YES') stats.op++;
    if (r.bounced === 'YES') stats.bou++;
    if (r.dropped === 'YES') stats.drp++;
  }
  el.innerHTML = `<div class="kpi-card"><span class="val">${fn(stats.tot)}</span><span class="lab">Total</span></div><div class="kpi-card"><span class="val" style="color:var(--cp)">${fn(stats.pro)}</span><span class="lab">Processed</span></div><div class="kpi-card"><span class="val" style="color:var(--cd)">${fn(stats.del)}</span><span class="lab">Delivered</span></div><div class="kpi-card"><span class="val" style="color:var(--co)">${fn(stats.op)}</span><span class="lab">Opened</span></div><div class="kpi-card"><span class="val" style="color:var(--cb)">${fn(stats.bou)}</span><span class="lab">Bounced</span></div><div class="kpi-card"><span class="val" style="color:var(--cdr)">${fn(stats.drp)}</span><span class="lab">Dropped</span></div>`;
}

function jRender() {
  const u = window.Utils || {};
  const fn = u.fn || (n => n?.toLocaleString() || '—');
  const esc = u.esc || (s => s || '');
  const tot = State.journey.filtered.length, pages = Math.max(1, Math.ceil(tot / State.PAGE_SIZE)); if (State.journey.page > pages) State.journey.page = pages;
  const st = (State.journey.page - 1) * State.PAGE_SIZE, sl = State.journey.filtered.slice(st, st + State.PAGE_SIZE);
  const el = document.getElementById('jCnt'); if (el) el.textContent = `(${State.data.master.length.toLocaleString()} total · ${tot.toLocaleString()} filtered)`;
  const body = document.getElementById('jBody');
  if (body) body.innerHTML = sl.map((r, i) => {
    const isHist = (r.entry_type || '').includes('(HISTORICAL)');
    const rowCls = isHist ? 'row-orphan' : '';
    return `<tr class="${rowCls}"><td>${st + i + 1}</td><td style="font-size:9px;max-width:120px;overflow:hidden;text-overflow:ellipsis" title="${esc(r.id)}">${esc(r.id)}</td><td><strong>${esc(r.chcode)}</strong></td><td>${esc(r.chname)}</td><td>${esc(r.email)}</td><td style="max-width:150px;overflow:hidden;text-overflow:ellipsis" title="${esc(r.subject)}">${esc(r.subject)}</td><td class="mono">${esc(r.blast_date || '—')}</td><td>${obadge(r.outcome || '—')}</td><td style="font-size:10px;color:var(--text2)">${esc(r.entry_type)}</td><td>${yn(r.processed)}</td><td>${yn(r.delivered)}</td><td>${yn(r.opened)}</td><td>${yn(r.bounced)}</td><td>${yn(r.dropped)}</td><td>${yn(r.spam)}</td><td>${tsCell(r.entry_ts)}</td><td>${tsCell(r.deli_ts)}</td><td>${tsCell(r.bou_ts)}</td><td>${tsCell(r.op_ts)}</td><td>${tsCell(r.spm_ts)}</td></tr>`;
  }).join('');

  const pgEl = document.getElementById('jPag');
  if (pgEl) pgEl.innerHTML = renderPagination(State.journey.page, tot, State.PAGE_SIZE, 'jGo');
}

function jGo(p) { const pages = Math.ceil(State.journey.filtered.length / State.PAGE_SIZE); if (p < 1 || p > pages) return; State.journey.page = p; jRender(); }

function filterJourney(val) {
  closeModal();
  const tabBtn = document.querySelector('.tbtn[data-tab="journey"]');
  if (!tabBtn) return;

  const isFirst = !State.RENDERED.journey;
  State.journey.search = val;
  State.journey.type = 'ALL';
  State.journey.start = ''; State.journey.end = '';

  sw('journey', tabBtn, () => {
    document.querySelectorAll('#jCont .flt').forEach(b => b.classList.toggle('active', b.getAttribute('onclick')?.includes("'ALL'")));
    const srch = document.getElementById('jSrch');
    if (srch) srch.value = val;
    if (!isFirst) jApply();
  });
}

function dlFilteredJourney() {
  const { esc } = window.Utils || {};
  if (!State.journey.filtered.length) return; const wb = XLSX.utils.book_new();
  const jh = ['SG Message ID', 'CHCODE', 'Name', 'Email', 'Subject', 'Blast Date', 'Outcome', 'Entry Type', 'Proc', 'Deliv', 'Open', 'Bounce', 'Drop', 'Spam', 'EntryTS', 'DelivTS', 'BouTS', 'OpenTS', 'SpmTS'];
  addXlsxSheet(wb, 'Filtered Journey', jh, State.journey.filtered, r => [r.id, r.chcode, r.chname, r.email, r.subject, r.blast_date, r.outcome, r.entry_type, r.processed, r.delivered, r.opened, r.bounced, r.dropped, r.spam, r.entry_ts, r.deli_ts, r.bou_ts, r.op_ts, r.spm_ts]);

  let tag = State.journey.type !== 'ALL' ? State.journey.type : 'Filtered';
  if (State.journey.search) tag += `_${State.journey.search.replace(/[^a-z0-9]/gi, '_').toUpperCase()}`;

  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  XLSX.writeFile(wb, `Journey_${tag}_${stamp}.xlsx`);
}
