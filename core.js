// ── STATE ──
const State = {
  // Raw Data
  files: { blast: [], event: [], bcrm: [], database: [], replies: [] },
  data: { master: [], rawBlasts: [], bcrmOnly: [], replies: [], idMap: new Map() },

  // Analytics
  analytics: { current: {}, base: { byCH: {}, byD: {}, byW: {}, byM: {}, byDoW: {} } },

  // View States
  journey: {
    filtered: [], page: 1, search: '', type: 'ALL',
    start: '', end: '', sort: { f: 'entry_ts', d: 1 }, debounce: null
  },
  chcode: {
    filtered: [], page: 1, search: '',
    sort: { f: 'avgHits', d: -1 }, debounce: null
  },
  ap: {
    filtered: [], page: 1, search: '', status: 'ALL',
    mode: 'detailed', sort: { f: 'bcStatus', d: 1 }, debounce: null
  },
  bcrm: {
    filtered: [], page: 1, search: '', status: 'ALL',
    sort: { f: 'lastTs', d: -1 }, debounce: null
  },
  subjects: {
    search: '', sort: 'vol', grouping: true, monthFilter: 'ALL', page: 1, debounce: null
  },
  subjectInsights: {
    trendSelection: [], debounce: null
  },
  perfDay: {
    sort: { f: 'date', d: 1 },
    subSort: { f: 'processed', d: -1 }
  },
  replies: {
    filtered: [], page: 1, search: '', status: 'ALL', debounce: null
  },

  // Global UI
  chartInstances: [],
  RENDERED: { performance: false, charts: false, journey: false, chcode: false, bcrm: false, ap: false, replies: false },
  LAST_COMPUTED: '',
  PAGE_SIZE: 25
};

// ── UTILS ──
function showErr(m) { const e = document.getElementById('errBox'); e.textContent = m; e.style.display = 'block'; setTimeout(() => e.style.display = 'none', 7000); }
function setProg(p, m) { document.getElementById('pgFill').style.width = p + '%'; document.getElementById('progMsg').textContent = m; }

function readAB(f) { return new Promise((r, e) => { const rd = new FileReader(); rd.onload = x => r(x.target.result); rd.onerror = e; rd.readAsArrayBuffer(f); }); }

// ── SHARED UI BADGES ──
function badge(type, value, opts = {}) {
  const maps = {
    outcome: { 'OPENED': ['b-op', '🟢'], 'DELIVERED': ['b-dl', '🔵'], 'PROCESSED ONLY': ['b-pr', '🟠'], 'BOUNCED': ['b-bo', '🔴'], 'DROPPED': ['b-dr', '⚪'], 'SPAM REPORT': ['b-sp', '⚠️'], '—': ['b-na', '—'] },
    yn: { 'YES': ['b-yes', ''], 'NO': ['b-no', ''] },
    status: { 'EXPIRED': ['b-dr', ''], 'PENDING': ['b-pr', ''], 'WORKABLE': ['b-op', ''], 'HANDLED': ['b-dl', ''] }
  };
  const info = (maps[type] && maps[type][value]) || ['b-na', ''];
  const icon = opts.icon || info[1];
  const iconSpan = icon ? `<span style="font-size:10px;margin-right:4px">${icon}</span>` : '';
  return `<span class="badge ${info[0]}">${iconSpan}${value || '—'}</span>`;
}

function obadge(v) { return badge('outcome', v); }
function rBadge(n, d, t) { return rRate(n, d, t); }
function yn(v) { return badge('yn', v); }

function rRate(n, d, t) {
  const denom = parseFloat(d);
  if (!denom || isNaN(denom)) return '—';
  const p = (n / denom) * 100; let c = 'rt-md';
  if (t === 'del') c = p >= 96 ? 'rt-hi' : 'rt-lo';
  else if (t === 'op') c = p >= 40 ? 'rt-hi' : p >= 20 ? 'rt-warn' : 'rt-lo';
  else if (t === 'neg') c = p > 5 ? 'rt-lo' : p > 2 ? 'rt-md' : 'rt-hi';
  return `<div style="display:flex;flex-direction:column;align-items:flex-end"><span class="rt ${c}">${p.toFixed(1)}%</span></div>`;
}

function tsCell(v) { return v ? `<span style="color:var(--text2);font-family:'DM Mono',monospace;font-size:10px">${v}</span>` : '<span style="color:var(--text3)">—</span>'; }

/** Shared Pagination Renderer */
function renderPagination(current, totalItems, pageSize, onGo) {
  const pages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (pages <= 1) return '';
  const pns = new Set([1, pages, current - 1, current, current + 1].filter(p => p >= 1 && p <= pages));
  let h = `<button class="pb" onclick="${onGo}(${current - 1})" ${current === 1 ? 'disabled' : ''}>‹</button>`;
  let last = 0;
  for (const p of [...pns].sort((a, b) => a - b)) {
    if (last && p > last + 1) h += `<span style="color:var(--text3)">…</span>`;
    h += `<button class="pb ${p === current ? 'active' : ''}" onclick="${onGo}(${p})">${p}</button>`; last = p;
  }
  h += `<button class="pb" onclick="${onGo}(${current + 1})" ${current === pages ? 'disabled' : ''}>›</button><span class="pgi" style="margin-left:10px">${current}/${pages}</span>`;
  return h;
}

// ── PROCESSING ──
async function run() {
  if (!State.files.blast.length) return showErr('Upload at least one blast file.');
  if (!State.files.event.length) return showErr('Upload the email event file(s).');
  document.getElementById('runBtn').disabled = true;
  document.getElementById('progWrap').style.display = 'block';
  document.getElementById('upSummary').style.display = 'none';

  // Explicitly nullify large arrays before re-initializing to help GC
  State.data.master = State.data.master || [];
  State.data.rawBlasts = State.data.rawBlasts || [];
  if (State.data.master.length && (!State.data.idMap || !State.data.idMap.size)) {
    setProg(5, 'Rebuilding lookup map...');
    State.data.idMap = new Map();
    State.data.master.forEach((r, i) => State.data.idMap.set(r.id, i));
  }
  State.analytics.current = {};

  State.RENDERED = { performance: false, charts: false, journey: false, chcode: false, bcrm: false, ap: false, replies: false };
  State.chartInstances.forEach(c => c.destroy()); State.chartInstances = [];

  try {
    // SMART UPLOAD: Pass File objects directly to avoid massive RAM spike in main thread
    const blastData = State.files.blast;
    const dbData = State.files.database;
    const bcrmData = State.files.bcrm;
    const eventData = State.files.event;
    const replyData = State.files.replies;
    const incl = document.getElementById('inclOrphans')?.checked ?? true;

    setProg(10, 'Handing off to worker...');
    const worker = new Worker('worker.js');
    worker.onerror = (err) => {
      showErr(err.message || 'Unknown worker error');
      document.getElementById('runBtn').disabled = false;
      document.getElementById('progWrap').style.display = 'none';
      worker.terminate();
    };

    // Zero-copy transfer of all ArrayBuffers
    worker.postMessage({ blastData, dbData, eventData, bcrmData, replyData, incl });

    worker.onmessage = async (e) => {
      const { type, pct, msg, data } = e.data;

      if (type === 'progress') setProg(pct, msg);

      if (type === 'overlapCheck') {
        if (!confirm(msg)) {
          worker.terminate();
          document.getElementById('runBtn').disabled = false;
          document.getElementById('progWrap').style.display = 'none';
          return;
        }
        worker.postMessage({ type: 'continue' });
      }

      if (type === 'chunk') {
        const { mdChunk, isLast, meta } = data;

        // Performance optimization: Pre-calculate meta/categories for the chunk
        mdChunk.forEach(r => {
          const meta = getSbjMeta(r.subject || '(no subject)');
          r._cat = meta.cat;
          r._lbl = meta.label;
        });

        // SMART MERGE: Distinguish between new records and updates to existing ones using global priority
        mdChunk.forEach(newRow => {
          if (State.data.idMap.has(newRow.id)) {
            const idx = State.data.idMap.get(newRow.id);
            const oldRow = State.data.master[idx];

            // Merge Flags (If it was YES once, it stays YES)
            ['processed', 'delivered', 'opened', 'bounced', 'dropped', 'spam'].forEach(prop => {
              if (newRow[prop] === 'YES') oldRow[prop] = 'YES';
            });

            // Update metrics
            oldRow.hits = (oldRow.hits || 0) + (newRow.hits || 0);
            if (OUTCOME_RANK[newRow.outcome] > OUTCOME_RANK[oldRow.outcome]) oldRow.outcome = newRow.outcome;
          } else {
            const newIdx = State.data.master.push(newRow) - 1;
            State.data.idMap.set(newRow.id, newIdx);
          }
        });

        await Utils.DB.putRowsBatch(mdChunk);

        if (!isLast) {
          const storePct = 93 + Math.round((State.data.master.length / (State.data.master.length + 50000)) * 5);
          setProg(Math.min(98, storePct), `Storing records... (${State.data.master.length.toLocaleString()})`);
          return;
        }

        // Finalize once last chunk is received
        // Append new blast records and deduplicate to keep "Total Sent" accurate
        if (meta.br && meta.br.length) {
          State.data.rawBlasts.push(...meta.br);
          const seen = new Set();
          State.data.rawBlasts = State.data.rawBlasts.filter(b => {
            const k = `${b.email}|${b.chcode}|${b.blast_date}`;
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
          });
        }

        // SMART MERGE: Preserve existing Master DB anchors during incremental updates
        if (!State.analytics.base || !State.analytics.base.byCH || Object.keys(State.analytics.base.byCH).length === 0) {
          State.analytics.base = meta.baseAn;
        } else if (meta.baseAn && meta.baseAn.byCH) {
          // Only merge new CHCODEs discovered in blast files into the existing base
          Object.assign(State.analytics.base.byCH, meta.baseAn.byCH);
        }

        State.data.bcrmOnly = meta.bcrmOnly || [];
        State.data.replies = meta.replies || [];

        // Ensure analytics are calculated for the fully assembled master data
        computeAN();

        const now = new Date().toLocaleString('en-PH', { timeZone: 'Asia/Manila' });

        // Persist Metadata only (Rows are already in the other store)
        Utils.DB.setMeta('cached_meta', {
          rawBlasts: State.data.rawBlasts,
          baseAn: meta.baseAn,
          bcrmOnly: meta.bcrmOnly,
          replies: meta.replies,
          lastComputed: new Date().toISOString()
        }).catch(err => console.warn('Persistence failed:', err));

        if (meta.skipCount) showErr(`${meta.skipCount} file(s) skipped or contained no valid dates`);

        if (document.getElementById('orphanToggleWrap')) document.getElementById('orphanToggleWrap').style.display = 'flex';
        rUploadSummary();
        setTimeout(() => document.getElementById('progWrap').style.display = 'none', 600);
        document.getElementById('gStatus').textContent = `${State.data.master.length.toLocaleString()} Records · ${now}`;
        document.querySelector('.tabs').style.display = 'flex';
        document.querySelector('.tbtn[data-tab="upload"]').style.display = 'none';
        sw('performance', document.querySelector('.tbtn[data-tab="performance"]'));
        document.getElementById('dlUnmatchedBtn').style.display = 'flex';
        document.getElementById('resetBtn').style.display = 'flex';
        document.getElementById('dlAllBtn').style.display = 'flex';
        document.getElementById('runTime').textContent = now;
        document.getElementById('runBtn').disabled = false;
        worker.terminate();
      }

      if (type === 'error') {
        showErr(msg);
        document.getElementById('runBtn').disabled = false;
        document.getElementById('progWrap').style.display = 'none';
        worker.terminate();
      }
    };
  } catch (e) { showErr('Error: ' + e.message); console.error(e); }
}

/** Restore state from IndexedDB on startup */
async function restoreSession() {
  try {
    const meta = await Utils.DB.getMeta('cached_meta');
    if (!meta) return false;

    // Efficiently stream rows back into RAM
    State.data.master = await Utils.DB.getAllRows();
    // Rebuild the ID Map for future incremental updates
    State.data.idMap = new Map();
    State.data.master.forEach((r, i) => State.data.idMap.set(r.id, i));

    State.data.rawBlasts = meta.rawBlasts;
    State.analytics.base = meta.baseAn;
    State.data.bcrmOnly = meta.bcrmOnly;
    State.data.replies = meta.replies || [];

    computeAN();

    // Format the restoration timestamp
    const restoredTime = meta.lastComputed
      ? new Date(meta.lastComputed).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : 'Unknown Time';

    // UI Updates
    rUploadSummary();
    document.getElementById('gStatus').textContent = `${State.data.master.length.toLocaleString()} Records (Restored from ${restoredTime})`;
    document.querySelector('.tabs').style.display = 'flex';
    document.querySelector('.tbtn[data-tab="upload"]').style.display = 'none';
    document.getElementById('dlUnmatchedBtn').style.display = 'flex';
    document.getElementById('resetBtn').style.display = 'flex';
    document.getElementById('dlAllBtn').style.display = 'flex';

    if (document.getElementById('orphanToggleWrap')) document.getElementById('orphanToggleWrap').style.display = 'flex';
    // Auto-switch to performance view
    sw('performance', document.querySelector('.tbtn[data-tab="performance"]'));
    return true;
  } catch (e) {
    console.error('Session restoration failed:', e);
    return false;
  }
}

/**
 * computeAN: The "Filtered" pass. Clones the base lookups and applies 
 * event metrics based on the current toggle/filter state.
 */
// Logic Fix: Order templates from Most Specific to Least Specific 
// to prevent generic "Personalized: General" from stealing matches.
const SUBJECT_TEMPLATES = [
  { match: ['payment reminder'], label: 'Attn {{chname_format}} - Payment Reminder', cat: 'Various Programs' },
  { match: ['final demand letter'], label: 'Final Demand Letter - {{chname_format}}', cat: 'Old Endo' },
  { match: ['requires attention'], label: 'Reminder: Your {{product_type}} Requires Attention', cat: 'Endo' },
  { match: ['quick question', 'regarding your', 'balance'], label: 'Quick Question: Regarding your {{product_type}} Balance', cat: 'No Reply' },
  { match: ['information request', 'regarding your'], label: 'Information Request: Regarding your {{product_type}} Account', cat: 'Endo' },
  { match: ['update on your account status'], label: 'Important: Update on your Account Status', cat: 'Endo' },
  { match: ['unpaid account', 'debt-free'], label: 'Settle your Unpaid Account and Become Debt-Free!', cat: 'Old Endo' },
  { match: ['debt-free and worry no more'], label: 'Be Debt-Free and Worry No More', cat: 'Old Endo' },
  { match: ['helping you manage'], label: 'Exploring Solutions: Helping you Manage your Account', cat: 'No Reply' },
  { match: ['assist with your account'], label: 'Following Up: Can We Assist with your Account?', cat: 'No Reply' },
  { match: ['still here to help'], label: 'Still Here to Help: Options for your Account', cat: 'No Reply' },
  { match: ['final notice', 'unpaid'], label: 'Final Notice - Unpaid {{product_type}} Account', cat: 'Old Endo' },
  { match: ['act now', 'debt free'], label: 'Good News! Act Now: Be Debt Free', cat: 'Various Programs' },
  { match: ['unsettled account payment assistance'], label: 'Good News! Unsettled Account Payment Assistance', cat: 'Various Programs' },
  { match: ['heard from you'], label: "Final Reminder: We Haven't Heard from You Regarding Your Outstanding Balance", cat: 'Old Endo' },
  { match: ['clear your unpaid account', 'promo runs until'], label: 'Clear your unpaid Account! Be Fully Paid! (until {{date}})', cat: 'Promo' },
  { match: ['settle your account', 'fully paid'], label: 'Exclusive Offer: Settle Your Account and be Fully Paid! (until {{date}})', cat: 'Promo' },
  { match: ['one-time payment', 'fully paid'], label: 'Special Promo: Settle your {{product_type}} (One-time payment until {{date}})', cat: 'Promo' },
  { match: ['connecting regarding'], label: "Let's Talk: Connecting Regarding your {{product_type}} Account", cat: 'Endo' },
  { match: ['support available'], label: 'Support Available: Options for your {{product_type}} Account', cat: 'Endo' },
  { match: ['personal loan'], label: 'Keyword Grouped: Personal Loan', cat: 'Product' },
  { match: ['credit card'], label: 'Grouped: Credit Card', cat: 'Product' },
  { match: ['attn '], label: 'Personalized: General', cat: 'Various Programs' }
];

/** Shared Categorization Logic */
function getSbjMeta(subject) {
  const ls = subject.toLowerCase();
  const found = SUBJECT_TEMPLATES.find(t => t.match.every(m => ls.includes(m)));
  return found || { label: subject, cat: '' };
}

const OUTCOME_RANK = { 'OPENED': 5, 'SPAM REPORT': 4, 'DELIVERED': 3, 'BOUNCED': 2, 'DROPPED': 1, 'PROCESSED ONLY': 0 };

const PH_DATE_FORMATTER = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Manila' });

function computeAN() {
  const openHeatmap = Array.from({ length: 7 }, () => new Array(24).fill(0));
  const init = (o) => ({
    sent: 0, processed: 0, delivered: 0, opened: 0, tailOpened: 0, totalHits: 0, bounced: 0, dropped: 0, spam: 0, sumTTO: 0, cntTTO: 0, cat: '',
    uEmails: new Set(), uProE: new Set(), uDelE: new Set(), uOpE: new Set(),
    uCHs: new Set(), uProC: new Set(), uDelC: new Set(), uOpC: new Set(),
    ...o
  });
  const stats = { processed: 0, delivered: 0, opened: 0, totalHits: 0, bounced: 0, dropped: 0, spam: 0, orphanOpens: 0, orphanSpam: 0, sumTTO: 0, cntTTO: 0, fastOpens: 0 };
  let matchedPro = 0, matchedDrp = 0;
  const bounceMap = {};
  const domainMap = {};
  const ttoDist = { '< 15m': 0, '15m-1h': 0, '1h-4h': 0, '4h-24h': 0, '24h+': 0 };

  const incl = document.getElementById('inclOrphans')?.checked ?? true;
  let activeOrphans = 0;
  const uniqueEmails = new Set();
  const uniqueCHSet = new Set();

  // Efficiency Helper: Clone base buckets so we don't mutate BASE_AN
  const clone = (src) => {
    const out = {};
    for (const k in src) {
      const o = src[k];
      // We preserve 'sent' from the worker's base calculation 
      // but MUST reset arrays and outcomes to prevent data duplication on re-runs.
      out[k] = {
        ...o, processed: 0, delivered: 0, opened: 0, tailOpened: 0,
        totalHits: 0, bounced: 0, dropped: 0, spam: 0, sumTTO: 0, cntTTO: 0,
        attempts: 0, best: '—', emailEfforts: [],
        uEmails: new Set(), uProE: new Set(), uDelE: new Set(), uOpE: new Set(),
        uCHs: new Set(), uProC: new Set(), uDelC: new Set(), uOpC: new Set()
      };
    }
    return out;
  }
  const byCH = clone(State.analytics.base.byCH);
  const byD = clone(State.analytics.base.byD);
  const byW = clone(State.analytics.base.byW);
  const byDoW = clone(State.analytics.base.byDoW);
  const byM = clone(State.analytics.base.byM);
  const byS = {};
  const byDS = {};

  const dowCache = new Map();
  const weekCache = new Map();
  const subjectCache = new Map();
  /** ZONE: Keep synchronized with worker.js inc */
  // Fix: Force 'now' to be Asia/Manila date
  const now = PH_DATE_FORMATTER.format(new Date());

  const inc = (obj, r) => {
    if (!obj) return;
    const p = r.processed, d = r.delivered, o = r.opened, b = r.bounced, dr = r.dropped, s = r.spam;

    if (p === 'YES') obj.processed++;
    if (d === 'YES') obj.delivered++;
    if (o === 'YES') obj.opened++;
    if (r.hits > 0) obj.totalHits += r.hits;
    if (b === 'YES') obj.bounced++;
    if (dr === 'YES') obj.dropped++;
    if (s === 'YES') obj.spam++;

    if (r.tto !== null && !isNaN(r.tto)) {
      obj.sumTTO += r.tto;
      obj.cntTTO++;
    }
  };

  for (const r of State.data.master) {
    const isHistorical = r.entry_type.includes('(HISTORICAL)');
    // Subject Normalization: Trim raw subjects to prevent casing-based fragmentation in ungrouped view
    const d = r.blast_date || '';
    const rawS = Utils.clean(r.subject ?? '(no subject)'), m = d ? d.slice(0, 7) : '';

    let w = '—';
    if (d) {
      if (!weekCache.has(d)) weekCache.set(d, Utils.weekOf(d));
      w = weekCache.get(d);
    }

    const isOrphan = r.chcode === '—';

    // --- Subject Normalization (Template Grouping) ---
    let s = rawS;
    let cat = '';
    if (State.subjects.grouping) {
      s = r._lbl || rawS;
      cat = r._cat || '';
    } else {
      s = rawS.toLowerCase().replace(/\s+/g, ' ');
      cat = r._cat || '';
    }

    const dk = `${d}|||${s}`;

    // PERFORMANCE OPTIMIZATION: Cache DOW calculations to avoid creating 100k Date objects
    let dow = null;
    if (d) {
      if (!dowCache.has(d)) dowCache.set(d, new Date(d + 'T00:00:00+08:00').getDay());
      dow = dowCache.get(d);
    }

    // Metadata counts: Always count orphans for the summary pills regardless of toggle
    if (isOrphan && (r.opened === 'YES' || r.spam === 'YES')) activeOrphans++;

    // Performance logic: Skip historical records if the toggle is OFF
    if (!incl && isHistorical) continue;

    uniqueEmails.add(r.email);
    if (r.chcode && r.chcode !== '—') uniqueCHSet.add(r.chcode);

    const p = r.processed, dlv = r.delivered, op = r.opened, b = r.bounced, dr = r.dropped, sp = r.spam;
    inc(stats, r);
    if (isOrphan) {
      if (op === 'YES') {
        stats.orphanOpens++;
        // Attribution logic: If we successfully mapped the orphan to a CHCODE, 
        // increment their tailOpened stats to show re-engagement.
        const chKey = r.chcode;
        if (chKey && chKey !== '—' && byCH[chKey]) byCH[chKey].tailOpened++;
      }
      if (sp === 'YES') stats.orphanSpam++;
    }

    if (r.tto !== null && !isNaN(r.tto)) {
      if (r.tto <= 1440) stats.fastOpens++; // Within 24 hours
      if (r.tto <= 15) ttoDist['< 15m']++;
      else if (r.tto <= 60) ttoDist['15m-1h']++;
      else if (r.tto <= 240) ttoDist['1h-4h']++;
      else if (r.tto <= 1440) ttoDist['4h-24h']++;
      else ttoDist['24h+']++;
    }

    // PERFORMANCE TABLES: Always exclude orphans to keep rates (Opened/Sent) pure.
    // Orphans don't have a reliable blast date or a "Sent" record to calculate rates against.
    // Modified: Only include in performance buckets if it's a current match OR user requested historical
    if (!isHistorical || incl) {
      if (!byDS[dk]) byDS[dk] = init({ date: d, subject: s, cat });
      if (!byS[s]) byS[s] = init({ subject: s, cat });
      if (d && !byD[d]) byD[d] = init({ date: d });
      if (w !== '—' && !byW[w]) byW[w] = init({ week: w });
      if (m && !byM[m]) byM[m] = init({ month: m });

      if (!isHistorical) {
        if (r.processed === 'YES') matchedPro++;
        if (r.dropped === 'YES') matchedDrp++;

        // Fix: Only count towards 'Sent' if it's a non-historical record.
        // Logic Fix: Only increment the 'Sent' proxy if the record is current.
        // This ensures that 'Historical Orphans' (engagement from old blasts) 
        // are excluded from the volume digits of the current campaign.
        // Edge Case: If a file gap occurs, we count 'Delivered' as a 'Sent' proxy 
        // ONLY if Processed/Dropped are missing, to ensure volume isn't under-counted.
        const isCurrentSent = (r.processed === 'YES' || r.dropped === 'YES' || (r.delivered === 'YES' && r.processed === 'NO'));

        if (isCurrentSent) {
          byDS[dk].sent++;
          byS[s].sent++;
        }
      }
    }

    if (!isHistorical || incl) {
      if (r.bounced === 'YES') {
        if (!bounceMap[r.email]) bounceMap[r.email] = { count: 0, chs: new Set() };
        bounceMap[r.email].count++;
        if (r.chcode && r.chcode !== '—') bounceMap[r.email].chs.add(r.chcode);

        const dom = r.email.split('@')[1] || 'unknown';
        domainMap[dom] = (domainMap[dom] || 0) + 1;
      }

      inc(byDS[dk], r); inc(byD[d], r); inc(byS[s], r); inc(byW[w], r); inc(byM[m], r);
      if (dow !== null && !isNaN(dow)) inc(byDoW[dow], r);

      if (m && byM[m]) {
        const b = byM[m];
        if (r.email) {
          b.uEmails.add(r.email);
          if (r.processed === 'YES') b.uProE.add(r.email);
          if (r.delivered === 'YES') b.uDelE.add(r.email);
          if (r.opened === 'YES') b.uOpE.add(r.email);
        }
        if (r.chcode && r.chcode !== '—') {
          b.uCHs.add(r.chcode);
          if (r.processed === 'YES') b.uProC.add(r.chcode);
          if (r.delivered === 'YES') b.uDelC.add(r.chcode);
          if (r.opened === 'YES') b.uOpC.add(r.chcode);
        }
      }

      const ch = r.chcode;
      if (ch && byCH[ch]) {
        byCH[ch].attempts++;
        inc(byCH[ch], r);
        if (!byCH[ch].emailEfforts) byCH[ch].emailEfforts = [];
        byCH[ch].emailEfforts.push({
          ts: r.entry_ts,
          outcome: r.outcome,
          subject: r.subject
        });
        if (OUTCOME_RANK[r.outcome] > (OUTCOME_RANK[byCH[ch].best] ?? -1)) byCH[ch].best = r.outcome;
      }
    }

    // Heatmap captures all engagement timing regardless of orphan status
    if (r.opened === 'YES' && r.op_ts) { const dt = new Date(r.op_ts.replace(' ', 'T')); if (!isNaN(dt.getTime())) { openHeatmap[(dt.getDay() + 6) % 7][dt.getHours()]++; } }
  }
  // Proxy calculation for 'sent' is now handled inside the master loop above 
  // to strictly distinguish between Current and Historical processed events.

  for (const k in byCH) {
    if (byCH[k].emailEfforts) {
      byCH[k].emailEfforts.sort((a, b) => (a.ts > b.ts ? 1 : -1));
    }
    // Engagement rate is always "Pure" (Current Period) to prevent >100% rates
    byCH[k].engagement = byCH[k].processed ? (byCH[k].opened / byCH[k].processed) * 100 : 0;
    byCH[k].avgHits = byCH[k].opened ? (byCH[k].totalHits / byCH[k].opened) : 0;

    // Centralized Account Status
    let s = 'UNKNOWN';
    if (byCH[k].pulloutDate && byCH[k].pulloutDate < now) s = 'EXPIRED';
    else if (byCH[k].bcStatus) s = 'HANDLED';
    else if (byCH[k].endoDate && byCH[k].endoDate > now) s = 'PENDING';
    else if (byCH[k].endoDate) s = 'WORKABLE';
    byCH[k].status = s;
  }

  // Aggregate Reply Analytics
  const repliesArr = State.data.replies || [];
  const replyStats = {
    total: repliesArr.length,
    linked: repliesArr.filter(r => r.chcode !== '—').length,
    unique: new Set(repliesArr.map(r => r.sender)).size,
    byStatus: {}
  };
  repliesArr.forEach(r => {
    replyStats.byStatus[r.status] = (replyStats.byStatus[r.status] || 0) + 1;
  });

  const topBounced = Object.entries(bounceMap)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 10)
    .map(([email, d]) => ({ email, count: d.count, chcode: Array.from(d.chs).join(', ') }));

  const topDomains = Object.entries(domainMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([domain, count]) => ({ domain, count }));

  const dbCount = Object.values(State.analytics.base.byCH).filter(c => c.isInventory).length;
  State.analytics.current = {
    byDS, byD, byS, byW, byM, byDoW, ttoDist, overall: {
      sent: State.data.rawBlasts.length,
      processed: stats.processed,
      pureOpened: stats.opened - stats.orphanOpens,
      delivered: stats.delivered,
      opened: stats.opened,
      totalHits: stats.totalHits,
      bounced: stats.bounced,
      dropped: stats.dropped,
      spam: stats.spam,
      uniqueCH: uniqueCHSet.size,
      uniqueEmails: uniqueEmails.size,
      orphans: activeOrphans,
      replyStats,
      hasOrphans: activeOrphans > 0,
      orphanOpens: stats.orphanOpens,
      orphanSpam: stats.orphanSpam,
      sumTTO: stats.sumTTO,
      cntTTO: stats.cntTTO,
      bcrmCH: Object.values(byCH).filter(c => c.isInventory && (c.bcStatus || c.bcrmEfforts?.length)).length,
      bcrmOnlyCount: State.data.bcrmOnly.length,
      totalCH: dbCount || Object.keys(State.analytics.base.byCH).length,
      momentum: stats.opened ? (stats.fastOpens / stats.opened * 100) : 0,
      avgHits: stats.opened ? (stats.totalHits / stats.opened) : 0,
      unmatched: State.data.rawBlasts.length - (matchedPro + matchedDrp),
      // Ensure "Worked" only counts accounts that exist in our Master Inventory
      workedCH: Object.values(byCH).filter(c => c.isInventory && (c.sent > 0 || c.bcStatus)).length
    }, byCH, byS, byD, byDS, byW, byM, byDoW, openHeatmap, topBounced, topDomains
  };

  const hasMultipleMonths = Object.keys(byM).length > 1;
  const hasDB = State.files.database.length > 0;
  const hasBCRM = State.files.bcrm.length > 0;

  const apTab = document.querySelector('.tbtn[data-tab="ap"]');
  if (apTab) apTab.style.display = (hasDB && hasBCRM) ? 'block' : 'none';
  const moBtn = document.getElementById('stbtn-mo');
  if (moBtn) moBtn.style.display = hasMultipleMonths ? 'block' : 'none';

  State.LAST_COMPUTED = new Date().toLocaleTimeString('en-PH', { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}