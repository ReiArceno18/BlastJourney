// ── STATE ────────────────────────────────────────────────────────────────────
let BF=[],EF=null,MD=[],BR=[],AN={};
let JF=[],JP=1,JFLT='ALL',JS='';
const PG=100; // Shared constant for pagination
let chartInstances = [];
let RENDERED = { perf: false, charts: false, journey: false, chcode: false };

// ── TAB ──────────────────────────────────────────────────────────────────────
function sw(id,btn){
  const panel = document.getElementById('tab-'+id);
  const isFirstLoad = (id === 'performance' && !RENDERED.perf) || (id === 'charts' && !RENDERED.charts) || (id === 'journey' && !RENDERED.journey) || (id === 'chcode' && !RENDERED.chcode);
  
  const emptyDiv = panel.querySelector('.empty');
  if (isFirstLoad && emptyDiv) emptyDiv.innerHTML = `<div class="ic">⏳</div>Loading ${id}...`;

  setTimeout(() => {
    document.querySelectorAll('.tab-panel').forEach(p=>p.classList.remove('active'));
    document.querySelectorAll('.tbtn').forEach(b=>b.classList.remove('active'));
    panel.classList.add('active');
    btn.classList.add('active');

    // Lazy rendering
    if (id === 'performance' && !RENDERED.perf) { rOverview(); rBySubject(); rByDay(); rByWeek(); RENDERED.perf = true; }
    if (id === 'charts' && !RENDERED.charts) { rCharts(); RENDERED.charts = true; }
    if (id === 'journey' && !RENDERED.journey) { rJourney(); RENDERED.journey = true; }
    if (id === 'chcode' && !RENDERED.chcode) { rCHCode(); RENDERED.chcode = true; }
  }, isFirstLoad ? 50 : 0);
}
function swPerf(id,btn){
  document.querySelectorAll('.perf-section').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.stbtn').forEach(b=>b.classList.remove('active'));
  document.getElementById('perf-'+id).classList.add('active');
  btn.classList.add('active');
}
function toggleCollapse(el){ el.closest('.day-card, .wk-card').classList.toggle('collapsed'); }
function toggleAll(containerId, collapse) {
  const cards = document.querySelectorAll(`#${containerId} .day-card, #${containerId} .wk-card`);
  cards.forEach(c => c.classList.toggle('collapsed', collapse));
}

// ── FILE INPUTS ───────────────────────────────────────────────────────────────
document.getElementById('blastInput').addEventListener('change',function(){BF=Array.from(this.files);updBC();});
document.getElementById('eventInput').addEventListener('change',function(){EF=this.files[0]||null;updEC();});
['blastCard','eventCard'].forEach(id=>{
  const c=document.getElementById(id);
  c.addEventListener('dragover',e=>{e.preventDefault();c.classList.add('dragover')});
  c.addEventListener('dragleave',()=>c.classList.remove('dragover'));
  c.addEventListener('drop',e=>{
    e.preventDefault();c.classList.remove('dragover');
    const fs=Array.from(e.dataTransfer.files).filter(f=>f.name.match(/\.xlsx?$/i));
    if(id==='blastCard'){BF=fs;updBC();}else{EF=fs[0]||null;updEC();}
  });
});
function updBC(){
  const h=BF.length>0;
  document.getElementById('blastCard').classList.toggle('has-files',h);
  document.getElementById('blastCnt').style.display=h?'block':'none';
  document.getElementById('blastTxt').textContent=`${BF.length} file${BF.length>1?'s':''} loaded`;
  
  const preview = document.getElementById('blastPreview');
  if(h) {
    preview.innerHTML = BF.map(f => {
      const d = parseFN(f.name);
      return `<div class="f-item"><span>${f.name}</span><span class="f-date">${d||'No Date'}</span></div>`;
    }).join('');
    preview.style.display = 'block';
  } else { preview.style.display = 'none'; }
}
function updEC(){
  const h=!!EF;
  document.getElementById('eventCard').classList.toggle('has-files',h);
  document.getElementById('eventCnt').style.display=h?'block':'none';
  document.getElementById('eventTxt').textContent=EF?EF.name:'';
}

// ── UI EXTRAS ─────────────────────────────────────────────────────────────────
window.onscroll = function() {
  const btn = document.getElementById("backToTop");
  if (!btn) return;
  if (document.body.scrollTop > 300 || document.documentElement.scrollTop > 300) {
    btn.style.display = "flex";
  } else {
    btn.style.display = "none";
  }
};
function scrollToTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }

function resetApp() {
  if (!confirm('Clear all data and start a new run?')) return;
  BF=[]; EF=null; MD=[]; BR=[]; AN={};
  chartInstances.forEach(c => c.destroy()); chartInstances = [];
  document.getElementById('blastInput').value = '';
  document.getElementById('eventInput').value = '';
  updBC(); updEC();
  document.getElementById('gStatus').textContent = 'No data loaded';
  document.getElementById('dlAllBtn').style.display = 'none';
  document.getElementById('resetBtn').style.display = 'none';

  document.querySelectorAll('.tbtn').forEach(b => { b.style.display = 'block'; b.classList.remove('active'); });
  document.querySelector('.tabs').style.display = 'none';
  
  swPerf('ov', document.querySelector('.stbtn[onclick*="\'ov\'"]'));
  
  sw('upload', document.querySelector('.tbtn[onclick*="upload"]'));
  RENDERED = { perf: false, charts: false, journey: false, chcode: false };
  document.getElementById('upSummary').style.display = 'none';
}

function dlAll(){
  if(!MD.length)return;
  const wb=XLSX.utils.book_new();
  const o=AN.overall;
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([
    ['Metric','Count','Denominator','Rate'],
    ['Sent (Blast List)',o.sent,'—','—'],
    ['Processed',o.processed,o.sent,pct(o.processed,o.sent)],
    ['Delivered',o.delivered,o.processed,pct(o.delivered,o.processed)],
    ['Opened',o.opened,o.delivered,pct(o.opened,o.delivered)],
    ['Bounced',o.bounced,o.processed,pct(o.bounced,o.processed)],
    ['Dropped',o.dropped,o.sent,pct(o.dropped,o.sent)],
    ['Spam',o.spam,o.processed,pct(o.spam,o.processed)],
  ]),'Overview');
  const sh=['Subject','Sent','Processed','Proc%','Delivered','Del%','Opened','Open%','Bounced','Dropped','Spam'];
  const sd=Object.values(AN.byS).sort((a,b)=>b.processed-a.processed).map(r=>[r.subject,r.sent,r.processed,pct(r.processed,r.sent),r.delivered,pct(r.delivered,r.processed),r.opened,pct(r.opened,r.delivered),r.bounced,r.dropped,r.spam]);
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([sh,...sd]),'By Subject');
  const dsh=['Date','Subject','Sent','Processed','Proc%','Delivered','Del%','Opened','Open%','Bounced','Dropped','Spam'];
  const dsd=Object.values(AN.byDS).sort((a,b)=>a.date.localeCompare(b.date)||a.subject.localeCompare(b.subject)).map(r=>[r.date,r.subject,r.sent,r.processed,pct(r.processed,r.sent),r.delivered,pct(r.delivered,r.processed),r.opened,pct(r.opened,r.delivered),r.bounced,r.dropped,r.spam]);
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([dsh,...dsd]),'By Day+Subject');
  const dh=['Date','Sent','Processed','Proc%','Delivered','Del%','Opened','Open%','Bounced','Dropped','Spam'];
  const dd=Object.values(AN.byD).sort((a,b)=>a.date.localeCompare(b.date)).map(r=>[r.date,r.sent,r.processed,pct(r.processed,r.sent),r.delivered,pct(r.delivered,r.processed),r.opened,pct(r.opened,r.delivered),r.bounced,r.dropped,r.spam]);
  dd.push(['OVERALL',o.sent,o.processed,pct(o.processed,o.sent),o.delivered,pct(o.delivered,o.processed),o.opened,pct(o.opened,o.delivered),o.bounced,o.dropped,o.spam]);
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([dh,...dd]),'By Day');
  const wh=['Week','Sent','Processed','Proc%','Delivered','Del%','Opened','Open%','Bounced','Dropped','Spam'];
  const wd=Object.values(AN.byW).sort((a,b)=>a.week.localeCompare(b.week)).map(r=>[r.week,r.sent,r.processed,pct(r.processed,r.sent),r.delivered,pct(r.delivered,r.processed),r.opened,pct(r.opened,r.delivered),r.bounced,r.dropped,r.spam]);
  wd.push(['OVERALL',o.sent,o.processed,pct(o.processed,o.sent),o.delivered,pct(o.delivered,o.processed),o.opened,pct(o.opened,o.delivered),o.bounced,o.dropped,o.spam]);
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([wh,...wd]),'By Week');
  const jh=['SG Message ID','CHCODE','Name','Product Type','Endo Batch','Email','Subject','Blast Date','Final Outcome','Ambiguous','Entry Type','Processed','Delivered','Opened','Bounced','Dropped','Spam Report','Entry TS','Delivered TS','Bounced TS','Opened TS','Spam TS'];
  const jd=MD.map(r=>[r.id,r.chcode,r.chname,r.product_type,r.endo,r.email,r.subject,r.blast_date,r.outcome,r.ambiguous,r.entry_type,r.processed,r.delivered,r.opened,r.bounced,r.dropped,r.spam,r.entry_ts,r.deli_ts,r.bou_ts,r.op_ts,r.spm_ts]);
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([jh,...jd]),'Journey Detail');
  
  const chh=['CHCODE','Name','Product','Endo','Sent','Processed','Proc%','Delivered','Del%','Opened','Open%','Bounced','Dropped','Spam','Best Outcome'];
  const chd=Object.values(AN.byCH).sort((a,b)=>b.sent-a.sent).map(r=>[r.chcode,r.name,r.product,r.endo,r.sent,r.processed,pct(r.processed,r.sent),r.delivered,pct(r.delivered,r.processed),r.opened,pct(r.opened,r.delivered),r.bounced,r.dropped,r.spam,r.best]);
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([chh,...chd]),'By CHCODE');
  
  // Date range filename
  const dates = [...new Set(MD.map(r => r.blast_date))].sort();
  const fmt = s => {
    const m = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
    const p = s.split('-'); return m[parseInt(p[1])-1] + p[2];
  };
  const range = dates.length ? `${fmt(dates[0])}-${fmt(dates[dates.length-1])}_` : '';
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`;
  XLSX.writeFile(wb, `Blast_Journey_${range}${stamp}.xlsx`);
}

window.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });