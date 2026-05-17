// ── JOURNEY DETAIL ──
let J_SORT = { f: 'entry_ts', d: 1 };
let jDebounce;

function rJourney(){
  const curSearch = document.getElementById('jSrch')?.value || '';
  if(!curSearch && JS) JS = ''; 
  if(!JF.length || !curSearch) JF=[...MD];

  const h = (f, t) => `<th onclick="jSort('${f}')" style="cursor:pointer" title="Sort by ${t}">${t} ${J_SORT.f===f?(J_SORT.d===1?'▲':'▼'):'↕'}</th>`;
  document.getElementById('jCont').innerHTML=`<div class="toolbar"><h2>Journey Detail <span id="jCnt" style="color:var(--text2);font-weight:400;font-size:11px"></span></h2><div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center"><input class="srch" id="jSrch" placeholder="Search..." oninput="jApplyDebounce()"><button class="flt" onclick="dlFilteredJourney()">📥 Export View</button><div class="filters"><button class="flt active" onclick="jFlt('ALL',this)">All</button><button class="flt" onclick="jFlt('OPENED',this)">Opened</button><button class="flt" onclick="jFlt('DELIVERED',this)">Delivered</button><button class="flt" onclick="jFlt('BOUNCED',this)">Bounced</button><button class="flt" onclick="jFlt('DROPPED',this)">Dropped</button><button class="flt" onclick="jFlt('SPAM REPORT',this)">Spam</button><button class="flt" onclick="jFlt('PROCESSED ONLY',this)">Proc.Only</button></div></div></div><div class="kpi-bar" id="jKpiBar"></div><div class="tw sc"><table><thead><tr><th rowspan="2">#</th>${h('id','ID')}${h('chcode','CHCODE')}${h('chname','Name')}${h('product_type','Product')}${h('endo','Endo')}<th>Email</th><th>Subject</th>${h('blast_date','Date')}${h('outcome','Outcome')}<th>Amb.</th><th colspan="6" style="text-align:center;border-bottom:1px solid rgba(255,255,255,0.1)">Status Flags</th><th colspan="5" style="text-align:center;border-bottom:1px solid rgba(255,255,255,0.1)">Timestamps</th></tr><tr><th colspan="10"></th><th>Pro</th><th>Del</th><th>Opn</th><th>Bou</th><th>Drp</th><th>Spm</th><th>Entry</th><th>Deliv</th><th>Bounc</th><th>Open</th><th>Spam</th></tr></thead><tbody id="jBody"></tbody></table></div><div class="pag" id="jPag"></div>`;
  if(curSearch) { document.getElementById('jSrch').value = curSearch; jApply(); } else { jApply(); }
}

function jFlt(v,btn){ JFLT=v; JP=1; document.querySelectorAll('#jCont .flt').forEach(b=>b.classList.remove('active')); btn.classList.add('active'); jApply(); }

function jApplyDebounce(){
  clearTimeout(jDebounce);
  jDebounce = setTimeout(jApply, 200);
}

function jSort(f){
  if(J_SORT.f === f) J_SORT.d *= -1;
  else { J_SORT.f = f; J_SORT.d = 1; }
  rJourney();
}

function jApply(){
  const q=(document.getElementById('jSrch')?.value||'').toLowerCase(); JS=q;
  JF=MD.filter(r=>{
    const mo=JFLT==='ALL'||r.outcome===JFLT;
    const ms=!q || 
             r.chcode.toLowerCase().includes(q) || 
             r.email.toLowerCase().includes(q) || 
             r.id.toLowerCase().includes(q) || 
             (r.chname||'').toLowerCase().includes(q) ||
             (r.subject||'').toLowerCase().includes(q) ||
             (r.blast_date||'').toLowerCase().includes(q) ||
             (r.outcome||'').toLowerCase().includes(q) ||
             (r.product_type||'').toLowerCase().includes(q);
    return mo&&ms;
  });

  // Apply Sort
  const f = J_SORT.f, d = J_SORT.d;
  JF.sort((a,b) => {
    const va = a[f] || '', vb = b[f] || '';
    if(va < vb) return -1 * d;
    if(va > vb) return 1 * d;
    return 0;
  });

  updateJKPI(); JP=1; jRender();
}

function updateJKPI(){
  const el = document.getElementById('jKpiBar'); if(!el) return;
  const s = { tot: JF.length, pro: JF.filter(r=>r.processed==='YES').length, del: JF.filter(r=>r.delivered==='YES').length, op: JF.filter(r=>r.opened==='YES').length, bou: JF.filter(r=>r.bounced==='YES').length, drp: JF.filter(r=>r.dropped==='YES').length };
  el.innerHTML = `<div class="kpi-card"><span class="val">${fn(s.tot)}</span><span class="lab">Total</span></div><div class="kpi-card"><span class="val" style="color:var(--cp)">${fn(s.pro)}</span><span class="lab">Processed</span></div><div class="kpi-card"><span class="val" style="color:var(--cd)">${fn(s.del)}</span><span class="lab">Delivered</span></div><div class="kpi-card"><span class="val" style="color:var(--co)">${fn(s.op)}</span><span class="lab">Opened</span></div><div class="kpi-card"><span class="val" style="color:var(--cb)">${fn(s.bou)}</span><span class="lab">Bounced</span></div><div class="kpi-card"><span class="val" style="color:var(--cdr)">${fn(s.drp)}</span><span class="lab">Dropped</span></div>`;
}

function obadge(o){const m={'OPENED':'b-op','DELIVERED':'b-dl','PROCESSED ONLY':'b-pr','BOUNCED':'b-bo','DROPPED':'b-dr','SPAM REPORT':'b-sp'};return`<span class="badge ${m[o]||''}">${o}</span>`;}
function yn(v){return`<span class="badge ${v==='YES'?'b-yes':'b-no'}">${v}</span>`;}

function jRender(){
  const tot=JF.length, pages=Math.max(1,Math.ceil(tot/PG)); if(JP>pages)JP=pages;
  const st=(JP-1)*PG, sl=JF.slice(st,st+PG);
  const el=document.getElementById('jCnt'); if(el) el.textContent=`(${MD.length.toLocaleString()} total · ${tot.toLocaleString()} filtered)`;
  const body=document.getElementById('jBody');
  if(body) body.innerHTML=sl.map((r,i)=>`<tr class="${r.ambiguous==='YES'?'row-ambiguous':''}"><td>${st+i+1}</td><td style="font-size:9px;max-width:120px;overflow:hidden;text-overflow:ellipsis" title="${r.id}">${r.id}</td><td><strong>${r.chcode}</strong></td><td>${r.chname}</td><td>${r.product_type}</td><td>${r.endo}</td><td>${r.email}</td><td style="max-width:150px;overflow:hidden;text-overflow:ellipsis" title="${r.subject}">${r.subject||'—'}</td><td class="mono">${r.blast_date||'—'}</td><td>${obadge(r.outcome)}</td><td>${r.ambiguous==='YES'?'<span class="badge b-amb">YES</span>':'<span class="badge b-no">NO</span>'}</td><td>${yn(r.processed)}</td><td>${yn(r.delivered)}</td><td>${yn(r.opened)}</td><td>${yn(r.bounced)}</td><td>${yn(r.dropped)}</td><td>${yn(r.spam)}</td><td>${tsCell(r.entry_ts)}</td><td>${tsCell(r.deli_ts)}</td><td>${tsCell(r.bou_ts)}</td><td>${tsCell(r.op_ts)}</td><td>${tsCell(r.spm_ts)}</td></tr>`).join('');
  
  const pg=document.getElementById('jPag'); if(!pg) return;
  if(pages<=1){ pg.innerHTML=''; return; }
  const pns=new Set([1,pages,JP-1,JP,JP+1].filter(p=>p>=1&&p<=pages));
  let ph=`<button class="pb" onclick="jGo(${JP-1})" ${JP===1?'disabled':''}>‹</button>`; let last=0;
  for(const p of [...pns].sort((a,b)=>a-b)){ if(last&&p>last+1) ph+=`<span style="color:var(--text3)">…</span>`; ph+=`<button class="pb ${p===JP?'active':''}" onclick="jGo(${p})">${p}</button>`; last=p; }
  ph+=`<button class="pb" onclick="jGo(${JP+1})" ${JP===pages?'disabled':''}>›</button><span class="pgi">${JP}/${pages}</span>`; pg.innerHTML=ph;
}

function jGo(p){ const pages=Math.ceil(JF.length/PG); if(p<1||p>pages) return; JP=p; jRender(); }

function filterJourney(val) {
  closeModal(); 
  const tabBtn = document.querySelector('.tbtn[onclick*="journey"]'); 
  if (tabBtn) sw('journey', tabBtn);
  
  setTimeout(() => {
    JFLT = 'ALL'; 
    document.querySelectorAll('#jCont .flt').forEach(b => b.classList.toggle('active', b.getAttribute('onclick')?.includes("'ALL'")));
    const srch = document.getElementById('jSrch'); 
    if (srch) { srch.value = val; jApply(); }
  }, RENDERED.journey ? 0 : 100);
}

function dlFilteredJourney(){
  if(!JF.length) return; const wb = XLSX.utils.book_new();
  const jh = ['SG Message ID','CHCODE','Name','Product','Endo','Email','Subject','Blast Date','Final Outcome','Ambiguous','Processed','Delivered','Opened','Bounced','Dropped','Spam','Entry TS','Deli TS','Bou TS','Open TS','Spm TS'];
  const jd = JF.map(r => [r.id,r.chcode,r.chname,r.product_type,r.endo,r.email,r.subject,r.blast_date,r.outcome,r.ambiguous,r.processed,r.delivered,r.opened,r.bounced,r.dropped,r.spam,r.entry_ts,r.deli_ts,r.bou_ts,r.op_ts,r.spm_ts]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([jh, ...jd]), 'Filtered Journey');
  const now = new Date(); XLSX.writeFile(wb, `Journey_Filtered_${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}.xlsx`);
}
