/** Shared Utilities for UI and Worker */
const _collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

const Utils = {
  fn: (n) => (n == null ? '—' : Number(n).toLocaleString()),
  pct: (n, d) => (!d ? '—' : (n / d * 100).toFixed(1) + '%'),
  fmtTTO: (m) => {
    if (m === null || m === undefined) return '—';
    if (m < 60) return Math.round(m) + 'm';
    const h = m / 60;
    return (Number.isInteger(h) ? h : h.toFixed(1)) + 'h';
  },
  clean: (val) => {
    if (val == null) return '';
    return String(val)
      .replace(/[{}]/g, '') // Remove Template Braces
      .replace(/[\u00A0\u1680\u180E\u2000-\u200B\u202F\u205F\u3000\uFEFF]/g, ' ') // Standardize Spaces
      .trim();
  },
  esc: (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;'),
  parseFN: (n) => {
    // Support both MM-DD-YY and DD-MM-YYYY formats anywhere in filename
    const m = n.match(/(\d{1,2})-(\d{1,2})-(\d{2,4})/);
    if (!m) return null;
    let y = m[3];
    // Robust year handling: 2-digit year logic
    if (y.length === 2) y = (parseInt(y) < 70 ? '20' : '19') + y;
    
    let m1 = parseInt(m[1], 10), m2 = parseInt(m[2], 10);
    let da = m[1], mo = m[2]; // Default to DD-MM (PH format)
    if (m1 > 12) { da = m[1]; mo = m[2]; } // First value must be day (>12)
    else if (m2 > 12) { mo = m[1]; da = m[2]; } // Second value must be day (>12)
    // When both <=12, keep DD-MM default (PH standard)
    
    return `${y}-${mo.padStart(2,'0')}-${da.padStart(2,'0')}`;
  },
  parseTS: (raw) => {
    if (raw == null || raw === '') return { date: null, disp: null };
    const val = String(raw).trim();
    if (!val) return { date: null, disp: null };
    if (typeof val === 'string' && val.includes('/')) {
        const parts = val.split('/');
        // Handle DD/MM/YY or DD/MM/YYYY safely
        if (parts.length === 3) {
            let day = parseInt(parts[0], 10);
            let month = parseInt(parts[1], 10);
            let year = parseInt(parts[2], 10);
            
            // Normalize 2-digit years to 2000s
            if (year < 100) year += 2000;
            
            // Return strict YYYY-MM-DD format (wrapped in expected object)
            const ds = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            return { date: ds, disp: `${ds} 00:00:00` };
        }
    }

    if (typeof raw === 'number' || raw instanceof Date) {
      // Excel date bug: 25569 is the epoch offset. 
      // We use UTC to avoid local timezone shifts changing the report date.
      const d = (raw instanceof Date) ? raw : new Date(Math.round((raw - 25569) * 86400 * 1000));
      const y = d.getUTCFullYear(), m = String(d.getUTCMonth() + 1).padStart(2, '0'), day = String(d.getUTCDate()).padStart(2, '0');
      const hh = String(d.getUTCHours()).padStart(2, '0'), mm = String(d.getUTCMinutes()).padStart(2, '0'), ss = String(d.getUTCSeconds()).padStart(2, '0');
      const ds = `${y}-${m}-${day}`;
      return { date: ds, disp: `${ds} ${hh}:${mm}:${ss}` };
    }
    // Robust timezone stripping (handles Z, +08:00, and +0800)
    let s = val.replace('T', ' ').replace(/Z$/, '').replace(/\.\d+/, '').replace(/([\+\-]\d{2}:?\d{2}|[\+\-]\d{4})$/, '');
    let parts = s.split(/\s+/).filter(p => p.length > 0);
    let dPart = parts[0];
    let tPart = parts[1] || '00:00:00';
    let ampm = (parts[2] || '').toUpperCase() || (tPart.match(/[AP]M/i) ? tPart.slice(-2).toUpperCase() : null);
    
    const hyMatch = dPart.match(/^(\d{2})-(\d{2})-(\d{2})$/);
    if (hyMatch) {
      let m1 = parseInt(hyMatch[1], 10), m2 = parseInt(hyMatch[2], 10);
      let da = hyMatch[1], mo = hyMatch[2]; // Default DD-MM (PH format)
      if (m1 > 12) { da = hyMatch[1]; mo = hyMatch[2]; } // First value must be day
      else if (m2 > 12) { mo = hyMatch[1]; da = hyMatch[2]; } // Second value must be day
      // When both <=12, keep DD-MM default (PH standard)
      dPart = `20${hyMatch[3]}-${mo.padStart(2, '0')}-${da.padStart(2, '0')}`;
    } else if (dPart.includes('/')) {
      const p = dPart.split('/');
      let y = p[2] || '';
      // If year is 2 digits, assume 20xx if < 70, else 19xx
      if (y.length === 2) y = (parseInt(y) < 70 ? '20' : '19') + y;
      if (y.length === 4) {
        let m1 = parseInt(p[0], 10), m2 = parseInt(p[1], 10);
        let da = p[0], mo = p[1]; // Default DD/MM (PH format)
        if (m1 > 12) { da = p[0]; mo = p[1]; } // First value must be day
        else if (m2 > 12) { mo = p[0]; da = p[1]; } // Second value must be day
        // When both <=12, keep DD/MM default (PH standard)
        dPart = `${y}-${mo.padStart(2, '0')}-${da.padStart(2, '0')}`;
      }
    }

    // Standardize time: split to handle short formats like "0:05"
    let [hStr, mStr, scStr] = tPart.replace(/[AP]M/i, '').split(':');
    let h = parseInt(hStr || 0);
    let m = (mStr || '00').padStart(2, '0');
    let sc = (scStr || '00').padStart(2, '0');
    if (ampm === 'PM' && h < 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;
    tPart = `${String(h).padStart(2, '0')}:${m}:${sc}`;

    return { date: dPart, disp: `${dPart} ${tPart}` };
  },
  weekOf: (ds) => {
    // Force PH Time interpretation for consistency
    const d = new Date(ds + 'T00:00:00+08:00');
    const day = d.getDay();
    const mon = new Date(d);
    mon.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
    return mon.toISOString().slice(0, 10);
  },
  fmtWeek: (monDs) => {
    if (!monDs || monDs === '—') return '—';
    const mon = new Date(monDs + 'T00:00:00+08:00');
    const f = x => x.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    return `${f(mon)} – ${f(sun)}`;
  },
  getDayName: (ds) => {
    // Force PH Time interpretation for consistency across the dashboard
    return new Date(ds + 'T00:00:00+08:00').toLocaleDateString('en-PH', { weekday: 'long' });
  },
  getTTO: (start, end) => {
    if (!start || !end) return null;
    
    // Ensure strings are treated as PH Time (+08:00) to prevent 
    // shifting if the machine running the code is not in PH.
    const format = (ts) => {
      if (typeof ts !== 'string') return ts; 
      if (ts.includes('+') || ts.endsWith('Z')) return ts;
      return ts.includes('T') ? ts + '+08:00' : ts.replace(/\s+/, 'T') + '+08:00';
    };
    
    const s = new Date(format(start));
    const e = new Date(format(end));
    const diff = e - s;
    if (isNaN(diff)) return null;
    return Math.max(0, diff / 60000);
  },
  /** Generic Sort for Dashboard Tables */
  genericSort: (data, field, direction) => {
    return data.sort((a, b) => {
      let va = a[field], vb = b[field];
      const aN = va === null || va === undefined || va === '' || va === '—';
      const bN = vb === null || vb === undefined || vb === '' || vb === '—';

      if (aN && bN) return 0;
      // Always push null/empty values to the bottom regardless of sort direction
      if (aN) return 1;
      if (bN) return -1;

      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * direction;

      // Use Intl.Collator for significantly faster string sorting on large datasets
      return _collator.compare(String(va), String(vb)) * direction;
    });
  },
  /** IndexedDB Storage Wrapper */
  DB: {
    name: 'Digital_Data_DB',
    stores: { meta: 'meta_store', rows: 'master_rows' },
    open() {
      return new Promise((resolve, reject) => {
        const req = indexedDB.open(this.name, 3); // Bump version for KeyPath
        req.onupgradeneeded = (e) => {
          const db = req.result;
          if (!db.objectStoreNames.contains(this.stores.meta)) db.createObjectStore(this.stores.meta);
          if (!db.objectStoreNames.contains(this.stores.rows)) db.createObjectStore(this.stores.rows, { keyPath: 'id' });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    },
    async setMeta(key, val) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(this.stores.meta, 'readwrite');
        tx.objectStore(this.stores.meta).put(val, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },
    async getMeta(key) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const req = db.transaction(this.stores.meta).objectStore(this.stores.meta).get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    },
    async clearRows() {
      const db = await this.open();
      return new Promise((resolve) => {
        const tx = db.transaction(this.stores.rows, 'readwrite');
        tx.objectStore(this.stores.rows).clear();
        tx.oncomplete = () => resolve();
      });
    },
    async putRowsBatch(rows) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(this.stores.rows, 'readwrite');
        const store = tx.objectStore(this.stores.rows);
        for (const row of rows) store.put(row);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },
    async getAllRows() {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const req = db.transaction(this.stores.rows).objectStore(this.stores.rows).getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
  }
};

// Export for worker or global for core.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Utils;
} else if (typeof self !== 'undefined') {
  self.Utils = Utils;
  if (typeof window !== 'undefined') {
    window.Utils = Utils;
  }
}