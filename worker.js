importScripts('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
importScripts('utils.js');

// Helper to find indices based on headers
const findCols = (headers, targets) => {
  const map = {};
  if (!headers || !Array.isArray(headers)) { Object.keys(targets).forEach(k => map[k] = -1); return map; }
  const h = headers.map(v => String(v || '').trim().toLowerCase().replace(/[^a-z0-9]/g, ''));
  for (const [key, aliases] of Object.entries(targets)) {
    let foundIdx = -1;
    const targetAliases = aliases.map(a => a.toLowerCase().replace(/[^a-z0-9]/g, ''));

    // Priority 1: Exact Matches (Iterate over aliases first to respect provided order/priority)
    for (const alias of targetAliases) {
      const i = h.indexOf(alias);
      if (i !== -1) {
        foundIdx = i;
        break;
      }
    }

    // Priority 2: Substring Match Fallback (Iterate over aliases first)
    if (foundIdx === -1) {
      for (const alias of targetAliases) {
        if (alias.length < 3) continue;
        const i = h.findIndex(col => col.includes(alias));
        if (i !== -1) { foundIdx = i; break; }
      }
    }
    map[key] = foundIdx;
  }
  return map;
};

// Shared Memory-Safe CSV Generation
const generateCsvChunks = (data) => {
  const CHUNK_SIZE = 10000;
  const chunks = [];
  for (let i = 0; i < data.length; i += CHUNK_SIZE) {
    chunks.push(data.slice(i, i + CHUNK_SIZE).map(row => 
      row.map(cell => {
        const s = String(cell ?? '');
        return (s.includes(',') || s.includes('"') || s.includes('\n')) ? `"${s.replace(/"/g, '""')}"` : s;
      }).join(',')
    ).join('\r\n') + '\r\n');
  }
  return chunks;
};

onmessage = async function(e) {
  try {
    // Helper to read Blob as ArrayBuffer internally in Worker
    const readBuffer = (blob) => new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.onerror = rej;
      fr.readAsArrayBuffer(blob);
    });

    if (e.data.type === 'consolidate') {
      const { files } = e.data; // Now receiving File/Blob objects
      const masterRows = [];
      // New Format Headers + Blast Date column for tracking
      masterRows.push(['email', 'cc', 'bcc', 'CHCODE', 'chname', 'chname_format', 'product_type', 'endo', 'blast_date']);

      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        postMessage({ type: 'progress', pct: Math.round((i / files.length) * 100), msg: `Reading ${f.name}...` });
        const buffer = f.buffer || await readBuffer(f);
        
        // Extract date from filename (e.g. 05-06-26 -> 2026-06-05) then reformat to DD-MM-YY for output
        const rawDate = Utils.parseFN(f.name) || '';
        let fileDate = rawDate;
        if (rawDate) {
          const [y, m, d] = rawDate.split('-');
          fileDate = `${d}-${m}-${y.slice(-2)}`;
        }

        // Memory optimization: Disable unnecessary parsing features for consolidation
        let wb = XLSX.read(buffer, { 
          type: 'array', cellStyles: false, cellHTML: false, cellFormula: false, cellDates: true
        });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
        
        if (rows.length < 2) continue;

        // Adapt findCols to target the Consolidation schema
        const c = findCols(rows[0], {
          em: ['email', 'addr'],
          cc: ['cc'],
          bcc: ['bcc'],
          ch: ['chcode', 'customerid', 'code', 'account', 'cid'],
          nm: ['chname', 'name', 'customer', 'recipient', 'fullname', 'clientname'],
          nf: ['chnameformat', 'nameformat'],
          pr: ['product', 'lob', 'type', 'producttype', 'product_type'],
          en: ['endo', 'endorsement']
        });

        for (let r = 1; r < rows.length; r++) {
          const row = rows[r];
          const email = c.em !== -1 ? Utils.clean(row[c.em]).toLowerCase() : '';
          const chcode = c.ch !== -1 ? Utils.clean(row[c.ch]).toUpperCase() : '';
          
          if (!email && !chcode) continue; // Skip empty rows

          masterRows.push([
            email,
            c.cc !== -1 ? Utils.clean(row[c.cc]) : '',
            c.bcc !== -1 ? Utils.clean(row[c.bcc]) : '',
            chcode,
            c.nm !== -1 ? Utils.clean(row[c.nm]) : '',
            c.nf !== -1 ? Utils.clean(row[c.nf]) : '',
            c.pr !== -1 ? Utils.clean(row[c.pr]) : '',
            c.en !== -1 ? Utils.clean(row[c.en]) : '',
            fileDate // Injected date from filename
          ]);
        }
        if (wb.SheetNames) wb.SheetNames.forEach(n => delete wb.Sheets[n]);
        wb = null;
        if (i % 5 === 0) await new Promise(r => setTimeout(r, 0));
      }

      postMessage({ type: 'progress', pct: 95, msg: 'Generating CSV string...' });

      self.postMessage({ type: 'done', chunks: generateCsvChunks(masterRows) });
      return;
    }

    if (e.data.type === 'formatMobile') {
      const { buffer, colIdx, format, genRej } = e.data;
      let wb = XLSX.read(buffer, { type: 'array', cellStyles: false, cellHTML: false, cellFormula: false, cellDates: true });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
      
      if (rows.length < 1) {
        postMessage({ type: 'error', msg: 'File is empty' });
        return;
      }

      const validRows = [];
      const rejRows = [];
      
      // Create structured headers for both files
      const baseHeaders = [...rows[0]];
      const formattedHeaders = [...baseHeaders];
      formattedHeaders.splice(colIdx + 1, 0, 'Formatted Mobile');
      validRows.push(formattedHeaders);
      
      if (genRej) {
        const rejHeaders = [...formattedHeaders];
        rejHeaders.push('Rejection Reason');
        rejRows.push(rejHeaders);
      }

      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const raw = Utils.clean(row[colIdx]);
        
        if (!raw) {
          if (genRej) {
            const emptyRow = [...row];
            emptyRow.splice(colIdx + 1, 0, '—');
            rejRows.push([...emptyRow, 'Empty Field']);
          }
          continue;
        }

        // 1. Normalize: Strip everything but digits
        let digits = raw.replace(/\D/g, '');

        // 2. PH Standardize to 639...
        if (digits.startsWith('09') && digits.length === 11) {
          digits = '63' + digits.slice(1);
        } else if (digits.startsWith('9') && digits.length === 10) {
          digits = '63' + digits;
        }

        // 3. Validate
        let isValid = (digits.length === 12 && digits.startsWith('639'));
        
        if (isValid) {
          // 4. Format based on user choice
          let formatted = String(digits);
          if (format === '+639') formatted = '+' + digits;
          else if (format === '09') formatted = '0' + digits.slice(2);
          
          row.splice(colIdx + 1, 0, formatted);
          validRows.push(row);
        } else {
          if (genRej) {
            let reason = digits.length !== 12 ? `Invalid Length (${digits.length} digits)` : 'Invalid PH Prefix';
            // Maintain column alignment in rejections report
            const rejRow = [...row];
            rejRow.splice(colIdx + 1, 0, '—'); 
            rejRow.push(reason);
            rejRows.push(rejRow);
          }
        }
      }

      const vCount = validRows.length - 1;
      const rCount = rejRows.length - (genRej ? 1 : 0);

      // GC Hint: Cleanup workbook before returning
      if (wb.SheetNames) wb.SheetNames.forEach(n => delete wb.Sheets[n]);
      wb = null;

      self.postMessage({ 
        type: 'done', 
        validCount: vCount,
        rejCount: rCount,
        validRows,
        rejRows
      });
      return;
    }

    // Only proceed with main processing if file data is provided
    if (!e.data.blastData) return;

  const { blastData, dbData, eventData, bcrmData, replyData } = e.data; // Blobs
  const br = [];
  const dbUniverse = {};
  const emailToCH = {};
  const replies = [];
  const skip = [];
  const yieldFreq = blastData.length > 50 ? 1 : 3;

  // PHASE 1: Master Database Parsing (The Anchor)
  for (let i = 0; i < (dbData || []).length; i++) {
    const f = dbData[i];
    const buffer = await readBuffer(f);
    try {
      let wb = XLSX.read(buffer, { 
        type: 'array', cellStyles: false, cellHTML: false, cellFormula: false, cellDates: true
      });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
      const c = findCols(rows[0], {
        ch: ['chcode', 'customerid', 'code'],
        nm: ['chname', 'name', 'customer'],
        em: ['email'],
        ed: ['endorsementdate', 'endodate'],
        pd: ['pulloutdate', 'podate'],
        pr: ['product', 'lob', 'type', 'producttype']
      });

      for (let r = 1; r < rows.length; r++) {
        const row = rows[r];
        const ch = c.ch !== -1 ? Utils.clean(row[c.ch]).toUpperCase() : '';
        if (!ch) continue;
        
        const edRaw = row[c.ed], pdRaw = row[c.pd];
        const ed = Utils.parseTS(edRaw).date;
        const pd = Utils.parseTS(pdRaw).date;
        const email = Utils.clean(row[c.em]).toLowerCase();

        // Handle growth: if CHCODE already exists, we might want the latest endorsement
        if (!dbUniverse[ch] || (ed && ed > dbUniverse[ch].endoDate)) {
          if (email) emailToCH[email] = ch;
          dbUniverse[ch] = {
            chcode: ch,
            name: Utils.clean(row[c.nm]),
            email: email,
            product: Utils.clean(row[c.pr]),
            endoDate: ed,
            pulloutDate: pd,
            isInventory: true
          };
        }
      }
      // GC Hint: Release SheetJS objects immediately
      if (wb.SheetNames) wb.SheetNames.forEach(n => delete wb.Sheets[n]);
      wb = null;
    } catch (err) { skip.push(`${f.name} (DB Read Error)`); }
    postMessage({ type: 'progress', pct: 5, msg: `Parsing Master DB...` });
  }

  // PHASE 2: Sequential Parsing
  for (let i = 0; i < blastData.length; i++) {
    const f = blastData[i];
    const buffer = await readBuffer(f);
    const bd = Utils.parseFN(f.name);
    
    try {
      let wb = XLSX.read(buffer, { type: 'array', cellStyles: false, cellHTML: false, cellFormula: false, cellDates: true });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });

      if (rows.length < 2) continue;
      const c = findCols(rows[0], {
        em: ['email', 'addr'],
        ch: ['chcode', 'customerid', 'code', 'account', 'cid'],
        nm: ['chname', 'name', 'customer', 'recipient', 'fullname', 'clientname'],
        pr: ['product', 'lob', 'type', 'producttype'],
        en: ['endo', 'endorsement'],
        dt: ['blastdate', 'senddate', 'sentdate', 'blast']
      });

      // Immediate validation: if no date in filename AND no date column found
      if (!bd && c.dt === -1) {
        skip.push(`${f.name} (Missing date source: filename or column)`);
        continue;
      }

      let fileHasValidRows = false;
      for (let r = 1; r < rows.length; r++) {
        const row = rows[r];
        const em = c.em !== -1 ? Utils.clean(row[c.em]).toLowerCase() : '';
        const ch = c.ch !== -1 ? Utils.clean(row[c.ch]).toUpperCase() : '';
        if (!em || !ch) continue;

        // Determine Blast Date: Priority to column, fallback to filename
        let rowDate = bd;
        if (c.dt !== -1 && row[c.dt] != null && row[c.dt] !== '') {
          let dtVal = row[c.dt];
          // Fix: XLSX auto-converts date strings (DD/MM/YY) to Date objects using
          // US locale (MM/DD), swapping day and month. Retrieve original cell text
          // from the worksheet to let parseTS handle DD/MM correctly.
          if (typeof dtVal !== 'string') {
            const cellRef = XLSX.utils.encode_cell({r: r, c: c.dt});
            const cell = ws[cellRef];
            if (cell && cell.w) dtVal = cell.w;
          }
          const p = Utils.parseTS(dtVal);
          if (p.date) rowDate = p.date;
        }

        if (!rowDate) continue; 
        fileHasValidRows = true;
        const name = c.nm !== -1 ? Utils.clean(row[c.nm]) : '';
        const prod = c.pr !== -1 ? Utils.clean(row[c.pr]) : '';
        const endo = c.en !== -1 ? Utils.clean(row[c.en]) : '';
        br.push({ email: em, chcode: ch, chname: name, product_type: prod, endo: endo, blast_date: rowDate });
      }
      if (!fileHasValidRows) skip.push(`${f.name} (Column identified but no valid dates found in rows)`);
      // GC Hint
      if (wb.SheetNames) wb.SheetNames.forEach(n => delete wb.Sheets[n]);
      wb = null;
    } catch (err) {
      skip.push(`${f.name} (Read Error)`);
    }

    postMessage({ type: 'progress', pct: 10 + Math.round((i / blastData.length) * 25), msg: `Parsing blast files... (${i + 1}/${blastData.length})` });
    if (i % yieldFreq === 0) await new Promise(r => setTimeout(r, 0));
  }

  // Ensure blast records are chronological for accurate pointer-based fuzzy matching
  br.sort((a, b) => a.blast_date.localeCompare(b.blast_date));

  // PHASE 3: BCRM Parsing
  const bcrmLookup = {};
  for (let i = 0; i < bcrmData.length; i++) {
    const f = bcrmData[i];
    const buffer = await readBuffer(f);
    postMessage({ type: 'progress', pct: 35, msg: `Parsing BCRM file... (${i + 1}/${bcrmData.length})` });
    try {
      let wb = XLSX.read(buffer, { 
        type: 'array', cellStyles: false, cellHTML: false, cellFormula: false, cellDates: true
      });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
      if (rows.length < 2) continue;

      const c = findCols(rows[0], {
        ch: ['chcode', 'customerid', 'code'],
        st: ['status'],
        sst: ['substatus'],
        nt: ['note'],
        ts: ['agenttimestamp', 'timestamp', 'effortdate', 'resultdate']
      });

      for (let r = 1; r < rows.length; r++) {
        const row = rows[r];
        const ch = c.ch !== -1 ? Utils.clean(row[c.ch]).toUpperCase() : '';
        if (!ch) continue;

        const tsRaw = c.ts !== -1 ? row[c.ts] : null;
        const ts = Utils.parseTS(tsRaw);
        const entry = {
          status: c.st !== -1 ? Utils.clean(row[c.st]) : 'Unknown',
          subStatus: c.sst !== -1 ? Utils.clean(row[c.sst]) : '',
          note: c.nt !== -1 ? Utils.clean(row[c.nt]) : '',
          ts: ts.disp,
          _rawTs: tsRaw
        };

        // Store multiple efforts, but keep latest indexed
        if (!bcrmLookup[ch]) bcrmLookup[ch] = [];
        bcrmLookup[ch].push(entry);
      }
      // GC Hint
      if (wb.SheetNames) wb.SheetNames.forEach(n => delete wb.Sheets[n]);
      wb = null;
    } catch (err) {
      skip.push(`${f.name} (BCRM Read Error)`);
    }
  }
  // Sort each CHCODE's efforts by date asc (Earliest First)
  for (const ch in bcrmLookup) {
    bcrmLookup[ch].sort((a,b) => (a.ts > b.ts ? 1 : -1));
  }

  // PHASE 3.5: Reply Parsing
  for (let i = 0; i < (replyData || []).length; i++) {
    const f = replyData[i];
    const buffer = await readBuffer(f);
    try {
      let wb = XLSX.read(buffer, { type: 'array', cellStyles: false, cellHTML: false, cellFormula: false, cellDates: true });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
      const c = findCols(rows[0], {
        em: ['sender', 'from', 'email'],
        sb: ['subject'],
        bd: ['latest_body', 'body'],
        st: ['status'],
        ts: ['date_created', 'date_create', 'date', 'received', 'timestamp']
      });

      for (let r = 1; r < rows.length; r++) {
        const row = rows[r];
        const sender = c.em !== -1 ? Utils.clean(row[c.em]).toLowerCase() : '';
        if (!sender) continue;
        
        // Noise Filtering: Ignore bank-side and automated tools
        if (sender.includes('hsbc') || sender.includes('tradeshift') || sender.includes('grammarly')) continue;
        
        const subj = c.sb !== -1 ? Utils.clean(row[c.sb]) : '';
        const bodyText = c.bd !== -1 ? Utils.clean(row[c.bd]) : '';
        const isReply = /^(re|aw|fwd):/i.test(subj);
        const tsRaw = c.ts !== -1 ? row[c.ts] : null;
        const ts = Utils.parseTS(tsRaw);
        const status = c.st !== -1 ? Utils.clean(row[c.st]) : 'Inbox';

        // Lookup CHCODE via Email (Database Anchor)
        let ch = emailToCH[sender] || '—';
        
        // Fallback: Regex for CHCODE in subject if email lookup fails
        if (ch === '—') {
          const match = subj.match(/HSBC-[A-Z0-9]+/i);
          if (match) ch = match[0].toUpperCase();
        }

        replies.push({
          sender, subject: subj, isReply, status,
          body: bodyText,
          ts: ts.disp, date: ts.date, chcode: ch,
          name: ch !== '—' ? (dbUniverse[ch]?.name || '—') : '—'
        });
      }
      if (wb.SheetNames) wb.SheetNames.forEach(n => delete wb.Sheets[n]);
      wb = null;
    } catch (err) { skip.push(`${f.name} (Reply Read Error)`); }
    postMessage({ type: 'progress', pct: 38, msg: `Parsing Replies...` });
  }

  // Building Lookup (Fix 2: Pointer implementation)
  postMessage({ type: 'progress', pct: 36, msg: 'Building pointer lookups...' });
  const bPool = {};
  const eMap = {};
  const blastDates = new Set();

  for (const r of br) {
    const k = `${r.email}|${r.blast_date}`;
    blastDates.add(r.blast_date);
    if (!bPool[k]) bPool[k] = { rows: [], i: 0 };
    bPool[k].rows.push(r);
    if (!eMap[r.email]) eMap[r.email] = { rows: [], i: 0 };
    eMap[r.email].rows.push(r);
  }

  postMessage({ type: 'progress', pct: 40, msg: 'Reading event file...' });
  const sMap = {};
  const sources = [];

  for (let i = 0; i < eventData.length; i++) {
    const f = eventData[i];
    const buffer = await readBuffer(f);
    const isCsv = f.name.toLowerCase().endsWith('.csv');
    postMessage({ type: 'progress', pct: 40, msg: `Reading event file: ${f.name}...` });
    
    // Consistently use low-memory parsing options
    let eWB = XLSX.read(buffer, { 
      type: 'array', cellStyles: false, cellHTML: false, cellFormula: false, cellDates: true
    });
    
    if (isCsv) {
      sources.push({ name: f.name, ws: eWB.Sheets[eWB.SheetNames[0]] });
    } else {
      eWB.SheetNames.forEach(n => {
        sources.push({ name: n, ws: eWB.Sheets[n] });
        delete eWB.Sheets[n]; // Release sheet from workbook memory immediately
      });
    }
    // GC Hint: Remove sheet references from the workbook object before nulling
    eWB.SheetNames.forEach(n => delete eWB.Sheets[n]);
    eWB = null; 
  }

  // PHASE 4: Unified Event Parsing (Handles both separate sheets and single mixed sheets)
  const proM = {}, drpM = {}, delM = {}, bouM = {}, opM = {}, spmM = {};
  
  for (let i = 0; i < sources.length; i++) {
    const src = sources[i];
    postMessage({ type: 'progress', pct: 40 + Math.round((i / sources.length) * 38), msg: `Parsing event source: ${src.name}...` });
    
    const ws = src.ws;
    if (!ws) continue;
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
    if (rows.length < 2) continue;

    const c = findCols(rows[0], {
      id: ['sgmessageid', 'messageid', 'sgid', 'id'], // Prioritize message_id over event_id
      em: ['email', 'recipient'],
      sb: ['subject', 'subjectline'],
      ts: ['timestamp', 'created', 'time'],
      ev: ['event', 'type'] // Key for combined/mixed event exports
    });

    // Determine fallback category from sheet/file name if no "event" column is present
    let fallbackCat = null;
    const l = src.name.toLowerCase().replace(/[^a-z]/g, '');
    if (l.includes('process')) fallbackCat = 'processed';
    else if (l.includes('drop') || l.includes('defer')) fallbackCat = 'dropped';
    else if (l.includes('bounc')) fallbackCat = 'bounce';
    else if (l.includes('deliv')) fallbackCat = 'delivered';
    else if (l.includes('open') || l.includes('click')) fallbackCat = 'open';
    else if (l.includes('spam')) fallbackCat = 'spam';

    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      const mid = c.id !== -1 ? Utils.clean(row[c.id]) : '';
      const midL = mid.toLowerCase();
      if (!mid || midL === 'message id' || midL === 'sg message id' || midL === 'sg id') continue;
      
      const tsVal = (c.ts !== -1 && row[c.ts] != null && row[c.ts] !== '') ? row[c.ts] : '';
      const ts = Utils.parseTS(tsVal);

      // Determine event type: Row-level column takes priority over sheet-name fallback
      const evRaw = (c.ev !== -1 && row[c.ev]) ? Utils.clean(row[c.ev]).toLowerCase() : fallbackCat;
      if (!evRaw) continue;

      let target = null;
      if (evRaw.includes('process')) target = proM;
      else if (evRaw.includes('drop') || evRaw.includes('defer')) target = drpM;
      else if (evRaw.includes('deliv')) target = delM;
      else if (evRaw.includes('open') || evRaw.includes('click')) target = opM;
      else if (evRaw.includes('bounc')) target = bouM;
      else if (evRaw.includes('spam')) target = spmM;
      
      if (!target) continue;

      if (target[mid]) {
        if (target === opM) target[mid].hits++;
        // Ensure we keep the EARLIEST timestamp for accurate TTO
        if (ts.disp && ts.disp < target[mid].disp) {
          target[mid].date = ts.date;
          target[mid].disp = ts.disp;
        }
        continue;
      }
      target[mid] = { 
        id: mid, 
        email: c.em !== -1 ? Utils.clean(row[c.em]).toLowerCase() : '', 
        // Edge Case Fix: Normalize subject at source to prevent event-linkage fragmentation
        subject: c.sb !== -1 ? Utils.clean(row[c.sb]).replace(/\s+/g, ' ') : '(no subject)', 
        date: ts.date, 
        disp: ts.disp, 
        hits: 1 
      };
    }
    // GC Hint: Explicitly delete sheet reference to release memory immediately
    if (src.ws) delete src.ws;
    sources[i] = null;
  }
  sources.length = 0; 

  // Overlap Validation
  const evDates = new Set();
  [proM, drpM, delM, bouM, opM, spmM].forEach(m => { 
    for (let id in m) {
      if (m[id].date) evDates.add(m[id].date);
    }
  });
  let overlap = false;
  for (let d of evDates) { if (blastDates.has(d)) { overlap = true; break; } }
  if (br.length > 0 && evDates.size > 0 && !overlap) {
    postMessage({ type: 'overlapCheck', msg: "⚠️ Potential Date Mismatch: None of the message dates in the Event file overlap with your Blast file dates. Continue?" });
    await new Promise(r => {
      const listener = (msg) => { 
        if (msg.data.type === 'continue') r(); 
      };
      self.addEventListener('message', listener, { once: true });
    });
  }

  const md = [];
  const allIDs = new Set();
  [proM, drpM, delM, bouM, opM, spmM].forEach(m => { for (let id in m) allIDs.add(id); });

  let count = 0;
  postMessage({ type: 'progress', pct: 78, msg: 'Matching records...' });

  for (const id of allIDs) {
    const isPro = !!proM[id], isDrp = !!drpM[id], isSpm = !!spmM[id], isOp = !!opM[id];
    const base = proM[id] || drpM[id] || delM[id] || bouM[id] || opM[id] || spmM[id];
    const key = `${base.email}|${base.date}`;
    let matchedRow = null;
    let isFallback = false;

    if (bPool[key] && bPool[key].i < bPool[key].rows.length) {
      matchedRow = bPool[key].rows[bPool[key].i++];
    } else {
      // Edge Case Fix: Fuzzy Date Matching
      // If exact date fails (midnight sends), check if this email exists in blast +/- 1 day
      // before falling back to the "Historical" orphan logic.
      isFallback = true;
      const pool = eMap[base.email];
      if (pool) {
        // Skip blast records that are already matched to an event
        while (pool.i < pool.rows.length && pool.rows[pool.i]._m) {
          pool.i++;
        }
        if (pool.i < pool.rows.length) {
          // Take the next available blast record for this email
          matchedRow = pool.rows[pool.i++];
        }
      }
    }

    if (matchedRow) {
      matchedRow._m = true;
    }

      const isOrphan = !matchedRow;
    if (!isFallback) isFallback = !!(matchedRow && matchedRow.blast_date !== base.date);
    const isHist = isOrphan || isFallback;
    let eType = isPro ? (isHist ? 'PROCESSED (HISTORICAL)' : 'PROCESSED') : isDrp ? (isHist ? 'DROPPED (HISTORICAL)' : 'DROPPED') : isSpm ? (isHist ? 'SPAM (HISTORICAL)' : 'SPAM') : isOp ? (isHist ? 'OPEN (HISTORICAL)' : 'OPEN') : delM[id] ? (isHist ? 'DELIVERED (HISTORICAL)' : 'DELIVERED') : (isHist ? 'BOUNCED (HISTORICAL)' : 'BOUNCED');

    const dTs = delM[id]?.disp || null, bTs = bouM[id]?.disp || null, oTs = opM[id]?.disp || null, sTs = spmM[id]?.disp || null;
    const tto = (oTs && isPro) ? Utils.getTTO(base.disp, oTs) : null;
    let outcome = isDrp ? 'DROPPED' : isSpm ? 'SPAM REPORT' : oTs ? 'OPENED' : dTs ? 'DELIVERED' : bTs ? 'BOUNCED' : 'PROCESSED ONLY';

    const prod = matchedRow?.product_type || (matchedRow?.chcode && dbUniverse[matchedRow.chcode]?.product) || '—';

    const finalCH = matchedRow?.chcode || emailToCH[base.email] || '—';
    const finalName = matchedRow?.chname || (emailToCH[base.email] ? dbUniverse[emailToCH[base.email]].name : '—');

    md.push({ id, chcode: finalCH, chname: finalName, product_type: prod, endo: matchedRow?.endo || '—', email: base.email, subject: base.subject || '(no subject)', blast_date: base.date, outcome, entry_type: eType, processed: isPro ? 'YES' : 'NO', delivered: dTs ? 'YES' : 'NO', opened: oTs ? 'YES' : 'NO', hits: opM[id]?.hits || 0, bounced: bTs ? 'YES' : 'NO', dropped: isDrp ? 'YES' : 'NO', spam: sTs ? 'YES' : 'NO', entry_ts: base.disp, deli_ts: dTs, bou_ts: bTs, op_ts: oTs, spm_ts: sTs, tto, _s: base.disp || '' });

    if (++count % 10000 === 0) {
      // GC Hint: Periodic check to ensure we aren't leaking memory during matching
      if (count % 50000 === 0) {
         // Small delay to allow the browser to breathe and perform GC
         await new Promise(r => setTimeout(r, 10));
      }
      postMessage({ type: 'progress', pct: 78 + Math.round((count / allIDs.size) * 10), msg: `Matching records... (${count.toLocaleString()})` });
      await new Promise(r => setTimeout(r, 0));
    }
  }
  postMessage({ type: 'progress', pct: 88, msg: 'Sorting journey data...' });
  md.sort((a, b) => {
    const va = a._s || '', vb = b._s || '';
    if (va < vb) return -1;
    if (va > vb) return 1;
    return 0;
  });

  // Analytics
  postMessage({ type: 'progress', pct: 92, msg: 'Calculating final metrics...' });
  const baseAn = { byCH: {}, byD: {}, byW: {}, byM: {}, byDoW: {} };
  const initAn = (o) => ({ sent: 0, processed: 0, delivered: 0, opened: 0, tailOpened: 0, totalHits: 0, bounced: 0, dropped: 0, spam: 0, sumTTO: 0, cntTTO: 0, ...o });
  
  // Initialize Analytics from Master DB (The Anchor)
  // This ensures accounts with 0 efforts still appear in Penetration reports
  for (const ch in dbUniverse) {
    const entry = dbUniverse[ch];
    baseAn.byCH[ch] = {
      chcode: ch,
      name: entry.name,
      product: entry.product,
      endoDate: entry.endoDate,
      pulloutDate: entry.pulloutDate,
      isInventory: true,
      attempts: 0, 
      best: '—',
      ...initAn({})
    }; 
  }

  for (let i = 0; i < 7; i++) baseAn.byDoW[i] = initAn({ dow: i });

  // Map Blast Records to Analytics
  for (const r of br) {
    const ch = r.chcode, d = r.blast_date, w = Utils.weekOf(d), m = d.slice(0, 7);
    const dow = d ? new Date(d + 'T00:00:00+08:00').getDay() : null;
    if (ch && ch !== '—') {
      if (!baseAn.byCH[ch]) baseAn.byCH[ch] = { chcode: ch, name: r.chname, product: r.product_type, endo: r.endo, attempts: 0, best: 'PROCESSED ONLY', ...initAn({}) };
      baseAn.byCH[ch].sent++;
    }
    if (!baseAn.byD[d]) baseAn.byD[d] = initAn({ date: d }); baseAn.byD[d].sent++;
    if (!baseAn.byW[w]) baseAn.byW[w] = initAn({ week: w }); baseAn.byW[w].sent++;
    if (!baseAn.byM[m]) baseAn.byM[m] = initAn({ month: m }); baseAn.byM[m].sent++;
    if (dow !== null && !isNaN(dow)) baseAn.byDoW[dow].sent++;
  }

  // Attach BCRM data to ALL known accounts (Anchor or Blast-discovered)
  const matchedBcrmKeys = new Set();
  for (const ch in bcrmLookup) {
    if (baseAn.byCH[ch]) {
      matchedBcrmKeys.add(ch);
      baseAn.byCH[ch].bcrmEfforts = bcrmLookup[ch];
      const latest = bcrmLookup[ch][bcrmLookup[ch].length - 1];
      baseAn.byCH[ch].bcStatus = latest.status;
      baseAn.byCH[ch].bcSubStatus = latest.subStatus;
      baseAn.byCH[ch].bcNote = latest.note;
      baseAn.byCH[ch].bcAgentTS = latest.ts;
    }
  }

  const bcrmOnly = [];
  for (const ch in bcrmLookup) {
    if (!matchedBcrmKeys.has(ch)) {
      const latest = bcrmLookup[ch][bcrmLookup[ch].length - 1];
      // Send the full history so BCRM Detail tab can show the timeline for orphans
      bcrmOnly.push({ chcode: ch, status: latest.status, subStatus: latest.subStatus, note: latest.note, ts: latest.ts, history: bcrmLookup[ch] });
    }
  }

  // CHUNKED TRANSFER: Handle 1M+ rows by sending segments
  const CHUNK_SIZE = 50000;
  const meta = { br, baseAn, bcrmOnly, replies, skipCount: skip.length };

  if (md.length === 0) {
    // Ensure process completes even if no matches are found
    self.postMessage({ type: 'chunk', data: { mdChunk: [], isLast: true, meta } });
  } else {
    for (let i = 0; i < md.length; i += CHUNK_SIZE) {
      const chunk = md.slice(i, i + CHUNK_SIZE);
      const isLast = (i + CHUNK_SIZE) >= md.length;
      self.postMessage({ 
        type: 'chunk', 
        data: { 
          mdChunk: chunk, 
          isLast, 
          meta: isLast ? meta : null 
        } 
      });
    }
  }

  md.length = 0; // Explicitly empty for GC
  } catch (err) {
    postMessage({ type: 'error', msg: 'Processing Error: ' + err.message });
  }
};