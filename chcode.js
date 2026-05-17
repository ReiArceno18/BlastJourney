// ── CHCODE VIEW ──
let CH_SORT = { f: 'attempts', d: -1 };
let CH_F = [], CH_P = 1;

function rCHCode() {
  CH_F = Object.values(AN.byCH);
  CH_P = 1;
  const h = (f, t) => `<th onclick="chSort('${f}')" style="cursor:pointer" class="${f==='attempts'?'r':''}">${t} ${CH_SORT.f===f?(CH_SORT.d===1?'▲':'▼'):'↕'}</th>`;
  
  document.getElementById('chCont').innerHTML = `
    <div class="toolbar">
      <h2>CHCODE Aggregated View <span id="chCnt" style="color:var(--text2);font-weight:400;font-size:11px"></span></h2>
      <input class="srch wide" id="chSrch" placeholder="Filter by CHCODE, Name, or Product..." oninput="chApply()">
    </div>
    <div class="tw sc">
      <table>
        <thead><tr>${h('chcode','CHCODE')}${h('name','Customer Name')}${h('product','Product')}${h('endo','Endo')}${h('sent','Sent')}${h('processed','Proc')}<th class="r">Proc%</th>${h('delivered','Deliv')}<th class="r">Del%</th>${h('opened','Open')}<th class="r">Open%</th>${h('best','Best Outcome')}</tr></thead>
        <tbody id="chBody"></tbody>
      </table>
    </div>
    <div class="pag" id="chPag"></div>`;
  chApply();
}

function chSort(f) {
  if(CH_SORT.f === f) CH_SORT.d *= -1;
  else { CH_SORT.f = f; CH_SORT.d = 1; }
  chApply();
}

function chApply() {
  const q = (document.getElementById('chSrch')?.value || '').toLowerCase();
  CH_F = Object.values(AN.byCH).filter(r => r.chcode.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || r.product.toLowerCase().includes(q));
  
  const f = CH_SORT.f, d = CH_SORT.d;
  CH_F.sort((a,b) => {
    const va = a[f] || '', vb = b[f] || '';
    if(va < vb) return -1 * d;
    if(va > vb) return 1 * d;
    return 0;
  });
  
  CH_P = 1;
  chRender();
}

function chRender() {
  const tot = CH_F.length, pages = Math.max(1, Math.ceil(tot / PG));
  if (CH_P > pages) CH_P = pages;
  const st = (CH_P - 1) * PG, sl = CH_F.slice(st, st + PG);

  document.getElementById('chCnt').textContent = `(${tot.toLocaleString()} codes)`;
  document.getElementById('chBody').innerHTML = sl.map(r => `
    <tr>
      <td class="link-cell" onclick="filterJourney('${r.chcode}')"><strong>${r.chcode}</strong></td>
      <td>${r.name}</td><td>${r.product}</td><td>${r.endo}</td>
      <td class="r">${fn(r.sent)}</td>
      <td class="r">${fn(r.processed)}</td>
      <td class="r">${rBadge(r.processed, r.sent, 'pro')}</td>
      <td class="r">${fn(r.delivered)}</td>
      <td class="r">${rBadge(r.delivered, r.processed, 'del')}</td>
      <td class="r">${fn(r.opened)}</td>
      <td class="r">${rBadge(r.opened, r.delivered, 'op')}</td>
      <td>${obadge(r.best)}</td>
    </tr>`).join('');

  const pg = document.getElementById('chPag'); if (!pg) return;
  if (pages <= 1) { pg.innerHTML = ''; return; }
  const pns = new Set([1, pages, CH_P - 1, CH_P, CH_P + 1].filter(p => p >= 1 && p <= pages));
  let ph = `<button class="pb" onclick="chGo(${CH_P - 1})" ${CH_P === 1 ? 'disabled' : ''}>‹</button>`;
  let last = 0;
  for (const p of [...pns].sort((a, b) => a - b)) {
    if (last && p > last + 1) ph += `<span style="color:var(--text3)">…</span>`;
    ph += `<button class="pb ${p === CH_P ? 'active' : ''}" onclick="chGo(${p})">${p}</button>`; last = p;
  }
  ph += `<button class="pb" onclick="chGo(${CH_P + 1})" ${CH_P === pages ? 'disabled' : ''}>›</button><span class="pgi">${CH_P}/${pages}</span>`;
  pg.innerHTML = ph;
}

function chGo(p) { const pages = Math.ceil(CH_F.length / PG); if (p < 1 || p > pages) return; CH_P = p; chRender(); }