/** Replies Dashboard Logic */
function rReplies() {
  const { esc } = window.Utils || {};
  const cont = document.getElementById('repliesCont');
  if (!cont) return;

  if (cont.querySelector('table')) { replyApply(); return; }

  const replies = State.data.replies || [];
  State.replies.filtered = [...replies];
  const an = State.analytics.current.overall || {};
  const rs = an.replyStats || { total: 0, linked: 0, unique: 0, byStatus: {} };
  
  const u = window.Utils || {};
  const fn = u.fn || (n => n?.toLocaleString() || '—');
  const pct = u.pct || ((n, d) => d ? (n/d*100).toFixed(1)+'%' : '—');
  
  // Status counts based on your list
  const statusList = ['Inbox', 'Dispute', 'RPC', 'Pay', 'FP/Cured', 'Resolved', 'Missed', 'Junk', 'PTP', 'Pullout'];
  const statusCounts = statusList.map(s => ({
    label: s,
    count: rs.byStatus[s] || 0
  })).filter(s => s.count > 0);

  cont.innerHTML = `
    <div class="sec-hd">
      <h2>Inbound Interaction Tracker</h2>
      <span class="meta">Manage client replies and sentiments</span>
    </div>
    <div class="stat-row" style="margin-bottom:20px">
      <div class="sc sc-op"><div class="lbl">Total Replies</div><div class="num">${fn(rs.total)}</div><div class="sub">Inbox volume</div></div>
      <div class="sc sc-pro"><div class="lbl">Unique Senders</div><div class="num">${fn(rs.unique)}</div><div class="sub">Distinct clients</div></div>
      <div class="sc sc-del"><div class="lbl">Blast Matched</div><div class="num">${fn(rs.linked)}</div><div class="sub">${pct(rs.linked, rs.total)} match rate</div></div>
    </div>

    <div class="sec-hd"><h3>Status Breakdown</h3></div>
    <div class="pills" style="margin-bottom:25px">
      ${statusCounts.map(s => `
        <div class="pill" style="border-color:var(--border); background:var(--surface2)">
          <strong>${esc(s.label)}:</strong> ${fn(s.count)}
        </div>
      `).join('')}
    </div>

    <div class="toolbar">
      <div class="srch-wrap" style="width:300px">
        <input class="srch" id="rSrch" placeholder="Search sender or subject..." oninput="replyApplyDebounce()">
      </div>
      <select class="flt" id="rFltStatus" onchange="replyApply()">
        <option value="ALL">All Statuses</option>
        <option value="Inbox">Inbox (New)</option>
          ${statusList.filter(s => s !== 'Inbox').map(s => `<option value="${s}">${s}</option>`).join('')}
      </select>
    </div>
    <div class="tw">
      <table>
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Sender</th>
            <th>CHCODE</th>
            <th>Subject</th>
            <th>Status</th>
            <th>Type</th>
          </tr>
        </thead>
        <tbody id="rBody"></tbody>
      </table>
    </div>
    <div class="pag" id="rPag"></div>`;
  replyApply();
}

function replyApplyDebounce() {
  clearTimeout(State.replies.debounce);
  State.replies.debounce = setTimeout(replyApply, 200);
}

function replyGo(p) { State.replies.page = p; replyApply(); }

/** Opens an email-style view of the reply in a modal */
function openReplyModal(idx) {
  const r = State.replies.filtered[idx];
  if (!r) return;
  const { esc } = window.Utils || {};
  const modal = document.getElementById('chartModal');
  const body = document.getElementById('modalBody');
  if (!modal || !body) return;

  body.innerHTML = `
    <div class="reply-modal-header" style="border-bottom: 1px solid var(--border); padding-bottom: 15px; margin-bottom: 20px;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 20px;">
        <h2 style="margin: 0; font-size: 18px; color: var(--text1); line-height: 1.4;">${esc(r.subject)}</h2>
        <button class="flt" onclick="closeModal()" style="min-width: 32px; justify-content:center">✕</button>
      </div>
      <div style="margin-top: 15px; display: grid; grid-template-columns: auto 1fr; gap: 8px 15px; font-size: 13px;">
        <span style="color: var(--text3); font-weight: 600;">From:</span>
        <span style="color: var(--text1);">${esc(r.sender)}</span>
        <span style="color: var(--text3); font-weight: 600;">Date:</span>
        <span style="color: var(--text2);">${esc(r.ts)}</span>
        <span style="color: var(--text3); font-weight: 600;">CHCODE:</span>
        <span><span class="link-cell" data-filter-journey="${esc(r.chcode)}"><strong>${esc(r.chcode)}</strong></span> <span style="color: var(--text3); margin-left: 8px; font-size: 11px;">(${esc(r.name)})</span></span>
        <span style="color: var(--text3); font-weight: 600;">Status:</span>
        <div><span class="badge ${r.status === 'Inbox' ? 'b-bo' : 'b-dl'}">${esc(r.status)}</span></div>
      </div>
    </div>
    <div class="reply-modal-body" style="font-size: 14px; line-height: 1.6; color: var(--text1); white-space: pre-wrap; max-height: 60vh; overflow-y: auto; padding: 15px; background: var(--surface2); border-radius: 8px; border: 1px solid var(--border); font-family: 'Inter', sans-serif;">
      ${esc(r.body) || '<span style="opacity:0.5; font-style:italic">No message content available</span>'}
    </div>
  `;
  modal.classList.add('active');
}

function replyApply() {
  const q = (document.getElementById('rSrch')?.value || '').toLowerCase();
  const fStatus = document.getElementById('rFltStatus')?.value || 'ALL';
  
  State.replies.filtered = State.data.replies.filter(r => {
    const mq = !q || 
               r.sender.includes(q) || 
               r.subject.toLowerCase().includes(q) || 
               r.chcode.toLowerCase().includes(q) ||
               (r.body || '').toLowerCase().includes(q);
    const ms = fStatus === 'ALL' || r.status === fStatus;
    return mq && ms;
  });
  
  const tot = State.replies.filtered.length, pages = Math.max(1, Math.ceil(tot / State.PAGE_SIZE));
  if (State.replies.page > pages) State.replies.page = pages;
  const st = (State.replies.page - 1) * State.PAGE_SIZE, sl = State.replies.filtered.slice(st, st + State.PAGE_SIZE);

  const body = document.getElementById('rBody');
  const { esc } = window.Utils || {};
  body.innerHTML = sl.map((r, i) => `
    <tr class="hover-row" onclick="if(event.target.closest('.link-cell')) return; openReplyModal(${st + i})">
      <td class="mono">${esc(r.ts)}</td>
      <td>${esc(r.sender)}</td>
      <td><span class="link-cell" data-filter-journey="${esc(r.chcode)}"><strong>${esc(r.chcode)}</strong></span></td>
      <td style="max-width:300px; font-size:11px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis" title="${esc(r.subject)}"><strong>${esc(r.subject)}</strong></td>
      <td><span class="badge ${r.status === 'Inbox' ? 'b-bo' : 'b-dl'}">${esc(r.status)}</span></td>
      <td>${r.isReply ? '📧 Reply' : '🆕 New'}</td>
    </tr>`).join('');

  const pgEl = document.getElementById('rPag');
  if (pgEl) pgEl.innerHTML = renderPagination(State.replies.page, tot, State.PAGE_SIZE, 'replyGo');
}