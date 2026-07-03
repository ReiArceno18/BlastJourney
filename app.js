// ── TAB ──────────────────────────────────────────────────────────────────────
const TABS = {
  performance: { render: () => { rOverview(); rBySubject(); rSubjectInsights(); rByDay(); rByWeek(); rMonthly(); } },
  charts: { render: rCharts },
  chcode: { render: rCHCode },
  bcrm: { render: rBCRMDetail },
  journey: { render: rJourney },
  replies: { render: rReplies },
  ap: { render: rAccountPenetration },
  upload: { render: () => { } }
};

function sw(id, btn, cb) {
  const panel = document.getElementById('tab-' + id);
  const isFirstLoad = id !== 'upload' && !State.RENDERED[id];

  // UI Feedback: Only show loading if it's the first time rendering heavy data
  const emptyDiv = isFirstLoad ? panel.querySelector('.empty') : null;
  if (isFirstLoad && emptyDiv) emptyDiv.innerHTML = `<div class="ic">⏳</div>Loading ${id}...`;

  // Use requestAnimationFrame for smoother UI transitions
  requestAnimationFrame(() => {
    if (id === 'upload') document.getElementById('upSummary').style.display = State.data.master.length ? 'block' : 'none';
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.tbtn').forEach(b => b.classList.remove('active'));
    panel.classList.add('active');
    btn.classList.add('active');

    const tab = TABS[id];
    if (tab && isFirstLoad) {
      tab.render();
      State.RENDERED[id] = true;
    }

    if (typeof cb === 'function') cb();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  // Register Service Worker for PWA
  if ('serviceWorker' in navigator) {
    let refreshing = false;
    // The 'controllerchange' event fires when a new service worker takes control of the page.
    // This is the most reliable way to detect when skipWaiting() has happened.
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    navigator.serviceWorker.register('sw.js')
      .then(reg => {
        console.log('Service Worker Registered');
        // Force the browser to check for an updated sw.js on the server immediately
        reg.update();
      })
      .catch(err => console.error('Service Worker Registration Failed', err));
  }

  // Attempt to restore session from IndexedDB
  if (typeof restoreSession === 'function') {
    restoreSession().then(success => {
      if (success) {
        console.log('Previous session restored from IndexedDB');
      }
    });
  }

  // 0. Inject Settings Button & Tools UI
  const hdrR = document.querySelector('.hdr-r');
  if (hdrR) {
    const settingsBtn = document.createElement('button');
    settingsBtn.className = 'hdr-btn';
    settingsBtn.innerHTML = '⚙️ Tools';
    settingsBtn.title = 'Access campaign utilities';
    settingsBtn.style.marginLeft = '10px';
    settingsBtn.onclick = () => {
      const modal = document.getElementById('chartModal');
      const body = document.getElementById('modalBody');
      if (!modal || !body) return;

      body.innerHTML = `
        <div class="modal-layout">
          <div class="modal-side">
            <div class="side-item active" data-tool="merge">📥 Merge Files</div>
            <div class="side-item" data-tool="clean">🧹 Data Cleaning</div>
            <div class="side-item" data-tool="templates">📄 Templates</div>
            <div class="side-item" data-tool="reports">📈 Reports</div>
            <button class="flt" onclick="closeModal()" style="margin-top:auto; margin-bottom:20px; align-self:center">✕ Close</button>
          </div>
          <div class="modal-main">
            <div class="tool-panel active" id="tool-merge">
              <div class="sec-hd"><h2>Blast List Consolidator</h2></div>
              <p class="meta">Merge multiple .xlsx or .csv files into one master CSV using the latest schema.</p>
              <div style="margin-top:15px; display:flex; flex-direction:column; gap:10px">
                <input type="text" id="tool_filename" class="flt" style="width:100%" placeholder="Enter output filename (e.g. Master_Blast_2024)">
                <div class="up-card" id="tool_dropzone" style="padding:20px; text-align:center; border:2px dashed var(--border)">
                  <div class="ic">📥</div>
                  <div class="lbl">Select or Drop Blast Files</div>
                  <input type="file" id="tool_input" multiple accept=".xlsx,.xls,.csv" style="display:none">
                  <button class="flt active" onclick="document.getElementById('tool_input').click()" style="margin:10px auto">Browse Files</button>
                  <div id="tool_file_list" style="font-size:10px; color:var(--text3); margin-top:5px">No files selected</div>
                </div>
                <button class="flt active" id="tool_run_btn" style="width:100%; justify-content:center; padding:12px" disabled>Consolidate & Download CSV</button>
              </div>
            </div>

            <div class="tool-panel" id="tool-clean">
              <div class="sec-hd"><h2>Mobile Number Formatter</h2></div>
              <p class="meta">Sanitize mobile numbers to PH standard (12-digit 639...). Invalid or blank rows will be removed.</p>
              
              <div id="mobile_setup">
                <div class="tool-step">
                  <label>1. Select File</label>
                  <input type="file" id="mobile_input" accept=".xlsx,.xls,.csv" class="flt" style="width:100%">
                </div>
                <div id="mobile_options" style="display:none">
                  <div class="tool-step">
                    <label>2. Choose Mobile Column</label>
                    <select id="mobile_col_sel" class="fmt-select"></select>
                  </div>
                  <div class="tool-step">
                    <label>3. Output Format</label>
                    <select id="mobile_fmt_sel" class="fmt-select">
                      <option value="639">Standard (639...)</option>
                      <option value="+639">International (+639...)</option>
                      <option value="09">Local (09...)</option>
                    </select>
                  </div>
                  <label style="display:flex; align-items:center; gap:8px; cursor:pointer; font-size:11px; margin-bottom:15px">
                    <input type="checkbox" id="mobile_rej_toggle" checked> Generate Rejection Report (Deleted Rows)
                  </label>
                  <button class="flt active" id="mobile_run_btn" style="width:100%; justify-content:center; padding:12px">Execute Formatting</button>
                </div>
              </div>
              <div id="mobile_results" style="display:none"></div>
            </div>

            <div class="tool-panel" id="tool-templates">
              <div class="sec-hd"><h2>Blank Template Generator</h2></div>
              <p class="meta">Download standardized campaign templates.</p>
              <div style="display:grid; grid-template-columns: 1fr; gap:10px; margin-top:15px">
                <button class="flt active" onclick="dlTemplate('standard')" style="justify-content:center; padding:12px">📧 Standard Email Template (CSV)</button>
                <button class="flt active" onclick="dlTemplate('mobile')" style="justify-content:center; padding:12px">📱 Mobile SMS Template (XLSX)</button>
                <button class="flt active" onclick="dlTemplate('otp')" style="justify-content:center; padding:12px">💰 OTP / Amount Template (XLSX)</button>
                <button class="flt active" onclick="dlTemplate('cbs-apd')" style="justify-content:center; padding:12px">📧 CBS APD Campaign Set (5 Files)</button>
                <button class="flt active" onclick="dlTemplate('cbs-pl')" style="justify-content:center; padding:12px">📧 CBS PL Campaign Set (2 Files)</button>
                <button class="flt active" onclick="dlTemplate('msb-pl')" style="justify-content:center; padding:12px">📧 MSB PL Template (CSV)</button>
              </div>
            </div>

            <div class="tool-panel" id="tool-reports">
              <div class="sec-hd"><h2>Performance Extractor</h2></div>
              <p class="meta">Export standalone metrics for reporting.</p>
              <button class="flt active" onclick="dlDailyPerformance()" style="width:100%; justify-content:center; margin-top:15px; padding:12px" id="tool_dl_perf_btn">Download Daily Performance (XLSX)</button>
            </div>
          </div>
        </div>
      `;
      modal.classList.add('active');

      // Bind Sidebar Listeners
      document.querySelectorAll('.side-item').forEach(item => {
        item.onclick = () => {
          document.querySelectorAll('.side-item').forEach(i => i.classList.remove('active'));
          document.querySelectorAll('.tool-panel').forEach(p => p.classList.remove('active'));
          item.classList.add('active');
          document.getElementById('tool-' + item.dataset.tool).classList.add('active');
        };
      });

      setupConsolidator();
      setupMobileFormatter();

      // Data check for extractor
      if (!State.data.master.length) document.getElementById('tool_dl_perf_btn').disabled = true;
    };
    hdrR.appendChild(settingsBtn);
  }

  // 1. Unified Keydown Listener
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
    if (e.altKey && e.key >= '1' && e.key <= '7') {
      const tabs = ['upload', 'performance', 'charts', 'chcode', 'bcrm', 'journey', 'ap'];
      const id = tabs[parseInt(e.key) - 1];
      const btn = document.querySelector(`.tbtn[data-tab="${id}"]`);
      if (btn && btn.style.display !== 'none') sw(id, btn);
    }

    // DEV TOOL: PWA & IndexedDB "Nuke" Shortcut (Alt + X)
    if (e.altKey && e.key.toLowerCase() === 'x') {
      e.preventDefault();
      if (confirm('🚨 DEV TOOL: Nuke PWA Cache, IndexedDB, and LocalStorage? This will force a clean state.')) {
        console.warn('Initiating full state purge...');
        if (typeof State !== 'undefined' && State.data) State.data.master = [];
        localStorage.clear();
        sessionStorage.clear();
        indexedDB.deleteDatabase('Digital_Data_DB');
        
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.getRegistrations().then(regs => {
            for (let reg of regs) reg.unregister();
            window.location.reload();
          }).catch(() => window.location.reload());
        } else {
          window.location.reload();
        }
      }
    }
  });

  // 2. Orphan Toggle Logic
  const toggle = document.getElementById('inclOrphans');
  if (toggle) {
    toggle.addEventListener('change', () => {
      if (!State.data.master.length) return;
      computeAN();
      rUploadSummary();

      // Determine current tab from active panel ID instead of parsing onclick attributes
      const activePanel = document.querySelector('.tab-panel.active');
      const activeBtn = document.querySelector('.tbtn.active');
      if (!activePanel || !activeBtn) return;

      const currentId = activePanel.id.replace('tab-', '');

      // Reset flags and trigger a re-render of the current view
      State.RENDERED = { performance: false, charts: false, journey: false, chcode: false, bcrm: false };
      sw(currentId, activeBtn);
    });
  }

  // 3. File Input Listeners
  document.getElementById('blastInput').addEventListener('change', function () { State.files.blast = Array.from(this.files); updBC(); });
  document.getElementById('eventInput').addEventListener('change', function () { State.files.event = Array.from(this.files); updEC(); });
  document.getElementById('bcrmInput').addEventListener('change', function () { State.files.bcrm = Array.from(this.files); updBCRM(); });
  document.getElementById('replyInput').addEventListener('change', function () { State.files.replies = Array.from(this.files); updRC(); });
  document.getElementById('dbInput')?.addEventListener('change', function () { State.files.database = Array.from(this.files); updDBC(); });

  // 4. Main UI Button Listeners
  document.getElementById('runBtn').addEventListener('click', run);
  document.getElementById('dlAllBtn').addEventListener('click', dlAll);
  document.getElementById('dlUnmatchedBtn').addEventListener('click', dlUnmatched);
  document.getElementById('resetBtn').addEventListener('click', resetApp);

  // 5. Tab & Sub-tab Delegation
  document.querySelectorAll('.tbtn').forEach(b => b.addEventListener('click', () => sw(b.dataset.tab, b)));
  document.querySelectorAll('.stbtn').forEach(b => b.addEventListener('click', () => swPerf(b.dataset.perf, b)));

  document.getElementById('backToTop').addEventListener('click', scrollToTop);

  // 4. Drag & Drop
  ['blastCard', 'eventCard', 'bcrmCard', 'dbCard', 'replyCard'].forEach(id => {
    const c = document.getElementById(id);
    if (!c) return;
    c.addEventListener('dragover', e => { e.preventDefault(); c.classList.add('dragover') });
    c.addEventListener('dragleave', () => c.classList.remove('dragover'));
    c.addEventListener('drop', e => {
      e.preventDefault(); c.classList.remove('dragover');
      const fs = Array.from(e.dataTransfer.files).filter(f => f.name.match(/\.(xlsx?|csv)$/i));
      if (id === 'blastCard') { State.files.blast = fs; updBC(); }
      else if (id === 'eventCard') { State.files.event = fs; updEC(); }
      else if (id === 'bcrmCard') { State.files.bcrm = fs; updBCRM(); }
      else if (id === 'replyCard') { State.files.replies = fs; updRC(); }
      else if (id === 'dbCard') { State.files.database = fs; updDBC(); }
    });
  });

  // 5. Global Event Delegation for filterJourney
  document.body.addEventListener('click', e => {
    const el = e.target.closest('[data-filter-journey]');
    if (el) filterJourney(el.dataset.filterJourney);
  });
});

function setupConsolidator() {
  const input = document.getElementById('tool_input');
  const list = document.getElementById('tool_file_list');
  const btn = document.getElementById('tool_run_btn');
  const nameInput = document.getElementById('tool_filename');
  let selectedFiles = [];

  input.onchange = () => {
    selectedFiles = Array.from(input.files);
    list.textContent = `${selectedFiles.length} files selected`;
    btn.disabled = selectedFiles.length === 0;
  };

  btn.onclick = async () => {
    const outName = nameInput.value.trim() || 'Consolidated_Blast_List';
    btn.disabled = true;
    btn.textContent = 'Processing...';

    const buffers = await Promise.all(selectedFiles.map(f => readAB(f)));
    const fileData = selectedFiles.map((f, i) => ({ name: f.name, buffer: buffers[i] }));

    const worker = new Worker('worker.js');
    worker.postMessage({ type: 'consolidate', files: fileData }, buffers);
    worker.onerror = (err) => {
      showErr("Consolidation Error: " + (err.message || "Worker failed"));
      btn.disabled = false;
      btn.textContent = 'Consolidate & Download CSV';
      worker.terminate();
    };

    worker.onmessage = (e) => {
      if (e.data.type === 'done') {
        const blob = new Blob(e.data.chunks, { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.setAttribute("download", `${outName}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        closeModal();
        worker.terminate();
      }
      if (e.data.type === 'error') {
        showErr(e.data.msg);
        btn.disabled = false;
        btn.textContent = 'Consolidate & Download CSV';
        worker.terminate();
      }
      if (e.data.type === 'progress') btn.textContent = e.data.msg;
    };
  };
}

function setupMobileFormatter() {
  const input = document.getElementById('mobile_input');
  const options = document.getElementById('mobile_options');
  const colSel = document.getElementById('mobile_col_sel');
  const runBtn = document.getElementById('mobile_run_btn');
  const results = document.getElementById('mobile_results');
  const setup = document.getElementById('mobile_setup');

  let selectedFile = null;

  input.onchange = async () => {
    if (!input.files.length) return;
    selectedFile = input.files[0];

    // Get headers only
    const buffer = await readAB(selectedFile);
    const wb = XLSX.read(buffer, { type: 'array', sheetRows: 1 });
    const headers = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 })[0];

    colSel.innerHTML = headers.map((h, i) => `<option value="${i}">${h || 'Column ' + i}</option>`).join('');
    options.style.display = 'block';
  };

  runBtn.onclick = async () => {
    const colIdx = parseInt(colSel.value);
    const format = document.getElementById('mobile_fmt_sel').value;
    const genRej = document.getElementById('mobile_rej_toggle').checked;

    runBtn.disabled = true;
    runBtn.textContent = 'Formatting...';

    const buffer = await readAB(selectedFile);
    const worker = new Worker('worker.js');

    worker.postMessage({
      type: 'formatMobile',
      buffer,
      colIdx,
      format,
      genRej,
      fileName: selectedFile.name
    }, [buffer]);

    worker.onmessage = (e) => {
      if (e.data.type === 'done') {
        runBtn.disabled = false;
        runBtn.textContent = 'Execute Formatting';
        setup.style.display = 'none';
        results.style.display = 'block';

        const { validCount, rejCount, validRows, rejRows } = e.data;

        results.innerHTML = `
          <div class="tool-results">
            <div class="msg">Formatting Complete ✓</div>
            <div class="meta" style="margin-bottom:15px">
              <strong>${validCount.toLocaleString()}</strong> rows formatted.<br>
              <span style="color:#be123c"><strong>${rejCount.toLocaleString()}</strong> rows removed (invalid/blank).</span>
            </div>
            <div class="tool-btn-grid">
              <button class="flt active" id="dl_valid">Download Cleaned File</button>
              ${genRej ? `<button class="flt" id="dl_rej" style="color:#be123c; border-color:#fecaca">Download Rejections</button>` : ''}
            </div>
            <button class="flt" onclick="closeModal()" style="margin-top:15px; width:100%">Close Toolkit</button>
          </div>
        `;

        document.getElementById('dl_valid').onclick = () => {
          const wb = XLSX.utils.book_new();
          const ws = XLSX.utils.aoa_to_sheet(validRows);
          XLSX.utils.book_append_sheet(wb, ws, "Cleaned Data");
          XLSX.writeFile(wb, `Cleaned_${selectedFile.name.replace(/\.[^/.]+$/, "")}.xlsx`);
        };

        if (genRej) {
          document.getElementById('dl_rej').onclick = () => {
            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.aoa_to_sheet(rejRows);
            XLSX.utils.book_append_sheet(wb, ws, "Rejections");
            XLSX.writeFile(wb, `REJECTED_ROWS_${selectedFile.name.replace(/\.[^/.]+$/, "")}.xlsx`);
          };
        }

        worker.terminate();
      }

      if (e.data.type === 'error') {
        showErr(e.data.msg);
        runBtn.disabled = false;
        runBtn.textContent = 'Execute Formatting';
        worker.terminate();
      }
    };
  };
}


function dlDailyPerformance() {
  const an = State.analytics.current;
  if (!an || !an.byDS) return;
  const u = window.Utils || {};
  const pct = (n, d) => d ? (n / d * 100).toFixed(1) + '%' : '—';

  // Granular breakdown: Sort by Date chronologically, then by Volume descending
  const rows = Object.values(an.byDS).sort((a, b) => {
    const dateComp = a.date.localeCompare(b.date);
    return dateComp !== 0 ? dateComp : b.sent - a.sent;
  });

  const wb = XLSX.utils.book_new();
  const head = ['Date', 'Subject', 'Sent', 'Processed', 'Delivered', 'Del%', 'Opened', 'Open%', 'Bounced', 'Dropped', 'Spam'];
  const data = rows.map(r => [
    r.date, r.subject, r.sent, r.processed, r.delivered, pct(r.delivered, r.processed),
    r.opened, pct(r.opened, r.delivered), r.bounced, r.dropped, r.spam
  ]);

  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([head, ...data]), 'Daily Breakdown');
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  XLSX.writeFile(wb, `Daily_Breakdown_Report_${stamp}.xlsx`);
}

function dlTemplate(type = 'standard') {
  let head, filename, rows = [];

  // Extract date logic to the top so it's available to ALL template types
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yy = now.getFullYear().toString().slice(-2);
  const dateStr = `${dd}-${mm}-${yy}`;

  if (type === 'cbs-apd' || type === 'cbs-pl') {
    const isAPD = type === 'cbs-apd';
    const buckets = isAPD ? ['B4', 'B7', 'B8', 'WriteOff', 'Overall'] : ['Recovery', 'WriteOff'];
    const prefix = isAPD ? 'CBS APD' : 'CBS PL';

    buckets.forEach(bucket => {
      const bHead = ['email', 'cc', 'bcc','ChCode', 'accountnumber', 'chname', 'campaignbucket'];
      const bRows = [['', '', '','', '', '', bucket]]; 
      const bWb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(bWb, XLSX.utils.aoa_to_sheet([bHead, ...bRows]), 'Template');
      XLSX.writeFile(bWb, `${dateStr} ${prefix} EMAIL BLAST ${bucket}.csv`, { bookType: 'csv' });
    });
    return;
  }

  // Apply the dateStr to the required filenames
  if (type === 'mobile') {
    head = ['Mobile', 'ChCode', 'ChName', 'LastName', 'ProductType'];
    filename = `${dateStr} HSBC SMS BLAST.xlsx`;
  } else if (type === 'otp') {
    head = ['Mobile', 'ChCode', 'ChName', 'LastName', 'ProductType', 'OtpAmount'];
    filename = `${dateStr} HSBC SMS BLAST.xlsx`;
  } else if (type === 'msb-pl') {
    head = ['email', 'cc', 'bcc', 'chcode', 'chname', 'accountnumber'];
    filename = `${dateStr} MSB PL EMAIL BLAST.csv`;
  } else {
    // Standard Email Template
    head = ['email', 'cc', 'bcc', 'CHCODE', 'chname', 'chname_format', 'product_type', 'endo'];
    filename = `${dateStr} HSBC EMAIL BLAST.csv`;
  }

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
  XLSX.utils.book_append_sheet(wb, ws, 'Template');

  if (filename.endsWith('.csv')) {
    XLSX.writeFile(wb, filename, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, filename);
  }
}

function swPerf(id, btn) {
  document.querySelectorAll('.perf-section').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.stbtn').forEach(b => b.classList.remove('active'));
  document.getElementById('perf-' + id).classList.add('active');
  btn.classList.add('active');

  // Best Practice: Use requestAnimationFrame to ensure the browser has 
  // painted the 'active' container and calculated its dimensions 
  // before Chart.js attempts to measure the canvas width/height.
  if (id === 'mo' && typeof rMonthlyCharts === 'function') {
    requestAnimationFrame(() => rMonthlyCharts());
  }
  if (id === 'si' && typeof rSubjectInsightsCharts === 'function') {
    requestAnimationFrame(() => rSubjectInsightsCharts());
  }
}

// Debounce for Subject Insight Selection
function siTrendSelectApplyDebounce() {
  clearTimeout(State.subjectInsights.debounce);
  State.subjectInsights.debounce = setTimeout(rSubjectInsightsCharts, 250);
}

/** Custom UI Handlers for Subject Insights Dropdown */
function siToggleDropdown(e) {
  e.stopPropagation();
  const content = document.getElementById('siDropdownContent');
  if (!content) return;
  const isOpen = content.style.display === 'block';

  document.querySelectorAll('[id$="DropdownContent"]').forEach(el => el.style.display = 'none');
  // Close all other dropdowns if any, then toggle this one
  content.style.display = isOpen ? 'none' : 'block';

  if (!isOpen) {
    // Close dropdown when clicking outside
    const closer = () => {
      content.style.display = 'none';
      window.removeEventListener('click', closer);
    };
    window.addEventListener('click', closer);
  }
}

function siToggleSubject(name, e) {
  e.stopPropagation();
  const item = e.currentTarget;
  const idx = State.subjectInsights.trendSelection.indexOf(name);
  const checkSpan = item.querySelector('.si-checkmark');

  if (idx > -1) {
    State.subjectInsights.trendSelection.splice(idx, 1);
    item.style.background = 'transparent';
    if (checkSpan) checkSpan.innerHTML = '';
  } else {
    State.subjectInsights.trendSelection.push(name);
    item.style.background = 'var(--surface2)';
    if (checkSpan) checkSpan.innerHTML = '✓';
  }

  // Immediate Dropdown Label Update
  const labelEl = document.getElementById('siDropdownLabel');
  if (labelEl) {
    const count = State.subjectInsights.trendSelection.length;
    labelEl.textContent = count > 0 ? `${count} Subject${count > 1 ? 's' : ''} Selected` : 'Select subjects...';
  }
}

function siApplySelection(e) {
  if (e) e.stopPropagation();
  const content = document.getElementById('siDropdownContent');
  if (content) content.style.display = 'none';
  rSubjectInsightsCharts();
}

/** Helper to clear subject intelligence trend selections */
function siToggleAllChooser(checked) {
  State.subjectInsights.trendSelection = [];
  const items = document.querySelectorAll('#siSbjList .si-chk-item');
  items.forEach(item => {
    item.style.background = 'transparent';
    const check = item.querySelector('.si-checkmark');
    if (check) check.innerHTML = '';
  });
  const label = document.getElementById('siDropdownLabel');
  if (label) label.textContent = 'Select subjects...';
}

function siResetToTop5() {
  const list = document.getElementById('siSbjList');
  if (!list) return;
  list.innerHTML = ''; // Force a rebuild in charts.js
  State.subjectInsights.trendSelection = [];
  rSubjectInsightsCharts();
}

function siFilterChooser() {
  const q = (document.getElementById('siSbjSearch')?.value || '').toLowerCase();
  const items = document.querySelectorAll('#siSbjList .si-chk-item');
  let visibleCount = 0;
  items.forEach(item => {
    const text = item.textContent.toLowerCase();
    const isVisible = text.includes(q);
    item.style.display = isVisible ? 'flex' : 'none';
    if (isVisible) visibleCount++;
  });

  const emptyMsg = document.getElementById('siEmptySearch');
  if (emptyMsg) {
    emptyMsg.style.display = visibleCount === 0 ? 'block' : 'none';
  }
}

function toggleCollapse(el) { el.closest('.day-card, .wk-card').classList.toggle('collapsed'); }
function updBC() {
  updGeneric('blast', 'blastCard', 'blastCnt', 'blastTxt', 'blastPreview');
}
function updEC() {
  updGeneric('event', 'eventCard', 'eventCnt', 'eventTxt', 'eventPreview');
}
function updBCRM() {
  updGeneric('bcrm', 'bcrmCard', 'bcrmCnt', 'bcrmTxt', 'bcrmPreview');
}
function updRC() {
  updGeneric('replies', 'replyCard', 'replyCnt', 'replyTxt', 'replyPreview');
}
function updDBC() {
  updGeneric('database', 'dbCard', 'dbCnt', 'dbTxt', 'dbPreview');
}

/** Shared helper for rendering file previews across all cards */
function updGeneric(stateKey, cardId, cntId, txtId, previewId) {
  const u = window.Utils || {};
  const parseFN = u.parseFN || (n => null);
  const esc = u.esc || (s => s);
  const files = State.files[stateKey];
  const h = files.length > 0;
  const card = document.getElementById(cardId);
  if (!card) return;

  card.classList.toggle('has-files', h);
  document.getElementById(cntId).style.display = h ? 'block' : 'none';

  let label = stateKey.charAt(0).toUpperCase() + stateKey.slice(1);
  if (stateKey === 'event') label = 'Email Event';
  if (stateKey === 'bcrm') label = 'BCRM';
  document.getElementById(txtId).textContent = h ? `${files.length} ${label} file${files.length > 1 ? 's' : ''} loaded` : '';

  const preview = document.getElementById(previewId);
  if (h && preview) {
    preview.innerHTML = files.map(f => {
      const d = parseFN(f.name);
      const dateLabel = d ? `<span class="f-date">${esc(d)}</span>` : '';
      return `<div class="f-item"><span>${esc(f.name)}</span>${dateLabel}</div>`;
    }).join('');
    preview.style.display = 'block';
  } else if (preview) {
    preview.style.display = 'none';
  }
}

// ── UI EXTRAS ─────────────────────────────────────────────────────────────────
window.onscroll = function () {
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

  // Reset Core Data
  State.files = { blast: [], event: [], bcrm: [], database: [], replies: [] };
  State.data = { master: [], rawBlasts: [], bcrmOnly: [], replies: [], idMap: new Map() };
  State.analytics = { current: {}, base: { byCH: {}, byD: {}, byW: {}, byM: {}, byDoW: {} } };

  // Completely wipe persistence layer
  if (window.Utils && Utils.DB) {
    Utils.DB.setMeta('cached_meta', null);
    Utils.DB.clearRows();
  }

  // Reset View States
  State.journey = { filtered: [], page: 1, search: '', type: 'ALL', start: '', end: '', sort: { f: 'entry_ts', d: 1 }, debounce: null };
  State.chcode = { filtered: [], page: 1, search: '', sort: { f: 'avgHits', d: -1 }, debounce: null };
  State.ap = { filtered: [], page: 1, search: '', status: 'ALL', mode: 'detailed', sort: { f: 'bcStatus', d: 1 }, debounce: null };
  State.bcrm = { filtered: [], page: 1, search: '', status: 'ALL', sort: { f: 'lastTs', d: -1 }, debounce: null };
  State.subjects = { search: '', sort: 'vol', grouping: true, monthFilter: 'ALL', page: 1, debounce: null };
  State.replies = { filtered: [], page: 1, search: '', status: 'ALL', debounce: null };
  State.perfDay = { sort: { f: 'date', d: 1 }, subSort: { f: 'processed', d: -1 } };
  State.subjectInsights = { trendSelection: [], debounce: null };

  // UI Reset
  State.chartInstances.forEach(c => c.destroy());
  State.chartInstances = [];
  State.RENDERED = { performance: false, charts: false, journey: false, chcode: false, bcrm: false, ap: false, replies: false };
  State.LAST_COMPUTED = '';

  document.getElementById('blastPreview').innerHTML = '';
  document.getElementById('eventPreview').innerHTML = '';
  document.getElementById('bcrmPreview').innerHTML = '';
  document.getElementById('replyPreview').innerHTML = '';
  if (document.getElementById('dbPreview')) document.getElementById('dbPreview').innerHTML = '';

  document.getElementById('blastInput').value = '';
  document.getElementById('eventInput').value = '';
  document.getElementById('bcrmInput').value = '';
  document.getElementById('replyInput').value = '';
  if (document.getElementById('dbInput')) document.getElementById('dbInput').value = '';

  // Clear Progress UI
  const pgFill = document.getElementById('pgFill');
  if (pgFill) pgFill.style.width = '0%';
  const progMsg = document.getElementById('progMsg');
  if (progMsg) progMsg.textContent = 'Ready';

  // Clear Search UI elements and clear buttons
  document.querySelectorAll('.srch').forEach(i => i.value = '');
  document.querySelectorAll('.srch-clr').forEach(b => b.style.display = 'none');
  document.querySelectorAll('.flt').forEach(f => f.classList.remove('active'));

  const progWrap = document.getElementById('progWrap');
  if (progWrap) progWrap.style.display = 'none';

  // Reset UI Containers to Empty States
  const containers = {
    ovCont: '📊', bsCont: '📧', bdCont: '📅', bwCont: '🗓️',
    monthlyCont: '📈', apCont: '🎯', chartsCont: '📊',
    jCont: '🔍', chCont: '🆔', bcrmCont: '📋'
  };
  Object.entries(containers).forEach(([id, icon]) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = `<div class="empty"><div class="ic">${icon}</div>Run the tracker first.</div>`;
  });
  if (document.getElementById('warnWrap')) document.getElementById('warnWrap').innerHTML = '';

  const toggle = document.getElementById('inclOrphans');
  if (toggle) toggle.checked = true;
  updBC(); updEC(); updBCRM(); if (typeof updDBC === 'function') updDBC();
  document.getElementById('gStatus').textContent = 'No data loaded';
  ['dlAllBtn', 'dlUnmatchedBtn', 'resetBtn'].forEach(id => document.getElementById(id).style.display = 'none');

  const oWrap = document.getElementById('orphanToggleWrap'); if (oWrap) oWrap.style.display = 'none';
  const apTab = document.querySelector('.tbtn[data-tab="ap"]');
  if (apTab) apTab.style.display = 'none';
  const moBtn = document.getElementById('stbtn-mo');
  if (moBtn) moBtn.style.display = 'none';
  document.getElementById('runBtn').disabled = false;

  document.querySelectorAll('.tbtn').forEach(b => { b.style.display = 'block'; b.classList.remove('active'); });
  document.querySelector('.tabs').style.display = 'none';
  // Tab visibility reset: Only show Upload button initially
  const uploadBtn = document.querySelector('.tbtn[data-tab="upload"]');
  document.querySelectorAll('.tbtn').forEach(b => {
    b.style.display = (b === uploadBtn) ? 'block' : 'none';
    b.classList.remove('active');
  });
  document.querySelector('.tabs').style.display = 'flex';

  swPerf('ov', document.querySelector('.stbtn[data-perf="ov"]'));
  sw('upload', uploadBtn);
  document.getElementById('upSummary').style.display = 'none';
}

/** XLSX Export Helper */
function addXlsxSheet(wb, name, head, data, mapFn) {
  const rows = [head, ...data.map(mapFn)];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
}

function dlBCRMDetail() {
  if (!State.bcrm.master || !State.bcrm.master.length) return;
  const wb = XLSX.utils.book_new();
  const head = ['CHCODE', 'Name', 'Latest Status', 'Efforts', 'Last Timestamp', 'Notes'];
  const data = State.bcrm.master.map(c => [c.chcode, c.name, c.status, c.effortCount, c.lastTs, c.note]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([head, ...data]), 'BCRM Summary');

  const histHead = ['CHCODE', 'Timestamp', 'Status', 'SubStatus', 'Notes'];
  const histData = [];
  State.bcrm.master.forEach(c => {
    c.history.forEach(h => {
      histData.push([c.chcode, h.ts, h.status, h.subStatus, h.note]);
    });
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([histHead, ...histData]), 'Detailed History');

  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  XLSX.writeFile(wb, `BCRM_Detail_Audit_${stamp}.xlsx`);
}

function dlAll() {
  const u = window.Utils || {};
  const fn = u.fn || (n => n?.toLocaleString() || '—');
  const pct = u.pct || ((n, d) => d ? (n / d * 100).toFixed(1) + '%' : '—');
  const fmtWeek = u.fmtWeek || (n => n || '—');
  if (!State.data.master.length) return;
  const incl = document.getElementById('inclOrphans')?.checked ?? true;
  const exportMD = incl ? State.data.master : State.data.master.filter(r => r.processed === 'YES' || r.dropped === 'YES');

  const wb = XLSX.utils.book_new();
  const an = State.analytics.current;
  const o = an.overall;

  addXlsxSheet(wb, 'Overview', ['Metric', 'Count', 'Denominator', 'Rate'], [
    { m: 'Sent', c: o.sent, d: '—', r: '—' },
    { m: 'Processed', c: o.processed, d: o.sent, r: '—' }, // Processed rate explicitly removed
    { m: 'Delivered', c: o.delivered, d: o.processed, r: pct(o.delivered, o.processed) },
    { m: 'Opened', c: o.opened, d: o.delivered, r: pct(o.opened, o.delivered) },
    { m: 'Bounced', c: o.bounced, d: o.processed, r: pct(o.bounced, o.processed) },
    { m: 'Dropped', c: o.dropped, d: o.sent, r: pct(o.dropped, o.sent) },
    { m: 'Spam', c: o.spam, d: o.processed, r: pct(o.spam, o.processed) }
  ], r => [r.m, r.c, r.d, r.r]);

  const sh = ['Subject', 'Sent', 'Processed', 'Delivered', 'Del%', 'Opened', 'Open%', 'Bounced', 'Dropped', 'Spam'];
  const sMap = r => [r.subject, r.sent, r.processed, r.delivered, pct(r.delivered, r.processed), r.opened, pct(r.opened, r.delivered), r.bounced, r.dropped, r.spam];

  addXlsxSheet(wb, 'By Subject', sh, Object.values(an.byS).sort((a, b) => b.processed - a.processed), sMap);

  const dsh = ['Date', 'Subject', 'Sent', 'Processed', 'Delivered', 'Del%', 'Opened', 'Open%', 'Bounced', 'Dropped', 'Spam'];
  addXlsxSheet(wb, 'By Day+Subject', dsh, Object.values(an.byDS).sort((a, b) => a.date.localeCompare(b.date) || a.subject.localeCompare(b.subject)), r => [r.date, r.subject, r.sent, r.processed, r.delivered, pct(r.delivered, r.processed), r.opened, pct(r.opened, r.delivered), r.bounced, r.dropped, r.spam]);

  const dh = ['Date', 'Sent', 'Processed', 'Delivered', 'Del%', 'Opened', 'Open%', 'Bounced', 'Dropped', 'Spam'];
  addXlsxSheet(wb, 'By Day', dh, Object.values(an.byD).sort((a, b) => a.date.localeCompare(b.date)), r => [r.date, r.sent, r.processed, r.delivered, pct(r.delivered, r.processed), r.opened, pct(r.opened, r.delivered), r.bounced, r.dropped, r.spam]);

  const wh = ['Week', 'Sent', 'Processed', 'Delivered', 'Del%', 'Opened', 'Open%', 'Bounced', 'Dropped', 'Spam'];
  addXlsxSheet(wb, 'By Week', wh, Object.values(an.byW).sort((a, b) => a.week.localeCompare(b.week)), r => [fmtWeek(r.week), r.sent, r.processed, r.delivered, pct(r.delivered, r.processed), r.opened, pct(r.opened, r.delivered), r.bounced, r.dropped, r.spam]);

  const jh = ['SG Message ID', 'CHCODE', 'Name', 'Email', 'Subject', 'Blast Date', 'Outcome', 'Entry Type', 'Proc', 'Deliv', 'Open', 'Bounce', 'Drop', 'Spam', 'EntryTS', 'DelivTS', 'BouTS', 'OpenTS', 'SpmTS'];
  addXlsxSheet(wb, 'Journey Detail', jh, exportMD, r => [r.id, r.chcode, r.chname, r.email, r.subject, r.blast_date, r.outcome, r.entry_type, r.processed, r.delivered, r.opened, r.bounced, r.dropped, r.spam, r.entry_ts, r.deli_ts, r.bou_ts, r.op_ts, r.spm_ts]);

  const chh = ['CHCODE', 'Name', 'Endorsement Date', 'Pullout Date', 'Status', 'Sent', 'Processed', 'Delivered', 'Del%', 'Opened', 'Open%', 'Bounced', 'Dropped', 'Spam', 'Best Outcome'];
  addXlsxSheet(wb, 'By CHCODE', chh, Object.values(an.byCH).sort((a, b) => b.sent - a.sent), r => {
    return [
      r.chcode, r.name, r.endoDate || '—', r.pulloutDate || '—', r.status || 'UNKNOWN',
      r.sent, r.processed, r.delivered, pct(r.delivered, r.processed), r.opened, pct(r.opened, r.delivered), r.bounced, r.dropped, r.spam, r.best
    ];
  });

  const dates = [...new Set(exportMD.map(r => r.blast_date))].filter(d => d && d !== '—').sort();
  const fmt = s => {
    const m = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const p = s.split('-'); return m[parseInt(p[1], 10) - 1] + p[2];
  };
  const range = dates.length ? `${fmt(dates[0])}-${fmt(dates[dates.length - 1])}_` : '';
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  XLSX.writeFile(wb, `Blast_Journey_${range}${stamp}.xlsx`);
}

function dlUnmatched() {
  if (!State.data.master.length && !State.data.rawBlasts.length) return;
  const wb = XLSX.utils.book_new();

  addXlsxSheet(wb, 'Events Without Blast Match', ['SG ID', 'Email', 'Subject', 'Date', 'Outcome', 'EntryType', 'TS'], State.data.master.filter(r => r.chcode === '—'), r => [r.id, r.email, r.subject, r.blast_date, r.outcome, r.entry_type, r.entry_ts]);
  addXlsxSheet(wb, 'Blast Records Without Events', ['Email', 'CHCODE', 'Name', 'Date'], State.data.rawBlasts.filter(r => !r._m), r => [r.email, r.chcode, r.chname, r.blast_date]);

  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  XLSX.writeFile(wb, `Unmatched_Analysis_${stamp}.xlsx`);
}

function dlPenetration() {
  const u = window.Utils || {};
  const pct = u.pct || ((n, d) => d ? (n / d * 100).toFixed(1) + '%' : '—');
  const an = State.analytics.current;
  const o = an.overall;
  if (!an.byCH) return;

  const wb = XLSX.utils.book_new();
  const accounts = Object.values(an.byCH);
  const inventory = accounts.filter(c => c.isInventory);

  const totalDB = o.totalCH;
  const blastReached = inventory.filter(c => c.sent > 0).length;
  const bcrmMatched = inventory.filter(c => c.bcStatus).length;
  const noEffort = inventory.filter(c => c.sent === 0 && !c.bcStatus).length;

  const summaryHead = ['Metric', 'Count', '% of Database'];
  const summaryData = [
    ['Total Accounts in Database', totalDB, '100%'],
    ['Blasted Accounts (Email Reached)', blastReached, pct(blastReached, totalDB)],
    ['BCRM Matched Data (Agent Efforts)', bcrmMatched, pct(bcrmMatched, totalDB)],
    ['Accounts with No Effort (Zero Engagement)', noEffort, pct(noEffort, totalDB)]
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([summaryHead, ...summaryData]), 'Summary');

  const detailHead = ['CHCODE', 'Name', 'Status', 'Sent Count', 'Best Email Result', 'BCRM Status', 'BCRM SubStatus', 'Agent Timestamp', 'Notes'];
  // Strictly export the Master Database inventory for penetration reporting
  const detailData = inventory.map(c => [
    c.chcode,
    c.name,
    c.status,
    c.sent,
    c.best,
    c.bcStatus || 'No Effort',
    c.bcSubStatus || '—',
    c.bcAgentTS || '—',
    c.bcNote || '—'
  ]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([detailHead, ...detailData]), 'Account Details');

  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  XLSX.writeFile(wb, `Account_Penetration_Report_${stamp}.xlsx`);
}