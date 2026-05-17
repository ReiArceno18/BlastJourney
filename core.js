// ── UTILS ──
function showErr(m){const e=document.getElementById('errBox');e.textContent=m;e.style.display='block';setTimeout(()=>e.style.display='none',7000);}
function setProg(p,m){document.getElementById('pgFill').style.width=p+'%';document.getElementById('progMsg').textContent=m;}
function readAB(f){return new Promise((r,e)=>{const rd=new FileReader();rd.onload=x=>r(x.target.result);rd.onerror=e;rd.readAsArrayBuffer(f);});}
function parseFN(n){const m=n.match(/^(\d{2})-(\d{2})-(\d{2})/);if(!m)return null;return`20${m[3]}-${m[2]}-${m[1]}`;}
function parseTS(raw){
  if(!raw)return{date:null,disp:null};
  const s=String(raw).replace('T',' ').replace(/\+\d{2}:\d{2}$/,'').trim();
  return{date:s.slice(0,10),disp:s.slice(0,19)};
}
function getDayName(ds){ return new Date(ds+'T00:00:00').toLocaleDateString('en-PH',{weekday:'long'}); }
function weekOf(ds){ 
  const d=new Date(ds+'T00:00:00'); const day=d.getDay(); 
  const mon=new Date(d); mon.setDate(d.getDate()-(day===0?6:day-1)); 
  const f=x=>x.toLocaleDateString('en-PH',{month:'short',day:'numeric'}); 
  const fri=new Date(mon); fri.setDate(mon.getDate()+4);
  return`${f(mon)} – ${f(fri)}`; 
}

// ── PROCESSING ──
async function run(){
  if(!BF.length)return showErr('Upload at least one blast file.');
  if(!EF)return showErr('Upload the email event file.');
  document.getElementById('runBtn').disabled=true;
  document.getElementById('progWrap').style.display='block';
  document.getElementById('upSummary').style.display='none';
  MD=[];BR=[];AN={};
  RENDERED = { perf: false, charts: false, journey: false, chcode: false };
  chartInstances.forEach(c => c.destroy()); chartInstances = [];

  try{
    setProg(5,`Reading ${BF.length} blast files...`);
    const skip=[];
    for(let i=0;i<BF.length;i++){
      const f=BF[i];const bd=parseFN(f.name);
      if(!bd){skip.push(f.name);continue;}
      const ab=await readAB(f);
      const wb=XLSX.read(ab,{type:'array'});
      const ws=wb.Sheets[wb.SheetNames[0]];
      const rows=XLSX.utils.sheet_to_json(ws,{header:1,defval:''});
      for(let r=1;r<rows.length;r++){
        const row=rows[r];
        const em=String(row[0]||'').trim().toLowerCase();
        const ch=String(row[1]||'').trim();
        if(!em||!ch)continue;
        BR.push({email:em,chcode:ch,chname:String(row[2]||'').trim(),product_type:String(row[4]||'').trim(),endo:String(row[5]||'').trim(),blast_date:bd});
      }
      setProg(5+Math.round((i/BF.length)*25),`Reading blast files... (${i+1}/${BF.length})`);
    }
    if(skip.length)showErr(`${skip.length} file(s) skipped (no DD-MM-YY): ${skip.slice(0,2).join(', ')}`);

    setProg(32,'Building lookup...');
    const bMap={};
    for(const r of BR){
      const k=`${r.email}|${r.blast_date}`;
      if(!bMap[k])bMap[k]=[];bMap[k].push(r);
    }
    const bLU={};
    for(const[k,rows]of Object.entries(bMap)){
      const uc=[...new Set(rows.map(r=>r.chcode))];
      bLU[k]={chcode:uc.join(' | '),chname:[...new Set(rows.map(r=>r.chname))].join(' | '),product_type:[...new Set(rows.map(r=>r.product_type))].join(' | '),endo:[...new Set(rows.map(r=>r.endo))].join(' | '),ambiguous:uc.length>1};
    }

    setProg(38,'Reading event file...');
    const eAB=await readAB(EF);
    const eWB=XLSX.read(eAB,{type:'array'});
    const sMap={};
    for(const n of eWB.SheetNames){
      const l=n.toLowerCase().replace(/[^a-z]/g,'');
      if(l.includes('process'))sMap.pro=n;
      else if(l.includes('drop'))sMap.drp=n;
      else if(l.includes('bounced')||l==='bounce')sMap.bou=n;
      else if(l.includes('deliver'))sMap.del=n;
      else if(l.includes('open'))sMap.op=n;
      else if(l.includes('spam'))sMap.spm=n;
    }
    function rdSheet(key){
      const sn=sMap[key];if(!sn)return{};
      const ws=eWB.Sheets[sn];
      const rows=XLSX.utils.sheet_to_json(ws,{header:1,defval:''});
      const res={};
      for(let r=1;r<rows.length;r++){
        const row=rows[r];const id=String(row[0]||'').trim();if(!id)continue;
        const ts=parseTS(String(row[6]||'').trim());
        res[id]={id,email:String(row[1]||'').trim().toLowerCase(),subject:String(row[2]||'').trim(),date:ts.date,disp:ts.disp};
      }
      return res;
    }
    const proM=rdSheet('pro'); const drpM=rdSheet('drp'); const delM=rdSheet('del');
    const bouM=rdSheet('bou'); const opM =rdSheet('op'); const spmM=rdSheet('spm');

    // Date Overlap Validation
    const blastDates = new Set(BR.map(r => r.blast_date));
    const evDates = new Set();
    [proM, drpM, delM, bouM, opM, spmM].forEach(m => { Object.values(m).forEach(ev => { if(ev.date) evDates.add(ev.date); }); });
    let overlap = false;
    for (let d of evDates) { if (blastDates.has(d)) { overlap = true; break; } }
    if (BR.length > 0 && evDates.size > 0 && !overlap) {
      if (!confirm("⚠️ Potential Date Mismatch: None of the message dates in the Event file overlap with your Blast file dates (DD-MM-YY from filenames). This will result in 0 matches.\n\nContinue anyway?")) {
        document.getElementById('runBtn').disabled = false;
        document.getElementById('progWrap').style.display = 'none';
        return;
      }
    }

    setProg(78,'Matching IDs...');
    const allIDs=new Set([...Object.keys(proM),...Object.keys(drpM),...Object.keys(spmM)]);
    for(const id of allIDs){
      const isPro=!!proM[id],isDrp=!!drpM[id];
      const base=proM[id]||drpM[id]||spmM[id];
      const eType=isPro?'PROCESSED':isDrp?'DROPPED':'SPAM (NO ENTRY)';
      const dTs=delM[id]?.disp||null,bTs=bouM[id]?.disp||null,oTs=opM[id]?.disp||null,sTs=spmM[id]?.disp||null;
      const lk=bLU[`${base.email}|${base.date}`]||null;
      let outcome;
      if(eType==='DROPPED')outcome='DROPPED';
      else if(eType==='SPAM (NO ENTRY)')outcome='SPAM REPORT';
      else if(sTs)outcome='SPAM REPORT';
      else if(oTs)outcome='OPENED';
      else if(dTs)outcome='DELIVERED';
      else if(bTs)outcome='BOUNCED';
      else outcome='PROCESSED ONLY';
      MD.push({id,chcode:lk?.chcode||'—',chname:lk?.chname||'—',product_type:lk?.product_type||'—',endo:lk?.endo||'—',email:base.email,subject:base.subject,blast_date:base.date,outcome,ambiguous:lk?.ambiguous?'YES':'NO',entry_type:eType,processed:isPro?'YES':'NO',delivered:dTs?'YES':'NO',opened:oTs?'YES':'NO',bounced:bTs?'YES':'NO',dropped:isDrp?'YES':'NO',spam:sTs?'YES':'NO',entry_ts:base.disp,deli_ts:dTs,bou_ts:bTs,op_ts:oTs,spm_ts:sTs,_s:base.disp||''});
    }
    MD.sort((a,b)=>a._s.localeCompare(b._s));

    setProg(88,'Computing analytics...'); computeAN();
    setProg(95,'Rendering summary...'); rUploadSummary();
    setProg(100,'Done!');
    setTimeout(()=>document.getElementById('progWrap').style.display='none',600);

    const now=new Date().toLocaleString('en-PH',{timeZone:'Asia/Manila'});
    document.getElementById('gStatus').textContent=`${MD.length.toLocaleString()} IDs · ${now}`;
    document.querySelector('.tabs').style.display='flex';
    document.querySelector('.tbtn[onclick*="upload"]').style.display='none';
    sw('performance', document.querySelector('.tbtn[onclick*="performance"]'));
    document.getElementById('resetBtn').style.display='flex';
    document.getElementById('dlAllBtn').style.display='flex';
    document.getElementById('runTime').textContent=now;
  }catch(e){showErr('Error: '+e.message);console.error(e);}
  document.getElementById('runBtn').disabled=false;
}

function computeAN(){
  const byDS={},byD={},byS={},byW={},byCH={};
  const openHeatmap = Array.from({ length: 7 }, () => Array(24).fill(0));
  const init=(o)=>({sent:0,processed:0,delivered:0,opened:0,bounced:0,dropped:0,spam:0,...o});
  const inc=(obj,r)=>{ if(r.processed==='YES')obj.processed++; if(r.delivered==='YES')obj.delivered++; if(r.opened==='YES')obj.opened++; if(r.bounced==='YES')obj.bounced++; if(r.dropped==='YES')obj.dropped++; if(r.spam==='YES')obj.spam++; };
  const outRank = {'OPENED':5, 'SPAM REPORT':4, 'DELIVERED':3, 'BOUNCED':2, 'DROPPED':1, 'PROCESSED ONLY':0};
  
  for(const r of BR){
    const ch = r.chcode;
    if(ch && ch !== '—') {
      if(!byCH[ch]) byCH[ch] = { chcode: ch, name: r.chname, product: r.product_type, endo: r.endo, attempts: 0, best: 'PROCESSED ONLY', ...init({}) };
      byCH[ch].sent++;
    }
  }

  for(const r of MD){
    const d=r.blast_date,s=r.subject||'(no subject)',w=weekOf(d),dk=`${d}|||${s}`;
    if(!byDS[dk])byDS[dk]=init({date:d,subject:s}); if(!byD[d])byD[d]=init({date:d}); if(!byS[s])byS[s]=init({subject:s}); if(!byW[w])byW[w]=init({week:w});
    inc(byDS[dk],r);inc(byD[d],r);inc(byS[s],r);inc(byW[w],r);

    const ch = r.chcode;
    if(ch && byCH[ch]) {
      byCH[ch].attempts++;
      inc(byCH[ch], r);
      if(outRank[r.outcome] > outRank[byCH[ch].best]) byCH[ch].best = r.outcome;
    }

    if(r.opened==='YES'&&r.op_ts){ const dt=new Date(r.op_ts.replace(' ','T')); if(!isNaN(dt.getTime())){ openHeatmap[(dt.getDay()+6)%7][dt.getHours()]++; } }
  }
  for(const r of BR){ const d=r.blast_date,w=weekOf(d); if(byD[d])byD[d].sent++; if(byW[w])byW[w].sent++; }
  for(const o of Object.values(byDS))o.sent=o.processed+o.dropped; for(const o of Object.values(byS))o.sent=o.processed+o.dropped;
  AN={byDS,byD,byS,byW,overall:{
    sent:BR.length,
    processed:MD.filter(r=>r.processed==='YES').length,
    delivered:MD.filter(r=>r.delivered==='YES').length,
    opened:MD.filter(r=>r.opened==='YES').length,
    bounced:MD.filter(r=>r.bounced==='YES').length,
    dropped:MD.filter(r=>r.dropped==='YES').length,
    spam:MD.filter(r=>r.spam==='YES').length,
    uniqueCH:new Set(MD.map(r=>r.chcode).filter(c=>c&&c!=='—')).size,
    ambiguous:MD.filter(r=>r.ambiguous==='YES').length,
    orphans:MD.filter(r=>r.entry_type==='SPAM (NO ENTRY)').length
  },
  byCH,
  openHeatmap};
}